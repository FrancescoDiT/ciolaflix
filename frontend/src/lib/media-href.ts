import type { MediaKey } from "./api/types";

/** Path of the title page, without the language. */
export function mediaHref({ mediaType, tmdbId }: MediaKey): string {
  return mediaType === "movie" ? `/movies/${tmdbId}` : `/tv/${tmdbId}`;
}

type PlayTarget = MediaKey & { seasonNumber?: number | null; episodeNumber?: number | null };

/** Path that opens the player. For an episode, season and episode are in the address. */
export function playHref({ seasonNumber, episodeNumber, ...key }: PlayTarget): string {
  const hasEpisode = typeof seasonNumber === "number" && typeof episodeNumber === "number";
  return `${mediaHref(key)}?${hasEpisode ? `season=${seasonNumber}&episode=${episodeNumber}` : "play=1"}`;
}
