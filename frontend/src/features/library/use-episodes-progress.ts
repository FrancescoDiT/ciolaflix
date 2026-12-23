"use client";

import { useQuery } from "@tanstack/react-query";
import { useSession } from "@/features/session/use-session";
import { api } from "@/lib/api/browser";
import { unwrap } from "@/lib/api/errors";
import { queryKeys } from "@/lib/query-keys";
import { lastSaveSettled, type RefetchOnMount } from "./use-progress";

/** Saved positions of the episodes already started. */
export function useEpisodesProgress(tmdbId: number, refetchOnMount: RefetchOnMount = true) {
  const session = useSession();
  return useQuery({
    queryKey: queryKeys.episodesProgress(tmdbId),
    queryFn: async () => {
      await lastSaveSettled();
      return unwrap(api.GET("/me/progress/tv/{tmdbId}/episodes", { params: { path: { tmdbId } } }));
    },
    enabled: session.status === "user",
    refetchOnMount,
  });
}
