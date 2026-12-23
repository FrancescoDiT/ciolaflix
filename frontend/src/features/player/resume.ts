import type { Progress } from "@/lib/api/types";
import type { EpisodeRef } from "./use-progress-saver";

const MIN_SECONDS = 5;
const FINISHED_RATIO = 0.95;

/** Secondi da cui riprendere, oppure null se il titolo è appena iniziato o praticamente finito. */
export function resumePosition(progress: Progress | null | undefined): number | null {
  if (!progress || progress.positionSeconds < MIN_SECONDS) return null;
  return progress.positionSeconds < progress.durationSeconds * FINISHED_RATIO ? progress.positionSeconds : null;
}

export function isSameEpisode(progress: Progress, episode: EpisodeRef | null): boolean {
  return (
    progress.seasonNumber === (episode?.seasonNumber ?? null) &&
    progress.episodeNumber === (episode?.episodeNumber ?? null)
  );
}
