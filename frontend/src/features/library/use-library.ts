"use client";

import { keepPreviousData, queryOptions, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useLocale } from "next-intl";
import { toast } from "sonner";
import { loginHref } from "@/features/session/safe-next";
import { useCurrentPath } from "@/features/session/use-current-path";
import { csrf, sessionQuery, useSession } from "@/features/session/use-session";
import { useRouter } from "@/i18n/navigation";
import { api } from "@/lib/api/browser";
import { unwrap } from "@/lib/api/errors";
import type { LibraryStatus, MediaKey } from "@/lib/api/types";
import { queryKeys, type SavedList } from "@/lib/query-keys";
import { useErrorMessage } from "@/lib/use-error-message";

const statusQuery = queryOptions({
  queryKey: queryKeys.libraryStatus,
  queryFn: () => unwrap(api.GET("/me/library/status")),
  staleTime: 60_000,
});

const isSame = (a: MediaKey, b: MediaKey) => a.mediaType === b.mediaType && a.tmdbId === b.tmdbId;

function withEntry(status: LibraryStatus, list: SavedList, key: MediaKey, saved: boolean): LibraryStatus {
  const others = status[list].filter((entry) => !isSame(entry, key));
  return { ...status, [list]: saved ? [{ mediaType: key.mediaType, tmdbId: key.tmdbId }, ...others] : others };
}

/** Una sola richiesta per tutti i cuori e i segnalibri della pagina. */
function useLibraryStatus(): LibraryStatus | undefined {
  const isUser = useSession().status === "user";
  const { data } = useQuery({ ...statusQuery, enabled: isUser });
  return isUser ? data : undefined;
}

/** Unico punto in cui si aggiunge o toglie un titolo da una lista. */
export function useLibraryToggle(list: SavedList, key: MediaKey) {
  const status = useLibraryStatus();
  const queryClient = useQueryClient();
  const router = useRouter();
  const path = useCurrentPath();
  const errorMessage = useErrorMessage();
  const isIn = (current?: LibraryStatus) => current?.[list].some((entry) => isSame(entry, key)) ?? false;

  const setSaved = (saved: boolean) =>
    queryClient.setQueryData<LibraryStatus>(queryKeys.libraryStatus, (current) =>
      withEntry(current ?? { favorites: [], watchlist: [] }, list, key, saved),
    );

  const mutation = useMutation({
    // Le richieste sullo stesso titolo partono una dopo l'altra: due clic veloci non si scavalcano.
    scope: { id: `${list}-${key.mediaType}-${key.tmdbId}` },
    mutationFn: (saved: boolean) => {
      const params = { path: { mediaType: key.mediaType, tmdbId: key.tmdbId }, ...csrf };
      if (list === "favorites") {
        return unwrap(
          saved
            ? api.PUT("/me/favorites/{mediaType}/{tmdbId}", { params })
            : api.DELETE("/me/favorites/{mediaType}/{tmdbId}", { params }),
        );
      }
      return unwrap(
        saved
          ? api.PUT("/me/watchlist/{mediaType}/{tmdbId}", { params })
          : api.DELETE("/me/watchlist/{mediaType}/{tmdbId}", { params }),
      );
    },
    onMutate: async (saved) => {
      await queryClient.cancelQueries({ queryKey: queryKeys.libraryStatus });
      setSaved(saved);
    },
    onError: (error, saved) => {
      setSaved(!saved);
      toast.error(errorMessage(error));
    },
    onSettled: () => queryClient.invalidateQueries({ queryKey: queryKeys.savedLists(list) }),
  });

  /** Un clic fatto mentre la sessione o le liste si stanno ancora caricando aspetta la risposta: non va perso. */
  const toggle = async () => {
    try {
      const user = await queryClient.ensureQueryData(sessionQuery);
      if (!user) return router.push(loginHref(path));
      mutation.mutate(!isIn(await queryClient.ensureQueryData(statusQuery)));
    } catch (error) {
      toast.error(errorMessage(error));
    }
  };

  return { isSaved: isIn(status), toggle };
}

export function useSavedList(list: SavedList, page: number) {
  const locale = useLocale();
  const session = useSession();
  return useQuery({
    queryKey: queryKeys.savedList(list, locale, page),
    queryFn: () => {
      const params = { query: { locale, page } };
      return unwrap(list === "favorites" ? api.GET("/me/favorites", { params }) : api.GET("/me/watchlist", { params }));
    },
    enabled: session.status === "user",
    placeholderData: keepPreviousData,
  });
}
