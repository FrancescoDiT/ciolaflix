"use client";

import { useQueryClient } from "@tanstack/react-query";
import { useCallback, useEffect, useLayoutEffect, useRef, type RefObject } from "react";
import { saveProgress } from "@/features/library/use-progress";
import { useSession } from "@/features/session/use-session";
import { ensureCsrfToken } from "@/lib/api/session-fetch";
import type { MediaKey, Progress } from "@/lib/api/types";
import { queryKeys } from "@/lib/query-keys";

const SAVE_EVERY_MS = 15_000;

export type EpisodeRef = { seasonNumber: number; episodeNumber: number };

/**
 * Salva la posizione ogni 15 secondi, in pausa, quando la pagina si nasconde e quando il player si chiude. Restituisce
 * la funzione da chiamare in pausa. Per un ospite non fa nulla.
 */
export function useProgressSaver(
  videoRef: RefObject<HTMLVideoElement | null>,
  key: MediaKey,
  episode: EpisodeRef | null,
  isPlaying: boolean,
) {
  const { mediaType, tmdbId } = key;
  const seasonNumber = episode?.seasonNumber;
  const episodeNumber = episode?.episodeNumber;
  const isUser = useSession().status === "user";
  const queryClient = useQueryClient();
  const lastSaved = useRef<number | null>(null);

  const save = useCallback(() => {
    const video = videoRef.current;
    if (!isUser || !video || !Number.isFinite(video.duration) || video.duration < 1) return;
    const positionSeconds = Math.floor(video.currentTime);
    // Zero significa che la visione non è iniziata: salvarlo cancellerebbe un avanzamento valido.
    if (positionSeconds === 0 || positionSeconds === lastSaved.current) return;
    lastSaved.current = positionSeconds;
    const durationSeconds = Math.floor(video.duration);
    const target = { mediaType, tmdbId };
    queryClient.setQueryData<Progress>(queryKeys.progress(target), {
      ...target,
      positionSeconds,
      durationSeconds,
      seasonNumber: seasonNumber ?? null,
      episodeNumber: episodeNumber ?? null,
      updatedAt: new Date().toISOString(),
    });
    saveProgress(target, { positionSeconds, durationSeconds, seasonNumber, episodeNumber })
      .then(() => queryClient.invalidateQueries({ queryKey: queryKeys.progressLists }))
      // Un salvataggio perso non deve interrompere la visione: il prossimo riprova.
      .catch(() => {
        lastSaved.current = null;
      });
  }, [videoRef, isUser, queryClient, mediaType, tmdbId, seasonNumber, episodeNumber]);

  // La pulizia di un layout effect avviene quando il video è ancora collegato: qui la posizione si legge ancora.
  useLayoutEffect(() => save, [save]);

  useEffect(() => {
    if (!isPlaying) return undefined;
    const timer = setInterval(save, SAVE_EVERY_MS);
    return () => clearInterval(timer);
  }, [isPlaying, save]);

  useEffect(() => {
    if (!isUser) return undefined;
    // Alla chiusura della pagina non c'è tempo per chiedere il token: deve essere già presente.
    ensureCsrfToken().catch(() => undefined);
    const onHide = () => {
      if (document.visibilityState === "hidden") save();
    };
    document.addEventListener("visibilitychange", onHide);
    window.addEventListener("pagehide", save);
    return () => {
      document.removeEventListener("visibilitychange", onHide);
      window.removeEventListener("pagehide", save);
    };
  }, [isUser, save]);

  return save;
}
