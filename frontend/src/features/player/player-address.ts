import type { AppLocale, EpisodeRef } from "@/lib/api/types";
import { streamingOrigin } from "@/lib/csp";

type PlayerAddress = {
  tmdbId: number;
  /** null for a movie. */
  episode: EpisodeRef | null;
  locale: AppLocale;
  /** Seconds to start from, null for the beginning. */
  startAt: number | null;
  /** External streaming origin; defaults to reading NEXT_PUBLIC_STREAMING_DOMAIN. */
  origin?: string | null;
};

/** Address of the player page on the external streaming domain, or null when none is configured. */
export function playerAddress({ tmdbId, episode, locale, startAt, origin = streamingOrigin() }: PlayerAddress): string | null {
  if (origin === null) return null;
  const path = episode ? `tv/${tmdbId}/${episode.seasonNumber}/${episode.episodeNumber}` : `movie/${tmdbId}`;
  const start = startAt === null ? "" : `&startAt=${Math.floor(startAt)}`;
  return `${origin}/${path}?lang=${locale}${start}`;
}
