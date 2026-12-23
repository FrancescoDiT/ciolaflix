import type { Messages, useTranslations } from "next-intl";
import type { CastMember, Genre, MediaType, SeasonSummary } from "./api/types";

/** How titles are described, as in the first version of the site. Missing data gives null or an empty list. */

const CAST_SIZE = 5;

/** Order of the genre rows. TMDB genres that are not here come after, in their own order. */
const GENRE_ORDER: Record<MediaType, readonly number[]> = {
  movie: [28, 12, 16, 35, 80, 99, 18, 10751, 14, 36, 27, 10402, 9648, 10749, 878, 10770, 53, 10752, 37],
  tv: [10759, 16, 35, 80, 99, 18, 10751, 10762, 9648, 10763, 10764, 10765, 10766, 10767, 10768, 37],
};

/** 112 → "1h 52m", 50 → "50m", 120 → "2h 0m". */
export function formatRuntime(minutes: number | null | undefined): string | null {
  if (!minutes || minutes < 0) return null;
  const hours = Math.floor(minutes / 60);
  return hours > 0 ? `${hours}h ${minutes % 60}m` : `${minutes}m`;
}

/** "S1:E2", or "S1:E2 • Title" with the title. */
export function episodeLabel(episode: { seasonNumber: number; episodeNumber: number }, title?: string | null): string {
  const code = `S${episode.seasonNumber}:E${episode.episodeNumber}`;
  return title ? `${code} • ${title}` : code;
}

/** "Season 1 (10 ep)". The name comes from TMDB, already in the right language. */
export function seasonLabel({ name, episodeCount }: Pick<SeasonSummary, "name" | "episodeCount">): string {
  return `${name} (${episodeCount} ep)`;
}

/** Specials (season 0) are hidden, and so are announced seasons without episodes. */
export function visibleSeasons(seasons: SeasonSummary[]): SeasonSummary[] {
  return seasons
    .filter(({ seasonNumber, episodeCount }) => seasonNumber > 0 && episodeCount > 0)
    .sort((a, b) => a.seasonNumber - b.seasonNumber);
}

export const mainCast = (cast: CastMember[]): CastMember[] => cast.slice(0, CAST_SIZE);

export function orderGenres(genres: Genre[], mediaType: MediaType): Genre[] {
  const order = GENRE_ORDER[mediaType];
  const rank = ({ id }: Genre) => (order.includes(id) ? order.indexOf(id) : order.length);
  return [...genres].sort((a, b) => rank(a) - rank(b));
}

/** The names of the first version, by TMDB id. A genre that is not among them keeps the name sent by the API. */
export function genreName({ id, name }: Genre, t: ReturnType<typeof useTranslations<"genres">>): string {
  const key = String(id) as keyof Messages["genres"];
  return t.has(key) ? t(key) : name;
}
