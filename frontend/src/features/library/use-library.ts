"use client";

import { keepPreviousData, queryOptions, useMutation, useMutationState, useQuery, useQueryClient } from "@tanstack/react-query";
import { useLocale } from "next-intl";
import { toast } from "sonner";
import { rememberSave } from "@/features/session/pending-save";
import { loginHref } from "@/features/session/safe-next";
import { useCurrentPath } from "@/features/session/use-current-path";
import { sessionQuery, useSession } from "@/features/session/use-session";
import { useRouter } from "@/i18n/navigation";
import { api } from "@/lib/api/browser";
import { unwrap } from "@/lib/api/errors";
import type { LibraryStatus, MediaKey } from "@/lib/api/types";
import { queryKeys, type SavedList } from "@/lib/query-keys";
import { useErrorMessage } from "@/lib/use-error-message";
import { sendSaved } from "./send-saved";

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

/** A single request for all the hearts and bookmarks on the page. */
function useLibraryStatus(): LibraryStatus | undefined {
  const isUser = useSession().status === "user";
  const { data } = useQuery({ ...statusQuery, enabled: isUser });
  return isUser ? data : undefined;
}

/** The only place where a title is added to or removed from a list. */
export function useLibraryToggle(list: SavedList, media: MediaKey & { title: string }) {
  const status = useLibraryStatus();
  const queryClient = useQueryClient();
  const router = useRouter();
  const path = useCurrentPath();
  const errorMessage = useErrorMessage();
  const mutationKey = ["library-toggle", list, media.mediaType, media.tmdbId];
  /** The last press still waiting for its answer. The list changes only when one succeeds, so a failure has nothing to undo. */
  const wanted = useMutationState({
    filters: { mutationKey, status: "pending" },
    select: ({ state }) => state.variables as boolean,
  }).at(-1);
  const isIn = (current?: LibraryStatus) => wanted ?? current?.[list].some((entry) => isSame(entry, media)) ?? false;

  const mutation = useMutation({
    mutationKey,
    // Requests for the same title go out one after the other: two quick clicks do not overtake each other.
    scope: { id: mutationKey.join("-") },
    mutationFn: (saved: boolean) => sendSaved(list, media, saved),
    onMutate: () => queryClient.cancelQueries({ queryKey: queryKeys.libraryStatus }),
    onSuccess: (_answer, saved) => {
      queryClient.setQueryData<LibraryStatus>(queryKeys.libraryStatus, (current) => current && withEntry(current, list, media, saved));
    },
    onError: (error) => toast.error(errorMessage(error)),
    // Not awaited: the press counts as waiting until then, and after a failure the heart would stay wrong while the list loads.
    onSettled: () => void queryClient.invalidateQueries({ queryKey: queryKeys.savedLists(list) }),
  });

  /**
   * A click made while the session or lists are still loading waits for the response: it is not lost. Nor is a guest's: the login
   * page says what it is for, and the title is saved once the session is open.
   */
  const toggle = async () => {
    try {
      const user = await queryClient.ensureQueryData(sessionQuery);
      if (!user) {
        rememberSave(list, media, path);
        return router.push(loginHref(path));
      }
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
