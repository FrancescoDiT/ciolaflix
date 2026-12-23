"use client";

import { useFormatter, useTranslations } from "next-intl";
import type { Progress } from "@/lib/api/types";
import { formatRuntime } from "@/lib/media-format";
import { progressPercent } from "@/lib/time";
import type { ListedEpisode } from "./seasons";

type EpisodeStateOptions = {
  progress: Progress | undefined;
  /** Only for the one in the player: "chosen" if there is no video to watch. */
  inPlayer?: "playing" | "chosen";
};

/** What to say about an episode under its title, and how much of it has been watched. */
export function useEpisodeState(episode: ListedEpisode, { progress, inPlayer }: EpisodeStateOptions) {
  const t = useTranslations("detail");
  const format = useFormatter();

  const text = () => {
    if (inPlayer) return t(inPlayer === "playing" ? "nowPlaying" : "chosenEpisode");
    if (!episode.isOut) {
      if (!episode.airDate) return t("unavailable");
      return t("airs", { date: format.dateTime(new Date(`${episode.airDate}T12:00:00Z`), { dateStyle: "long" }) });
    }
    if (progress?.status === "finished") return t("watched");
    if (progress) {
      const minutes = Math.max(1, Math.ceil((progress.durationSeconds - progress.positionSeconds) / 60));
      return t("timeLeft", { time: formatRuntime(minutes) ?? "" });
    }
    return formatRuntime(episode.runtimeMinutes);
  };

  const percent =
    progress?.status === "finished" ? 100 : progressPercent(progress?.positionSeconds ?? 0, progress?.durationSeconds ?? 0);
  return { text: text(), percent };
}
