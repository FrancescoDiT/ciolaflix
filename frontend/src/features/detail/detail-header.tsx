import { cn } from "cn";
import { useLocale, useTranslations } from "next-intl";
import type { ReactNode } from "react";
import { LibraryButton } from "@/components/media/library-buttons";
import { RatingBadge } from "@/components/media/rating-badge";
import { TmdbImage } from "@/components/media/tmdb-image";
import { FittedTitle } from "@/components/titles/fitted-title";
import { SCENE_IMAGE_SIZES, TitleScene } from "@/components/titles/title-scene";
import { Link } from "@/i18n/navigation";
import type { CastMember, Genre, MediaSummary } from "@/lib/api/types";
import { genreName, mainCast } from "@/lib/media-format";
import { CATALOG_PATHS, mediaHref } from "@/lib/media-href";
import { Overview } from "./overview";
import { ShareButton } from "./share-button";
import { HEADER_HEIGHT } from "./title-page-skeleton";

const MAX_AUTHORS = 3;

const POSTER_SIZES = "(min-width: 1024px) 374px, 256px";

type DetailHeaderProps = {
  media: MediaSummary;
  /** Running time of a movie, or seasons and episodes of a show. */
  length: string | null;
  /** Directors of a movie or creators of a show. */
  authors: { label: string; names: string[] };
  genres: Genre[];
  cast: CastMember[];
  action: ReactNode;
  startOver: ReactNode;
};

/** Everything about the title, on its field. Data that is missing disappears along with its label. */
export function DetailHeader({ media, length, authors, genres, cast, action, startOver }: DetailHeaderProps) {
  const t = useTranslations("detail");
  const tMedia = useTranslations("media");
  const locale = useLocale();
  const actors = mainCast(cast);
  const facts: [label: string, value: ReactNode][] = [
    [authors.label, authors.names.slice(0, MAX_AUTHORS).join(", ")],
    [t("cast"), actors.map(({ name }) => name).join(", ")],
    [t("genres"), genres.length > 0 ? <GenreLinks genres={genres} basePath={CATALOG_PATHS[media.mediaType]} /> : null],
  ];
  const path = media.backdropPath ?? media.posterPath;
  const isPoster = media.backdropPath === null;
  return (
    <TitleScene
      mediaType={media.mediaType}
      className={cn(HEADER_HEIGHT, "pb-9 lg:items-start lg:pb-14 lg:[--scene-top:7rem]")}
      isPoster={isPoster}
      image={
        path ? (
          <TmdbImage
            path={path}
            kind={isPoster ? "wide" : "backdrop"}
            sizes={isPoster ? POSTER_SIZES : SCENE_IMAGE_SIZES}
            preload
            // Faces are seldom in the lower half: they stay in view where the image is cut.
            className="object-[50%_25%]"
          />
        ) : undefined
      }
    >
      {/* Without an image the title is one. */}
      <FittedTitle as="h1" title={media.title} className={path ? "lg:mt-8" : "lg:max-w-[64rem]"} />
      <p className="flex flex-wrap items-center gap-x-4 gap-y-1 font-semibold">
        {[tMedia(media.mediaType), media.year, length].filter(Boolean).map((fact) => (
          <span key={fact}>{fact}</span>
        ))}
        <RatingBadge value={media.voteAverage} className="text-base" />
      </p>
      {/* The button comes first where a long text would push it off the screen. */}
      <div className="mt-1 flex w-full flex-wrap items-center gap-3 lg:order-1 short:gap-2">
        {action}
        {/* Together on the next line where there is no room for all of them. The last one arrives later: it has its place already. */}
        <div className="flex min-w-[min(100%,19.5rem)] gap-3 lg:not-touch:min-w-57 short:min-w-54 short:gap-2">
          <LibraryButton list="favorites" media={media} tone="surface" />
          <LibraryButton list="watchlist" media={media} tone="surface" />
          <ShareButton title={media.title} href={mediaHref(media)} locale={locale} />
          {startOver}
        </div>
      </div>
      {media.overview ? <Overview text={media.overview} /> : null}
      <dl className="mt-1 grid grid-cols-[auto_minmax(0,1fr)] gap-x-4 gap-y-1 lg:order-2">
        {facts.map(([label, value]) =>
          value ? (
            <div key={label} className="contents">
              <dt className="font-semibold">{label}</dt>
              <dd>{value}</dd>
            </div>
          ) : null,
        )}
      </dl>
    </TitleScene>
  );
}

function GenreLinks({ genres, basePath }: { genres: Genre[]; basePath: string }) {
  const t = useTranslations("genres");
  return genres.map((genre, index) => (
    <span key={genre.id}>
      {index > 0 ? ", " : null}
      <Link href={`${basePath}?genre=${genre.id}`} className="rounded-sm underline underline-offset-4 hover:no-underline">
        {genreName(genre, t)}
      </Link>
    </span>
  ));
}
