import type { AppLocale, EpisodeRef, MediaKey, MediaType } from "./api/types";

export type SavedList = "favorites" | "watchlist";

/** All personal data is under "me": when the session closes, a single call removes it. */
export const queryKeys = {
  session: ["session"] as const,
  genre: (locale: AppLocale, mediaType: MediaType, genreId: number) => ["catalog", "genre", locale, mediaType, genreId] as const,
  season: (locale: AppLocale, tmdbId: number, seasonNumber: number) => ["catalog", "season", locale, tmdbId, seasonNumber] as const,
  trending: (locale: AppLocale) => ["catalog", "trending", locale] as const,
  search: (locale: AppLocale, query: string) => ["catalog", "search", locale, query] as const,
  hasVideo: (tmdbId: number, episode: EpisodeRef | null) =>
    ["has-video", tmdbId, episode?.seasonNumber, episode?.episodeNumber] as const,
  me: ["me"] as const,
  libraryStatus: ["me", "library-status"] as const,
  savedLists: (list: SavedList) => ["me", list] as const,
  savedList: (list: SavedList, locale: AppLocale, page: number) => ["me", list, locale, page] as const,
  progressLists: ["me", "progress-list"] as const,
  progressList: (locale: AppLocale, page: number) => ["me", "progress-list", locale, page] as const,
  resumable: (locale: AppLocale) => ["me", "progress-list", "resumable", locale] as const,
  /** Titles taken off "Continue watching" that the server does not know about yet. */
  removedProgress: ["me", "removed-progress"] as const,
  adminUsers: (query: string, page: number) => ["me", "admin-users", query, page] as const,
  episodesProgress: (tmdbId: number) => ["me", "episodes-progress", tmdbId] as const,
  progress: ({ mediaType, tmdbId }: MediaKey) => ["me", "progress", mediaType, tmdbId] as const,
};
