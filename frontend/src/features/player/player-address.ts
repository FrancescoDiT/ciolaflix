import type { AppLocale, EpisodeRef } from "@/lib/api/types";

type PlayerAddress = {
  tmdbId: number;
  /** null for a movie. */
  episode: EpisodeRef | null;
  locale: AppLocale;
  /** Seconds to start from, null for the beginning. */
  startAt: number | null;
};

/** Address of the player page. Always a path of this site: the player cannot be pointed at another one. */
export function playerAddress({ tmdbId, episode, locale, startAt }: PlayerAddress): string {
  const path = episode ? `tv/${tmdbId}/${episode.seasonNumber}/${episode.episodeNumber}` : `movie/${tmdbId}`;
  const start = startAt === null ? "" : `&startAt=${Math.floor(startAt)}`;
  return `/embed/${path}?lang=${locale}${start}`;
}
