import type { Metadata } from "next";
import { getLocale, getTranslations } from "next-intl/server";
import { notFound } from "next/navigation";
import { ServerErrorState } from "@/components/feedback/error-state";
import { TmdbCredits } from "@/features/catalog/tmdb-credits";
import { DetailHeader } from "@/features/detail/detail-header";
import { EpisodeList } from "@/features/detail/episode-list";
import { EpisodesRow } from "@/features/detail/episodes-row";
import { loadPlayback, loadSeason, orNotFound } from "@/features/detail/load";
import { firstEpisode, isOut, nextEpisode, previousEpisode, seasonHref, seasonPart, toRef } from "@/features/detail/seasons";
import { SimilarRow } from "@/features/detail/similar-row";
import { titleMetadata } from "@/features/detail/title-metadata";
import { TitlePage } from "@/features/detail/title-page";
import { StartOverButton, WatchCta } from "@/features/detail/watch-cta";
import { WatchHeading } from "@/features/detail/watch-heading";
import { WatchLayout } from "@/features/detail/watch-layout";
import { playableSource } from "@/features/player/playable-source";
import { Player } from "@/features/player/player";
import { getTvShow } from "@/lib/api/server";
import { streamingOrigin } from "@/lib/csp";
import { episodeLabel, visibleSeasons } from "@/lib/media-format";
import { positiveInt } from "@/lib/params";

type Props = PageProps<"/[locale]/tv/[id]">;

/**
 * What the address asks for. A season or an episode that does not exist, or is not out yet, counts as not given. `near` is the
 * episode around which a long season opens.
 */
async function loadShow({ params, searchParams }: Props) {
  const [{ id }, query, locale] = await Promise.all([params, searchParams, getLocale()]);
  const tmdbId = positiveInt(id);
  if (!tmdbId) notFound();
  const show = await orNotFound(getTvShow(locale, tmdbId));
  const today = new Date().toISOString().slice(0, 10);

  const seasons = visibleSeasons(show.seasons);
  const chosen = seasons.find(({ seasonNumber }) => seasonNumber === positiveInt(query.season));
  const current = chosen ?? seasons[0];
  const season = current ? await loadSeason(locale, tmdbId, current.seasonNumber) : null;
  const asked = chosen ? season?.episodes.find(({ episodeNumber }) => episodeNumber === positiveInt(query.episode)) : undefined;
  const playing = season && asked && isOut(asked, season.episodes, today) ? asked : null;
  const near = chosen && positiveInt(query.near);
  return { show, seasons, chosen, near, current, season, playing, today, locale };
}

export async function generateMetadata(props: Props): Promise<Metadata> {
  const [{ show, playing }, t] = await Promise.all([loadShow(props), getTranslations("media")]);
  const { title } = show.media;
  return titleMetadata(show.media, t("tv"), playing ? `${title}, ${episodeLabel(playing, playing.title)}` : title);
}

export default async function TvShowPage(props: Props) {
  const [{ show, seasons, chosen, near, current, season, playing, today, locale }, t] = await Promise.all([
    loadShow(props),
    getTranslations("detail"),
  ]);
  const { media, creators, numberOfEpisodes } = show;
  const key = { mediaType: "tv", tmdbId: media.tmdbId } as const;

  const isExternal = streamingOrigin() !== null;
  const first = firstEpisode(seasons, season, today);
  const episode = playing ? toRef(playing) : null;
  const loadOther = (seasonNumber: number) => loadSeason(locale, media.tmdbId, seasonNumber);
  const [source, previous, next] = await Promise.all([
    isExternal ? ({ kind: "none", url: null } as const) : episode || first ? loadPlayback(key, episode ?? first) : null,
    season && episode ? previousEpisode(seasons, season, episode.episodeNumber, loadOther) : null,
    season && episode ? nextEpisode(seasons, season, episode.episodeNumber, today, loadOther) : null,
  ]);
  // null when there is none, and when the server could not say: then the player tries anyway.
  const nextSource = isExternal || !next ? null : await loadPlayback(key, toRef(next));

  // The browser only gets the episodes on show: some seasons have thousands.
  const part = season && seasonPart(season, today, playing?.episodeNumber ?? near);
  const loaded = season && { seasonNumber: season.seasonNumber, episodeNumbers: season.episodes.map(({ episodeNumber }) => episodeNumber) };
  const watch = { media: key, kind: isExternal ? null : (source?.kind ?? null), show: { firstEpisode: first, seasons, season: loaded } };
  // TMDB also counts the seasons that it knows nothing about, which the page does not show, and sometimes hardly any episode.
  const totals = { seasons: seasons.length, episodes: numberOfEpisodes ?? 0 };
  const length = seasons.length === 0 ? null : t(totals.episodes < totals.seasons ? "seasonsOnly" : "totals", totals);

  return (
    <TitlePage title={media.title} isPlaying={playing !== null}>
      {part && playing && episode ? (
        <WatchLayout
          player={
            source ? (
              <Player
                media={key}
                title={`${media.title}, ${episodeLabel(playing, playing.title)}`}
                episode={episode}
                source={source}
                backdropPath={playing.stillPath ?? media.backdropPath}
                closeHref={seasonHref(media.tmdbId, episode.seasonNumber, part.groups.length > 0 ? episode.episodeNumber : null)}
                // It would start by itself only to say that there is no video.
                next={nextSource && !playableSource(nextSource) ? null : next}
              />
            ) : (
              <ServerErrorState />
            )
          }
          heading={
            <WatchHeading media={key} title={media.title} episode={{ label: episodeLabel(playing, playing.title), previous, next }} />
          }
          episodes={
            <EpisodeList
              tmdbId={media.tmdbId}
              seasons={seasons}
              part={part}
              playing={episode.episodeNumber}
              hasVideo={isExternal || (source !== null && playableSource(source) !== null)}
              today={today}
            />
          }
        />
      ) : (
        <DetailHeader
          media={media}
          length={length}
          authors={{ label: t("creator"), names: creators }}
          genres={show.genres}
          cast={show.cast}
          action={<WatchCta {...watch} />}
          startOver={<StartOverButton {...watch} />}
        />
      )}
      {current && !playing ? (
        <EpisodesRow
          tmdbId={media.tmdbId}
          seasons={seasons}
          seasonNumber={current.seasonNumber}
          part={part}
          isChosen={chosen !== undefined}
          near={near}
        />
      ) : null}
      <SimilarRow items={show.similar} />
      <TmdbCredits />
    </TitlePage>
  );
}
