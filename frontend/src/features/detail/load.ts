import "server-only";

import { notFound } from "next/navigation";
import { ApiError } from "@/lib/api/errors";
import { getPlayback } from "@/lib/api/server";
import type { AppLocale, MediaKey, PlaybackSource } from "@/lib/api/types";
import type { EpisodeRef } from "@/features/player/use-progress-saver";

/** A title that does not exist shows the "not found" page; other errors reach error.tsx, which offers "try again". */
export async function orNotFound<T>(request: Promise<T>): Promise<T> {
  try {
    return await request;
  } catch (error) {
    if (error instanceof ApiError && error.code === "NOT_FOUND") notFound();
    throw error;
  }
}

/** null when the source cannot be known: the page stays usable. */
export async function loadPlayback(
  locale: AppLocale,
  { mediaType, tmdbId }: MediaKey,
  episode: EpisodeRef | null,
): Promise<PlaybackSource | null> {
  try {
    return await getPlayback(locale, mediaType, tmdbId, episode?.seasonNumber, episode?.episodeNumber);
  } catch (error) {
    if (error instanceof ApiError) return null;
    throw error;
  }
}
