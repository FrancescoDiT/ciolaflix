import type { MediaKey, MediaType } from "./api/types";

export const CATALOG_PATHS = { movie: "/movies", tv: "/tv" } as const satisfies Record<MediaType, string>;

/** Path of the title page, without the language. */
export function mediaHref({ mediaType, tmdbId }: MediaKey): string {
  return `${CATALOG_PATHS[mediaType]}/${tmdbId}`;
}

type PlayTarget = MediaKey & { seasonNumber?: number | null; episodeNumber?: number | null };

/** Where to start, when the link already says it: from the saved position or from the beginning. Otherwise the player asks. */
type StartFrom = "saved" | "beginning";

/** Path that opens the player. For an episode, season and episode are in the address. */
export function playHref({ seasonNumber, episodeNumber, ...key }: PlayTarget, from?: StartFrom): string {
  const hasEpisode = typeof seasonNumber === "number" && typeof episodeNumber === "number";
  const start = from ? `&from=${from}` : "";
  return `${mediaHref(key)}?${hasEpisode ? `season=${seasonNumber}&episode=${episodeNumber}` : "play=1"}${start}`;
}

export function startFrom(value: string | null): StartFrom | null {
  return value === "saved" || value === "beginning" ? value : null;
}
