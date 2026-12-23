"use client";

import { XIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import { MediaCard } from "@/components/media/media-card";
import type { ProgressItem } from "@/lib/api/types";
import { playHref } from "@/lib/media-href";
import { progressPercent } from "@/lib/time";
import { useRemoveProgress } from "./use-progress";

export function ProgressCard({ item: { media, progress } }: { item: ProgressItem }) {
  const t = useTranslations("media");
  const remove = useRemoveProgress();
  const caption =
    progress.seasonNumber === null || progress.episodeNumber === null
      ? undefined
      : t("episodeCode", { season: progress.seasonNumber, episode: progress.episodeNumber });

  return (
    <MediaCard
      media={media}
      href={playHref(progress)}
      caption={caption}
      progress={progressPercent(progress.positionSeconds, progress.durationSeconds)}
      extraAction={
        <button
          type="button"
          disabled={remove.isPending}
          onClick={() => remove.mutate(progress)}
          aria-label={t("removeProgress", { title: media.title })}
          className="grid size-10 place-items-center rounded-full bg-neutral-950/75 text-white transition hover:bg-neutral-950 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
        >
          <XIcon aria-hidden="true" className="size-5" />
        </button>
      }
    />
  );
}
