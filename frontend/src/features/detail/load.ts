import "server-only";

import { notFound } from "next/navigation";
import { ApiError, orNull } from "@/lib/api/errors";
import { getPlayback, getSeason } from "@/lib/api/server";
import type { EpisodeRef, MediaKey, PlaybackSource, SeasonDetail } from "@/lib/api/types";

/** A title that does not exist shows the "not found" page; other errors reach error.tsx, which offers "try again". */
export async function orNotFound<T>(request: Promise<T>): Promise<T> {
  try {
    return await request;
  } catch (error) {
    if (error instanceof ApiError && error.code === "NOT_FOUND") notFound();
    throw error;
  }
}

export function loadPlayback({ mediaType, tmdbId }: MediaKey, episode: EpisodeRef | null): Promise<PlaybackSource | null> {
  return orNull(getPlayback(mediaType, tmdbId, episode?.seasonNumber, episode?.episodeNumber));
}

export function loadSeason(...args: Parameters<typeof getSeason>): Promise<SeasonDetail | null> {
  return orNull(getSeason(...args));
}
