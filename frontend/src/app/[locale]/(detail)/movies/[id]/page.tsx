import type { Metadata } from "next";
import { getLocale, getTranslations } from "next-intl/server";
import { notFound } from "next/navigation";
import { ServerErrorState } from "@/components/feedback/error-state";
import { DetailHeader } from "@/features/detail/detail-header";
import { FactsAndCast } from "@/features/detail/facts-and-cast";
import { loadPlayback, orNotFound } from "@/features/detail/load";
import { SimilarRow } from "@/features/detail/similar-row";
import { WatchCta } from "@/features/detail/watch-cta";
import { Player } from "@/features/player/player";
import { getMovie } from "@/lib/api/server";
import { mediaHref } from "@/lib/media-href";
import { firstParam, positiveInt } from "@/lib/params";

type Props = PageProps<"/[locale]/movies/[id]">;

async function loadMovie(params: Props["params"]) {
  const tmdbId = positiveInt((await params).id);
  if (!tmdbId) notFound();
  return orNotFound(getMovie(await getLocale(), tmdbId));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { media } = await loadMovie(params);
  return { title: media.title, description: media.overview || undefined };
}

export default async function MoviePage({ params, searchParams }: Props) {
  const [movie, locale, t, query] = await Promise.all([
    loadMovie(params),
    getLocale(),
    getTranslations("detail"),
    searchParams,
  ]);
  const { media, runtimeMinutes, directors } = movie;
  const isPlaying = firstParam(query.play) === "1";
  const source = await loadPlayback(locale, media, null);
  const facts = runtimeMinutes
    ? [t("duration", { hours: Math.floor(runtimeMinutes / 60), minutes: runtimeMinutes % 60 })]
    : [];

  return (
    <article className="space-y-12">
      <div>
        {isPlaying && source ? (
          <Player
            media={{ mediaType: "movie", tmdbId: media.tmdbId }}
            title={media.title}
            episode={null}
            source={source}
            backdropPath={media.backdropPath}
            closeHref={mediaHref(media)}
            next={null}
          />
        ) : null}
        {isPlaying && !source ? <ServerErrorState className="pt-28" /> : null}
        <DetailHeader
          media={media}
          facts={facts}
          isPlaying={isPlaying}
          action={isPlaying ? null : <WatchCta media={media} kind={source?.kind ?? null} firstEpisode={null} />}
        />
      </div>
      <FactsAndCast
        people={{ label: t("director", { count: directors.length }), names: directors }}
        genres={movie.genres}
        genreBasePath="/movies"
        cast={movie.cast}
      />
      <SimilarRow items={movie.similar} />
    </article>
  );
}
