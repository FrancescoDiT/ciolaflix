import { cn } from "cn";
import { useLocale, useTranslations } from "next-intl";
import type { ReactNode } from "react";
import { Backdrop } from "@/components/media/backdrop";
import { LibraryButton } from "@/components/media/library-buttons";
import { RatingBadge } from "@/components/media/rating-badge";
import type { MediaSummary } from "@/lib/api/types";
import { mediaHref } from "@/lib/media-href";
import { ShareButton } from "./share-button";

type DetailHeaderProps = {
  media: MediaSummary;
  /** Short facts next to the year, for example the duration. */
  facts: string[];
  action: ReactNode;
  /** With the player open the backdrop is not needed: the header becomes compact. */
  isPlaying: boolean;
};

export function DetailHeader({ media, facts, action, isPlaying }: DetailHeaderProps) {
  const t = useTranslations("media");
  const locale = useLocale();
  return (
    <header
      className={cn(
        "page-gutter relative isolate",
        isPlaying ? "mx-auto w-full max-w-7xl pt-8" : "flex min-h-[34rem] flex-col justify-end pt-28 pb-6 sm:min-h-[70svh]",
      )}
    >
      {isPlaying ? null : <Backdrop path={media.backdropPath} />}
      <h1
        className={cn(
          "max-w-5xl font-display font-black tracking-tight text-balance",
          isPlaying ? "text-4xl leading-none sm:text-5xl" : "text-brand pb-1 text-[clamp(2.75rem,8.5vw,6.5rem)] leading-[0.88]",
        )}
      >
        {media.title}
      </h1>
      <p className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-1 font-medium">
        <span>{[t(media.mediaType), media.year, ...facts].filter(Boolean).join(", ")}</span>
        <RatingBadge value={media.voteAverage} className="text-base" />
      </p>
      {media.overview ? <p className="mt-3 max-w-2xl text-lg text-pretty">{media.overview}</p> : null}
      <div className="mt-6 flex flex-wrap items-center gap-3">
        {action}
        <LibraryButton list="favorites" media={media} tone="surface" />
        <LibraryButton list="watchlist" media={media} tone="surface" />
        <ShareButton title={media.title} href={mediaHref(media)} locale={locale} />
      </div>
    </header>
  );
}
