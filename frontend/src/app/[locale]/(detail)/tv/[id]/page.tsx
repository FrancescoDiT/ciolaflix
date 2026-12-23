import type { Metadata } from "next";
import { getLocale, getTranslations } from "next-intl/server";
import { notFound } from "next/navigation";
import { ServerErrorState } from "@/components/feedback/error-state";
import { DetailHeader } from "@/features/detail/detail-header";
import { EpisodeList } from "@/features/detail/episode-list";
import { FactsAndCast } from "@/features/detail/facts-and-cast";
import { loadPlayback, orNotFound } from "@/features/detail/load";
import { SeasonSelect } from "@/features/detail/season-select";
import { nextEpisode, orderSeasons } from "@/features/detail/seasons";
import { SimilarRow } from "@/features/detail/similar-row";
import { WatchCta } from "@/features/detail/watch-cta";
import { Player } from "@/features/player/player";
import { ApiError } from "@/lib/api/errors";
import { getSeason, getTvShow } from "@/lib/api/server";
import { mediaHref, playHref } from "@/lib/media-href";
import { firstParam, nonNegativeInt, positiveInt } from "@/lib/params";

type Props = PageProps<"/[locale]/tv/[id]">;

async function loadShow(params: Props["params"]) {
  const tmdbId = positiveInt((await params).id);
  if (!tmdbId) notFound();
  return orNotFound(getTvShow(await getLocale(), tmdbId));
}

/** null quando la stagione non si carica: il resto della scheda si vede comunque. */
async function loadSeason(...args: Parameters<typeof getSeason>) {
  try {
    return await getSeason(...args);
  } catch (error) {
    if (error instanceof ApiError) return null;
    throw error;
  }
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { media } = await loadShow(params);
  return { title: media.title, description: media.overview || undefined };
}

export default async function TvShowPage({ params, searchParams }: Props) {
  const [show, locale, t, query] = await Promise.all([
    loadShow(params),
    getLocale(),
    getTranslations("detail"),
    searchParams,
  ]);
  const { media, creators } = show;
  const key = { mediaType: "tv", tmdbId: media.tmdbId } as const;

  // Una stagione che non esiste nell'indirizzo equivale a non averla indicata.
  const seasons = orderSeasons(show.seasons);
  const requested = seasons.find(({ seasonNumber }) => seasonNumber === nonNegativeInt(query.season));
  const current = requested ?? seasons[0];
  const season = current ? await loadSeason(locale, media.tmdbId, current.seasonNumber) : null;

  const playingEpisode = requested
    ? season?.episodes.find(({ episodeNumber }) => episodeNumber === positiveInt(query.episode))
    : undefined;
  const episodeRef = playingEpisode
    ? { seasonNumber: playingEpisode.seasonNumber, episodeNumber: playingEpisode.episodeNumber }
    : null;
  const isPlaying = episodeRef !== null || firstParam(query.play) === "1";

  const firstSeason = seasons.find(({ episodeCount }) => episodeCount > 0);
  const firstEpisode = firstSeason ? { seasonNumber: firstSeason.seasonNumber, episodeNumber: 1 } : null;
  const source = await loadPlayback(locale, key, isPlaying ? episodeRef : firstEpisode);

  const next = season && episodeRef ? nextEpisode(seasons, season, episodeRef.episodeNumber) : null;
  const closeHref = requested ? `${mediaHref(key)}?season=${requested.seasonNumber}` : mediaHref(key);

  return (
    <article className="space-y-12">
      <div>
        {isPlaying && source ? (
          <Player
            // Un altro episodio è un'altra visione: il player riparte da zero.
            key={episodeRef ? `${episodeRef.seasonNumber}-${episodeRef.episodeNumber}` : "trailer"}
            media={key}
            title={playingEpisode ? `${media.title}, ${playingEpisode.title}` : media.title}
            episode={episodeRef}
            source={source}
            backdropPath={playingEpisode?.stillPath ?? media.backdropPath}
            closeHref={closeHref}
            next={next ? { ...next, href: playHref({ ...key, ...next }) } : null}
          />
        ) : null}
        {isPlaying && !source ? <ServerErrorState className="pt-28" /> : null}
        <DetailHeader
          media={media}
          facts={[]}
          isPlaying={isPlaying}
          action={isPlaying ? null : <WatchCta media={key} kind={source?.kind ?? null} firstEpisode={firstEpisode} />}
        />
      </div>
      {current ? (
        <section aria-labelledby="episodes-title" className="page-gutter">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-4">
            <h2 id="episodes-title" className="font-display text-3xl leading-none font-extrabold tracking-tight sm:text-4xl">
              {t("episodes")}
            </h2>
            <SeasonSelect basePath={mediaHref(key)} seasons={seasons} current={current.seasonNumber} />
          </div>
          {season ? (
            <EpisodeList tmdbId={media.tmdbId} episodes={season.episodes} playing={episodeRef?.episodeNumber ?? null} />
          ) : (
            <ServerErrorState />
          )}
        </section>
      ) : null}
      <FactsAndCast
        people={{ label: t("creator", { count: creators.length }), names: creators }}
        genres={show.genres}
        genreBasePath="/tv"
        cast={show.cast}
      />
      <SimilarRow items={show.similar} />
    </article>
  );
}
