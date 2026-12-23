import { api, csrf } from "@/lib/api/browser";
import { unwrap } from "@/lib/api/errors";
import type { MediaKey } from "@/lib/api/types";
import type { SavedList } from "@/lib/query-keys";

/** Adds a title to a list or takes it off. Asking twice changes nothing. */
export function sendSaved(list: SavedList, { mediaType, tmdbId }: MediaKey, saved: boolean) {
  const params = { path: { mediaType, tmdbId }, ...csrf };
  if (list === "favorites") {
    return unwrap(
      saved ? api.PUT("/me/favorites/{mediaType}/{tmdbId}", { params }) : api.DELETE("/me/favorites/{mediaType}/{tmdbId}", { params }),
    );
  }
  return unwrap(
    saved ? api.PUT("/me/watchlist/{mediaType}/{tmdbId}", { params }) : api.DELETE("/me/watchlist/{mediaType}/{tmdbId}", { params }),
  );
}
