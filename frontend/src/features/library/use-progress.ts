"use client";

import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useLocale } from "next-intl";
import { toast } from "sonner";
import { csrf, useSession } from "@/features/session/use-session";
import { api } from "@/lib/api/browser";
import { ApiError, unwrap } from "@/lib/api/errors";
import type { MediaKey, SaveProgressRequest } from "@/lib/api/types";
import { queryKeys } from "@/lib/query-keys";
import { useErrorMessage } from "@/lib/use-error-message";

/** Avanzamento di un titolo. `data` è null per chi non ha mai iniziato a guardarlo. */
export function useProgress(key: MediaKey) {
  const session = useSession();
  return useQuery({
    queryKey: queryKeys.progress(key),
    queryFn: async () => {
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
  });
}

export function useProgressList(page: number) {
  const locale = useLocale();
  const session = useSession();
  return useQuery({
    queryKey: queryKeys.progressList(locale, page),
    queryFn: () => unwrap(api.GET("/me/progress", { params: { query: { locale, page } } })),
    enabled: session.status === "user",
    placeholderData: keepPreviousData,
  });
}

/** `keepalive` lascia completare la richiesta anche se la pagina si sta chiudendo. */
export function saveProgress(key: MediaKey, body: SaveProgressRequest): Promise<unknown> {
  return unwrap(
    api.PUT("/me/progress/{mediaType}/{tmdbId}", {
      params: { path: { mediaType: key.mediaType, tmdbId: key.tmdbId }, ...csrf },
      body,
      keepalive: true,
    }),
  );
}

export function useRemoveProgress() {
  const queryClient = useQueryClient();
  const errorMessage = useErrorMessage();
  return useMutation({
    mutationFn: (key: MediaKey) =>
      unwrap(
        api.DELETE("/me/progress/{mediaType}/{tmdbId}", {
          params: { path: { mediaType: key.mediaType, tmdbId: key.tmdbId }, ...csrf },
        }),
      ),
    onSuccess: (_data, key) => {
      queryClient.setQueryData(queryKeys.progress(key), null);
      return queryClient.invalidateQueries({ queryKey: queryKeys.progressLists });
    },
    onError: (error) => toast.error(errorMessage(error)),
  });
}
