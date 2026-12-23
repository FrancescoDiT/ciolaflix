import type { AppLocale, MediaKey } from "./api/types";

export type SavedList = "favorites" | "watchlist";

/** Tutti i dati personali stanno sotto "me": alla chiusura della sessione si eliminano con una sola chiamata. */
export const queryKeys = {
  session: ["session"] as const,
  me: ["me"] as const,
  libraryStatus: ["me", "library-status"] as const,
  savedLists: (list: SavedList) => ["me", list] as const,
  savedList: (list: SavedList, locale: AppLocale, page: number) => ["me", list, locale, page] as const,
  progressLists: ["me", "progress-list"] as const,
  progressList: (locale: AppLocale, page: number) => ["me", "progress-list", locale, page] as const,
  adminUsers: (query: string, page: number) => ["me", "admin-users", query, page] as const,
  progress: ({ mediaType, tmdbId }: MediaKey) => ["me", "progress", mediaType, tmdbId] as const,
};
