import type { SeasonDetail, SeasonSummary } from "@/lib/api/types";
import type { EpisodeRef } from "@/features/player/use-progress-saver";

/** In order, with the specials (season 0) at the end. */
export function orderSeasons(seasons: SeasonSummary[]): SeasonSummary[] {
  const rank = ({ seasonNumber }: SeasonSummary) => (seasonNumber === 0 ? Infinity : seasonNumber);
  return [...seasons].sort((a, b) => (rank(a) === rank(b) ? 0 : rank(a) - rank(b)));
}

/** Next episode in the season, otherwise the first of the following season. Specials have no next one. */
export function nextEpisode(seasons: SeasonSummary[], season: SeasonDetail, episodeNumber: number): EpisodeRef | null {
  const inSeason = season.episodes.find((episode) => episode.episodeNumber > episodeNumber);
  if (inSeason) return { seasonNumber: season.seasonNumber, episodeNumber: inSeason.episodeNumber };
  if (season.seasonNumber === 0) return null;
  const following = orderSeasons(seasons).find(
    (candidate) => candidate.seasonNumber > season.seasonNumber && candidate.episodeCount > 0,
  );
  return following ? { seasonNumber: following.seasonNumber, episodeNumber: 1 } : null;
}
