"use client";

import { XIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import { useLayoutEffect, useRef } from "react";
import { cardActionClass, CardFrame } from "@/components/media/card-frame";
import { ImageProgress } from "@/components/media/image-progress";
import { TmdbImage } from "@/components/media/tmdb-image";
import type { Progress as WatchProgress, ProgressItem } from "@/lib/api/types";
import { episodeLabel, formatRuntime } from "@/lib/media-format";
import { playHref } from "@/lib/media-href";
import { progressPercent } from "@/lib/time";
import { useRemoveProgress } from "./removed-progress";

/** Wide card of a title to resume, or of the next episode to start. */
export function ProgressCard({ item: { media, progress } }: { item: ProgressItem }) {
  const t = useTranslations("media");
  const details = useProgressDetails(progress);
  const remove = useRemoveProgress();
  const removeRef = useRef<HTMLButtonElement>(null);
  const isLeaving = useRef(false);

  // The card disappears: the keyboard focus moves on instead of going back to the top of the page.
  useLayoutEffect(() => {
    const item = removeRef.current?.closest("li");
    return () => {
      if (!isLeaving.current || !item?.contains(document.activeElement)) return;
      const neighbour = item.nextElementSibling ?? item.previousElementSibling;
      const link = neighbour?.querySelector("a");
      if (link) link.focus();
      else document.querySelector("main")?.focus({ preventScroll: true });
    };
  }, []);

  const removeCard = () => {
    isLeaving.current = true;
    remove(progress, media.title);
  };

  const percent = progressPercent(progress.positionSeconds, progress.durationSeconds);
  return (
    <CardFrame
      media={media}
      href={playHref(progress, "saved")}
      isWide
      image={
        <>
          <TmdbImage
            path={media.backdropPath ?? media.posterPath}
            kind="wide"
            sizes="344px"
            // Of a poster only a part fits: the upper one, where the faces are.
            className={media.backdropPath ? undefined : "object-[50%_25%]"}
          />
          {progress.status === "next_up" ? null : <ImageProgress value={percent} aria-label={t("progress", { percent })} />}
        </>
      }
      details={details}
      actions={
        <button
          ref={removeRef}
          type="button"
          onClick={removeCard}
          aria-label={t("removeProgress", { title: media.title })}
          className={cardActionClass}
        >
          <XIcon aria-hidden="true" className="size-5" />
        </button>
      }
    />
  );
}

function useProgressDetails({ status, positionSeconds, durationSeconds, seasonNumber, episodeNumber }: WatchProgress): string {
  const t = useTranslations("media");
  const time = formatRuntime(Math.max(1, Math.ceil((durationSeconds - positionSeconds) / 60))) ?? "";
  if (seasonNumber === null || episodeNumber === null) return t("timeLeft", { time });
  const episode = episodeLabel({ seasonNumber, episodeNumber });
  return status === "next_up" ? t("nextEpisode", { episode }) : t("episodeTimeLeft", { episode, time });
}
