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
 * Saves the position every 15 seconds, on pause, when the page is hidden and when the player closes. Returns the function
 * to call on pause. Does nothing for a guest.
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
    // Zero means viewing has not started: saving it would wipe out valid progress.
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
      // A lost save must not interrupt viewing: the next one tries again.
      .catch(() => {
        lastSaved.current = null;
      });
  }, [videoRef, isUser, queryClient, mediaType, tmdbId, seasonNumber, episodeNumber]);

  // A layout effect is cleaned up while the video is still attached: the position can still be read here.
  useLayoutEffect(() => save, [save]);

  useEffect(() => {
    if (!isPlaying) return undefined;
    const timer = setInterval(save, SAVE_EVERY_MS);
    return () => clearInterval(timer);
  }, [isPlaying, save]);

  useEffect(() => {
    if (!isUser) return undefined;
    // When the page closes there is no time to request the token: it must already be there.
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
