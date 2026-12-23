"use client";

import { useQueryClient, type QueryKey } from "@tanstack/react-query";
import { useCallback, useEffect, useRef, useState } from "react";
import { rememberProgress } from "@/features/library/progress-hint";
import { cancelRemoval } from "@/features/library/removed-progress";
import { saveProgress } from "@/features/library/use-progress";
import { useSession } from "@/features/session/use-session";
import { ensureCsrfToken } from "@/lib/api/session-fetch";
import type { EpisodeRef, MediaKey } from "@/lib/api/types";
import { queryKeys } from "@/lib/query-keys";
import type { PlayerEvent } from "./player-message";

const SAVE_EVERY_MS = 15_000;
const AFTER_SEEK_MS = 2_000;
/** Video files can only start from certain frames, a few seconds apart. */
const START_TOLERANCE_SECONDS = 10;
const WATCHED_ENOUGH_SECONDS = 60;
/** A save that fails is tried again. Only after this many in a row, a minute of playing, is it worth telling the user. */
const MAX_FAILURES = 5;

type Viewing = {
  hasStarted: boolean;
  hasSought: boolean;
  position: number;
  duration: number;
  /**
   * Where it started, when that is not where it was asked to or the position saved before is not known. Until it is clear that
   * the user is watching from here, the position saved before is the good one.
   */
  unsureStart: number | null;
  savedPosition: number | null;
  /** When it was last saved, or when it last started playing. */
  savedAt: number;
  /** Saves failed since the last good one. */
  failures: number;
};

/**
 * Saves the position of a movie or an episode from the events of its player: every 15 seconds of playing, on pause, shortly
 * after a jump, at the end, and when the page is hidden or the player closes. Returns the function that takes the events, and
 * whether saving has been failing for a while. Does nothing for a guest.
 */
export function useProgressSaver(
  { mediaType, tmdbId }: MediaKey,
  episode: EpisodeRef | null,
  startAt: number | null,
  isSavedUnknown: boolean,
): { save: (event: PlayerEvent) => void; isFailing: boolean } {
  const seasonNumber = episode?.seasonNumber;
  const episodeNumber = episode?.episodeNumber;
  const isUser = useSession().status === "user";
  const queryClient = useQueryClient();
  const [isFailing, setIsFailing] = useState(false);
  const seekTimer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const viewing = useRef<Viewing>({
    hasStarted: false,
    hasSought: false,
    position: 0,
    duration: 0,
    unsureStart: null,
    savedPosition: null,
    savedAt: 0,
    failures: 0,
  });

  const save = useCallback(() => {
    const now = viewing.current;
    // Read here and not when drawing: once the session has ended nothing else is sent.
    if (!queryClient.getQueryData(queryKeys.session) || now.unsureStart !== null) return;
    const positionSeconds = Math.floor(now.position);
    const durationSeconds = Math.floor(now.duration);
    // Both are zero until viewing starts. A position of zero would wipe out valid progress.
    if (durationSeconds < 1 || positionSeconds === 0 || positionSeconds === now.savedPosition) return;
    now.savedPosition = positionSeconds;
    now.savedAt = Date.now();
    const target = { mediaType, tmdbId };
    cancelRemoval(queryClient, target);
    saveProgress(target, { positionSeconds, durationSeconds, seasonNumber, episodeNumber })
      .then(() => {
        now.failures = 0;
        setIsFailing(false);
        rememberProgress(true);
        const changed: QueryKey[] = [queryKeys.progress(target), queryKeys.progressLists];
        if (mediaType === "tv") changed.push(queryKeys.episodesProgress(tmdbId));
        return Promise.all(changed.map((queryKey) => queryClient.invalidateQueries({ queryKey })));
      })
      // A lost save must not interrupt viewing: the next one tries again.
      .catch(() => {
        if (now.savedPosition === positionSeconds) now.savedPosition = null;
        now.failures += 1;
        if (now.failures >= MAX_FAILURES) setIsFailing(true);
      });
  }, [queryClient, mediaType, tmdbId, seasonNumber, episodeNumber]);

  const onEvent = useCallback(
    ({ event, currentTime, duration }: PlayerEvent) => {
      const now = viewing.current;
      if (event === "seeked") now.hasSought = true;
      if (!now.hasStarted) {
        if (event !== "play" && event !== "timeupdate") return;
        const isElsewhere = startAt !== null && Math.abs(currentTime - startAt) > START_TOLERANCE_SECONDS;
        now.hasStarted = true;
        now.unsureStart = isElsewhere || isSavedUnknown ? currentTime : null;
        now.savedPosition = startAt;
        now.savedAt = Date.now();
      } else if (event === "play" && Math.abs(currentTime - now.position) > START_TOLERANCE_SECONDS) {
        // After an error the video could only start again from somewhere else: the position reached before is the good one.
        now.unsureStart = currentTime;
        now.hasSought = false;
      }
      now.position = event === "ended" ? duration : currentTime;
      now.duration = duration;
      if (now.hasSought || (now.unsureStart !== null && currentTime - now.unsureStart >= WATCHED_ENOUGH_SECONDS)) {
        now.unsureStart = null;
      }

      if (event === "play") {
        now.savedAt = Date.now();
      } else if (event === "timeupdate") {
        if (Date.now() - now.savedAt >= SAVE_EVERY_MS) save();
      } else if (event === "seeked") {
        clearTimeout(seekTimer.current);
        seekTimer.current = setTimeout(save, AFTER_SEEK_MS);
      } else {
        save();
      }
    },
    [save, startAt, isSavedUnknown],
  );

  useEffect(
    () => () => {
      clearTimeout(seekTimer.current);
      save();
    },
    [save],
  );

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

  // On pause no event would try again.
  useEffect(() => {
    if (!isFailing) return undefined;
    const timer = setInterval(save, SAVE_EVERY_MS);
    return () => clearInterval(timer);
  }, [isFailing, save]);

  return { save: onEvent, isFailing };
}
