import type { SeasonDetail, SeasonSummary } from "@/lib/api/types";
import type { EpisodeRef } from "@/features/player/use-progress-saver";

/** In ordine, con gli speciali (stagione 0) in fondo. */
export function orderSeasons(seasons: SeasonSummary[]): SeasonSummary[] {
  const rank = ({ seasonNumber }: SeasonSummary) => (seasonNumber === 0 ? Infinity : seasonNumber);
  return [...seasons].sort((a, b) => (rank(a) === rank(b) ? 0 : rank(a) - rank(b)));
}

/** Episodio successivo nella stagione, altrimenti il primo della stagione dopo. Gli speciali non hanno un seguito. */
export function nextEpisode(seasons: SeasonSummary[], season: SeasonDetail, episodeNumber: number): EpisodeRef | null {
  const inSeason = season.episodes.find((episode) => episode.episodeNumber > episodeNumber);
  if (inSeason) return { seasonNumber: season.seasonNumber, episodeNumber: inSeason.episodeNumber };
  if (season.seasonNumber === 0) return null;
  const following = orderSeasons(seasons).find(
    (candidate) => candidate.seasonNumber > season.seasonNumber && candidate.episodeCount > 0,
  );
  return following ? { seasonNumber: following.seasonNumber, episodeNumber: 1 } : null;
}
