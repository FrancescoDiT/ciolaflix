import type { Metadata } from "next";
import { getLocale, getTranslations } from "next-intl/server";
import { notFound } from "next/navigation";
import { DetailHeader } from "@/features/detail/detail-header";
import { orNotFound } from "@/features/detail/load";
import { SimilarRow } from "@/features/detail/similar-row";
import { titleMetadata } from "@/features/detail/title-metadata";
import { TitlePage } from "@/features/detail/title-page";
import { StartOverButton, WatchCta } from "@/features/detail/watch-cta";
import { WatchHeading } from "@/features/detail/watch-heading";
import { WatchLayout } from "@/features/detail/watch-layout";
import { Player } from "@/features/player/player";
import { getMovie } from "@/lib/api/server";
import { formatRuntime } from "@/lib/media-format";
import { mediaHref } from "@/lib/media-href";
import { firstParam, positiveInt } from "@/lib/params";

type Props = PageProps<"/[locale]/movies/[id]">;

async function loadMovie(params: Props["params"]) {
  const tmdbId = positiveInt((await params).id);
  if (!tmdbId) notFound();
  return orNotFound(getMovie(await getLocale(), tmdbId));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const [{ media }, t] = await Promise.all([loadMovie(params), getTranslations("media")]);
  return titleMetadata(media, t("movie"));
}

export default async function MoviePage({ params, searchParams }: Props) {
  const [movie, t, query] = await Promise.all([
    loadMovie(params),
    getTranslations("detail"),
    searchParams,
  ]);
  const { media, runtimeMinutes, directors } = movie;
  const isPlaying = firstParam(query.play) === "1";
  const key = { mediaType: "movie", tmdbId: media.tmdbId } as const;

  return (
    <TitlePage title={media.title} isPlaying={isPlaying}>
      {isPlaying ? (
        <WatchLayout
          player={
            <Player
              media={key}
              title={media.title}
              episode={null}
              backdropPath={media.backdropPath}
              closeHref={mediaHref(media)}
              next={null}
            />
          }
          heading={<WatchHeading media={key} title={media.title} />}
        />
      ) : (
        <DetailHeader
          media={media}
          length={formatRuntime(runtimeMinutes)}
          authors={{ label: t("director", { count: directors.length }), names: directors }}
          genres={movie.genres}
          cast={movie.cast}
          action={<WatchCta media={key} />}
          startOver={<StartOverButton media={key} />}
        />
      )}
      <SimilarRow items={movie.similar} />
    </TitlePage>
  );
}
