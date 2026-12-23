"use client";

import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { useLocale } from "next-intl";
import { useSession } from "@/features/session/use-session";
import { api, csrf } from "@/lib/api/browser";
import { ApiError, unwrap } from "@/lib/api/errors";
import type { MediaKey, SaveProgressRequest } from "@/lib/api/types";
import { queryKeys } from "@/lib/query-keys";
import { useWithoutRemoved } from "./removed-progress";

let lastSave: Promise<unknown> = Promise.resolve();

/** A position asked for while one is being saved could be the previous one. */
export const lastSaveSettled = () => lastSave;

/** "always" is for those who cannot use a position already in memory, not even a recent one. */
export type RefetchOnMount = true | "always";

/** Progress of a title. `data` is null for anyone who has never started watching it. */
export function useProgress(key: MediaKey, refetchOnMount: RefetchOnMount = true) {
  const session = useSession();
  return useQuery({
    queryKey: queryKeys.progress(key),
    queryFn: async () => {
      await lastSaveSettled();
      try {
        return await unwrap(
          api.GET("/me/progress/{mediaType}/{tmdbId}", {
            params: { path: { mediaType: key.mediaType, tmdbId: key.tmdbId } },
          }),
        );
      } catch (error) {
        if (error instanceof ApiError && error.code === "NOT_FOUND") return null;
        throw error;
      }
    },
    enabled: session.status === "user",
    refetchOnMount,
  });
}

export function useProgressList(page: number) {
  const locale = useLocale();
  const session = useSession();
  return useQuery({
    queryKey: queryKeys.progressList(locale, page),
    queryFn: () => unwrap(api.GET("/me/progress", { params: { query: { locale, page } } })),
    select: useWithoutRemoved(),
    enabled: session.status === "user",
    placeholderData: keepPreviousData,
  });
}

/** `keepalive` lets the request complete even if the page is closing. */
export function saveProgress(key: MediaKey, body: SaveProgressRequest): Promise<unknown> {
  const save = unwrap(
    api.PUT("/me/progress/{mediaType}/{tmdbId}", {
      params: { path: { mediaType: key.mediaType, tmdbId: key.tmdbId }, ...csrf },
      body,
      keepalive: true,
    }),
  );
  lastSave = save.catch(() => undefined);
  return save;
}
