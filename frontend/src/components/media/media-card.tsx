import { useTranslations } from "next-intl";
import type { ReactNode } from "react";
import { Link } from "@/i18n/navigation";
import type { MediaSummary } from "@/lib/api/types";
import { mediaHref } from "@/lib/media-href";
import { LibraryButton } from "./library-buttons";
import { RatingBadge } from "./rating-badge";
import { TmdbImage } from "./tmdb-image";

type MediaCardProps = {
  media: MediaSummary;
  /** Destination other than the title page, for example the episode to resume. */
  href?: string;
  /** Line under the title, in place of type and year. */
  caption?: string;
  /** Progress from 0 to 100. */
  progress?: number;
  extraAction?: ReactNode;
};

/** The title is the link, stretched over the whole card. The buttons stay outside it and appear with the keyboard too. */
export function MediaCard({ media, href, caption, progress, extraAction }: MediaCardProps) {
  const t = useTranslations("media");
  return (
    <article className="group/card relative flex h-full flex-col gap-2.5">
      <div className="relative aspect-2/3 overflow-hidden rounded-lg bg-muted ring-1 ring-border transition duration-300 group-focus-within/card:ring-2 group-focus-within/card:ring-ring group-hover/card:ring-2 group-hover/card:ring-ring">
        <TmdbImage
          path={media.posterPath}
          kind="poster"
          sizes="(min-width: 1280px) 208px, (min-width: 640px) 176px, 44vw"
          className="transition duration-500 group-hover/card:scale-105"
        />
        {progress === undefined ? null : (
          <div className="absolute inset-x-2 bottom-2 h-1.5 overflow-hidden rounded-full bg-neutral-950/70">
            <div className="h-full rounded-full bg-cyan-400" style={{ width: `${progress}%` }} />
          </div>
        )}
      </div>
      <div className="min-w-0">
        <h3 className="line-clamp-2 leading-snug font-semibold">
          <Link href={href ?? mediaHref(media)} className="outline-none after:absolute after:inset-0">
            {media.title}
          </Link>
        </h3>
        <p className="mt-1 flex flex-wrap items-center gap-x-2.5 text-sm text-muted-foreground">
          <span>{caption ?? [t(media.mediaType), media.year].filter(Boolean).join(", ")}</span>
          {caption ? null : <RatingBadge value={media.voteAverage} className="text-foreground" />}
          {progress === undefined ? null : <span className="sr-only">{t("progress", { percent: progress })}</span>}
        </p>
      </div>
      <div className="absolute top-2 right-2 z-10 flex flex-col gap-2 *:opacity-0 *:group-focus-within/card:opacity-100 *:group-hover/card:opacity-100 *:data-[saved=true]:opacity-100 *:touch:opacity-100">
        <LibraryButton list="favorites" media={media} />
        <LibraryButton list="watchlist" media={media} />
        {extraAction}
      </div>
    </article>
  );
}
