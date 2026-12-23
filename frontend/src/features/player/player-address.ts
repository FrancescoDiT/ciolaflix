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

/** Address of the player page: the external streaming domain when configured, otherwise this site's player page. */
export function playerAddress({ tmdbId, episode, locale, startAt }: PlayerAddress): string {
  const path = episode ? `tv/${tmdbId}/${episode.seasonNumber}/${episode.episodeNumber}` : `movie/${tmdbId}`;
  const start = startAt === null ? "" : `&startAt=${Math.floor(startAt)}`;
  const origin = streamingOrigin();
  return `${origin ?? "/embed"}/${path}?lang=${locale}${start}`;
}
