import type { AppLocale, EpisodeRef } from "@/lib/api/types";
import { streamingOrigin } from "@/lib/csp";

type PlayerAddress = {
  tmdbId: number;
  /** null for a movie. */
  episode: EpisodeRef | null;
  locale: AppLocale;
  /** Seconds to start from, null for the beginning. */
  startAt: number | null;
};

/** Address of the player page on the external streaming domain, or null when none is configured. */
export function playerAddress({ tmdbId, episode, locale, startAt }: PlayerAddress): string | null {
  const origin = streamingOrigin();
  if (origin === null) return null;
  const path = episode ? `tv/${tmdbId}/${episode.seasonNumber}/${episode.episodeNumber}` : `movie/${tmdbId}`;
  const start = startAt === null ? "" : `&startAt=${Math.floor(startAt)}`;
  return `${origin}/${path}?lang=${locale}${start}`;
}
