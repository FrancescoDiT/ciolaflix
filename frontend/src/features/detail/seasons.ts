import type { Episode, EpisodeRef, SeasonDetail, SeasonSummary } from "@/lib/api/types";
import { mediaHref } from "@/lib/media-href";

/** A season with more episodes than this is shown a group at a time: all together they take hundreds of clicks, and megabytes. */
const LONG_SEASON = 100;
export const GROUP_SIZE = 50;

/** Whether it is out depends on the rest of its season, which the browser may not have. */
export type ListedEpisode = Episode & { isOut: boolean };

/** What the page shows of a season: a group of its episodes if it is long, otherwise all of them. */
export type SeasonPart = {
  seasonNumber: number;
  episodes: ListedEpisode[];
  /** Numbers of the first and the last episode of each group. None when the season is all here. */
  groups: [first: number, last: number][];
  /** Index of the group on show. */
  group: number;
};

/** The numbers of a season that is loaded, enough to know which episodes exist. */
export type SeasonNumbers = { seasonNumber: number; episodeNumbers: number[] };

export const isLongSeason = (episodeCount: number): boolean => episodeCount > LONG_SEASON;

/** The group with the episode `near`, or the first one. */
export function seasonPart({ seasonNumber, episodes }: SeasonDetail, today: string, near?: number | null): SeasonPart {
  const size = isLongSeason(episodes.length) ? GROUP_SIZE : LONG_SEASON;
  const parts = Array.from({ length: Math.ceil(episodes.length / size) }, (_, index) => episodes.slice(index * size, (index + 1) * size));
  const group = Math.max(0, parts.findIndex((part) => part.some(({ episodeNumber }) => episodeNumber === near)));
  return {
    seasonNumber,
    episodes: (parts[group] ?? []).map((episode) => ({ ...episode, isOut: isOut(episode, episodes, today) })),
    groups: parts.length > 1 ? parts.map((part) => [part[0]?.episodeNumber ?? 0, part.at(-1)?.episodeNumber ?? 0]) : [],
    group,
  };
}

/** Address of the page open on a season and, if it is long, on the group with the episode `near`. */
export function seasonHref(tmdbId: number, seasonNumber: number, near?: number | null): string {
  return `${mediaHref({ mediaType: "tv", tmdbId })}?season=${seasonNumber}${near ? `&near=${near}` : ""}`;
}

/**
 * TMDB lacks the date of many old episodes and of those still to be announced: without one an episode counts as out, unless an
 * earlier one of its season is not. `today` is yyyy-mm-dd.
 */
export function isOut({ airDate, episodeNumber }: Episode, season: Episode[], today: string): boolean {
  if (airDate !== null) return airDate <= today;
  return !season.some((earlier) => earlier.episodeNumber < episodeNumber && earlier.airDate !== null && earlier.airDate > today);
}

/** Episode to start a show from, or null if it is not out yet. */
export function firstEpisode(seasons: SeasonSummary[], loaded: SeasonDetail | null, today: string): EpisodeRef | null {
  const [first] = seasons;
  if (!first) return null;
  if (loaded?.seasonNumber !== first.seasonNumber) return { seasonNumber: first.seasonNumber, episodeNumber: 1 };
  const [episode] = loaded.episodes;
  return episode && isOut(episode, loaded.episodes, today) ? toRef(episode) : null;
}

/**
 * Next episode in the season, otherwise the first of the following one, which is requested only then. One without a date is not
 * offered: it may still have to air.
 */
export async function nextEpisode(
  seasons: SeasonSummary[],
  season: SeasonDetail,
  episodeNumber: number,
  today: string,
  loadSeason: (seasonNumber: number) => Promise<SeasonDetail | null>,
): Promise<Episode | null> {
  const later = season.episodes.filter((episode) => episode.episodeNumber > episodeNumber);
  const following = seasons.find(({ seasonNumber }) => seasonNumber > season.seasonNumber);
  const candidates = later.length > 0 || !following ? later : (await loadSeason(following.seasonNumber))?.episodes;
  return candidates?.find(({ airDate }) => airDate !== null && airDate <= today) ?? null;
}

/** Episode before this one in the season, otherwise the last of the season before, which is requested only then. */
export async function previousEpisode(
  seasons: SeasonSummary[],
  season: SeasonDetail,
  episodeNumber: number,
  loadSeason: (seasonNumber: number) => Promise<SeasonDetail | null>,
): Promise<Episode | null> {
  const earlier = season.episodes.filter((episode) => episode.episodeNumber < episodeNumber);
  const before = seasons.findLast(({ seasonNumber }) => seasonNumber < season.seasonNumber);
  const candidates = earlier.length > 0 || !before ? earlier : (await loadSeason(before.seasonNumber))?.episodes;
  return candidates?.at(-1) ?? null;
}

/** TMDB sometimes removes or renumbers episodes. Those of a season that is not loaded are taken as good. */
export function stillExists(
  { seasonNumber, episodeNumber }: EpisodeRef,
  seasons: SeasonSummary[],
  loaded: SeasonNumbers | null,
): boolean {
  if (loaded?.seasonNumber === seasonNumber) return loaded.episodeNumbers.includes(episodeNumber);
  return seasons.some((season) => season.seasonNumber === seasonNumber);
}

/** Only the numbers of an episode. */
export function toRef({ seasonNumber, episodeNumber }: Episode): EpisodeRef {
  return { seasonNumber, episodeNumber };
}
