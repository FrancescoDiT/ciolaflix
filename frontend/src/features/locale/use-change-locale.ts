"use client";

import { onlineManager, useMutation, useQueryClient } from "@tanstack/react-query";
import { useLocale } from "next-intl";
import { startTransition } from "react";
import { toast } from "sonner";
import { useCurrentPath } from "@/features/session/use-current-path";
import { sessionQuery } from "@/features/session/use-session";
import { useRouter } from "@/i18n/navigation";
import { api, csrf } from "@/lib/api/browser";
import { ApiError, unwrap } from "@/lib/api/errors";
import { ensureCsrfToken } from "@/lib/api/session-fetch";
import type { AppLocale } from "@/lib/api/types";
import { queryKeys } from "@/lib/query-keys";
import { useErrorMessage } from "@/lib/use-error-message";
import { rememberChosenLocale } from "./chosen-locale";

/** Changes language while staying on the same page. The next-intl router updates the cookie. */
export function useChangeLocale() {
  const router = useRouter();
  const path = useCurrentPath();
  const current = useLocale();
  const queryClient = useQueryClient();
  const errorMessage = useErrorMessage();
  const { mutate: saveInProfile } = useMutation({
    // One at a time: the last choice is the one that stays.
    scope: { id: "preferred-locale" },
    mutationFn: async (preferredLocale: AppLocale) => {
      if (!(await queryClient.ensureQueryData(sessionQuery))) return;
      const profile = await unwrap(api.PATCH("/me", { body: { preferredLocale }, params: csrf }));
      queryClient.setQueryData(queryKeys.session, profile);
    },
  });

  const open = (next: AppLocale) => {
    // The messages already on the page would stay in the old language. One with "Undo" stays: without it the change is final.
    for (const message of toast.getToasts()) if (!("action" in message && message.action)) toast.dismiss(message.id);
    rememberChosenLocale(next);
    // The page changes language at once; if saving fails, the choice still applies on this device.
    saveInProfile(next);
    startTransition(() => router.replace(path, { locale: next, scroll: false }));
  };

  /** Returns false when the language stays the one it is, at least for now, because there seems to be no connection. */
  const changeLocale = (next: AppLocale): boolean => {
    if (next === current) return true;
    if (!onlineManager.isOnline()) {
      // The page in the new language could not arrive, and the browser would show an error of its own in place of the site. The
      // server has the last word: with a VPN, or with the site on this computer, some browsers are wrong.
      ensureCsrfToken(true).then(
        () => open(next),
        () => toast.error(errorMessage(new ApiError({ code: "NETWORK" }))),
      );
      return false;
    }
    open(next);
    return true;
  };

  return { changeLocale, current };
}
