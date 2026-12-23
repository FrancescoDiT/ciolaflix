import "server-only";

import { notFound } from "next/navigation";
import { ApiError } from "@/lib/api/errors";
import { getPlayback } from "@/lib/api/server";
import type { AppLocale, MediaKey, PlaybackSource } from "@/lib/api/types";
import type { EpisodeRef } from "@/features/player/use-progress-saver";

/** Un titolo inesistente mostra la pagina "non trovata"; gli altri errori arrivano a error.tsx, che offre "riprova". */
export async function orNotFound<T>(request: Promise<T>): Promise<T> {
  try {
    return await request;
  } catch (error) {
    if (error instanceof ApiError && error.code === "NOT_FOUND") notFound();
    throw error;
  }
}

/** null quando la sorgente non si può conoscere: la scheda resta utilizzabile. */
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
