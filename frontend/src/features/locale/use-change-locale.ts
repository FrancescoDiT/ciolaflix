"use client";

import { useQueryClient } from "@tanstack/react-query";
import { useLocale } from "next-intl";
import { useTransition } from "react";
import { useCurrentPath } from "@/features/session/use-current-path";
import { csrf, useSession } from "@/features/session/use-session";
import { useRouter } from "@/i18n/navigation";
import { api } from "@/lib/api/browser";
import { unwrap } from "@/lib/api/errors";
import type { AppLocale } from "@/lib/api/types";
import { queryKeys } from "@/lib/query-keys";
import { rememberChosenLocale } from "./chosen-locale";

/** Changes language while staying on the same page. The next-intl router updates the cookie. */
export function useChangeLocale() {
  const router = useRouter();
  const path = useCurrentPath();
  const current = useLocale();
  const session = useSession();
  const queryClient = useQueryClient();
  const [isPending, startTransition] = useTransition();

  const changeLocale = (next: AppLocale) => {
    if (next === current) return;
    rememberChosenLocale(next);
    if (session.status === "user" && session.user.preferredLocale !== next) {
      // The page changes language at once; if saving fails, the choice still applies on this device.
      unwrap(api.PATCH("/me", { body: { preferredLocale: next }, params: csrf }))
        .then((profile) => queryClient.setQueryData(queryKeys.session, profile))
        .catch(() => undefined);
    }
    startTransition(() => router.replace(path, { locale: next, scroll: false }));
  };

  return { changeLocale, isPending, current };
}
