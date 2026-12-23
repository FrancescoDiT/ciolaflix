import type { MediaKey } from "./api/types";

/** Percorso della scheda, senza lingua. */
export function mediaHref({ mediaType, tmdbId }: MediaKey): string {
  return mediaType === "movie" ? `/movies/${tmdbId}` : `/tv/${tmdbId}`;
}

type PlayTarget = MediaKey & { seasonNumber?: number | null; episodeNumber?: number | null };

/** Percorso che apre il player. Per un episodio, stagione ed episodio stanno nell'indirizzo. */
export function playHref({ seasonNumber, episodeNumber, ...key }: PlayTarget): string {
  const hasEpisode = typeof seasonNumber === "number" && typeof episodeNumber === "number";
  return `${mediaHref(key)}?${hasEpisode ? `season=${seasonNumber}&episode=${episodeNumber}` : "play=1"}`;
}
