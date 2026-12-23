"use client";

import { skipToken, useQuery, useQueryClient, type QueryClient } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { api, csrf } from "@/lib/api/browser";
import { unwrap } from "@/lib/api/errors";
import type { MediaKey, ProgressPage } from "@/lib/api/types";
import { queryKeys } from "@/lib/query-keys";
import { useErrorMessage } from "@/lib/use-error-message";

const UNDO_MS = 8_000;

/** A title taken off "Continue watching". Until its request leaves, the user can change their mind. */
type Removal = { id: string; cancel: () => void; send: () => Promise<void> };

const NONE: Removal[] = [];
const idOf = ({ mediaType, tmdbId }: MediaKey) => `${mediaType}-${tmdbId}`;
const removalsIn = (queryClient: QueryClient) => queryClient.getQueryData<Removal[]>(queryKeys.removedProgress) ?? NONE;

function without(removals: Pick<Removal, "id">[], page: ProgressPage): ProgressPage {
  const items = page.items.filter(({ progress }) => !removals.some(({ id }) => id === idOf(progress)));
  return { ...page, items, totalItems: page.totalItems - (page.items.length - items.length) };
}

/** Takes the removed titles out of a page of the list, which may be older than the removal or arrive before its request. */
export function useWithoutRemoved() {
  const { data: removals = NONE } = useQuery<Removal[]>({ queryKey: queryKeys.removedProgress, queryFn: skipToken });
  return (page: ProgressPage) => without(removals, page);
}

/** Watching a title again puts it back in the list. */
export function cancelRemoval(queryClient: QueryClient, key: MediaKey) {
  removalsIn(queryClient).find(({ id }) => id === idOf(key))?.cancel();
}

/** Before signing out: afterwards the server would refuse the requests still waiting. */
export function sendRemovals(queryClient: QueryClient) {
  return Promise.all(removalsIn(queryClient).map(({ send }) => send()));
}

/** The request leaves when the message with "Undo" goes away, or when the page closes. */
export function useRemoveProgress() {
  const t = useTranslations("media");
  const queryClient = useQueryClient();
  const errorMessage = useErrorMessage();

  return (key: MediaKey, title: string) => {
    const id = idOf(key);
    // Never the same one twice: a message on its way out would take the new one with it, and "Undo" too.
    const message = `${id} ${Date.now()}`;
    let isSettled = false;
    const settle = () => {
      isSettled = true;
      window.removeEventListener("pagehide", send);
      toast.dismiss(message);
    };
    const putBack = () =>
      queryClient.setQueryData<Removal[]>(queryKeys.removedProgress, (removals = NONE) =>
        removals.filter((removal) => removal.id !== id),
      );
    const cancel = () => {
      settle();
      putBack();
    };
    const send = async () => {
      if (isSettled) return;
      settle();
      await deleteProgress(key)
        .then(() => {
          // From the lists in memory too: without it the title would come back if they could not be refreshed.
          queryClient.setQueriesData<ProgressPage>({ queryKey: queryKeys.progressLists }, (page) => page && without([{ id }], page));
          return queryClient.invalidateQueries({ queryKey: queryKeys.progressLists });
        })
        .catch((error: unknown) => toast.error(errorMessage(error)))
        .finally(putBack);
    };

    queryClient.setQueryData<Removal[]>(queryKeys.removedProgress, (removals = NONE) => [...removals, { id, cancel, send }]);
    window.addEventListener("pagehide", send);
    toast(t("progressRemoved", { title }), {
      id: message,
      duration: UNDO_MS,
      action: { label: t("undo"), onClick: cancel },
      onAutoClose: send,
      onDismiss: send,
    });
  };
}

/** `keepalive` lets the request complete even if the page is closing. */
function deleteProgress({ mediaType, tmdbId }: MediaKey) {
  return unwrap(
    api.DELETE("/me/progress/{mediaType}/{tmdbId}", { params: { path: { mediaType, tmdbId }, ...csrf }, keepalive: true }),
  );
}
