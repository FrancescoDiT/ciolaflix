"use client";

import { useLocale } from "next-intl";
import { useSearchParams } from "next/navigation";
import { useEffect, useRef, useTransition, type ReactNode } from "react";
import { chosenLocale } from "@/features/locale/chosen-locale";
import { safeNext } from "@/features/session/safe-next";
import { useSessionCheck } from "@/features/session/use-session";
import { getPathname, useRouter } from "@/i18n/navigation";
import { reloadPage } from "@/lib/hard-navigate";

/**
 * The login page. When there is a session, just opened, renewed or already there, it leads to the requested page in the profile's
 * language, unless one was chosen by hand during this visit.
 */
export function GuestOnly({ children }: { children: ReactNode }) {
  const { isChecking, user } = useSessionCheck();
  const router = useRouter();
  const current = useLocale();
  const next = safeNext(useSearchParams().get("next"));
  const preferred = user?.preferredLocale;
  const [isLeaving, startLeaving] = useTransition();
  const hasTried = useRef(false);

  useEffect(() => {
    if (!preferred || isLeaving) return;
    const locale = chosenLocale() ? current : preferred;
    if (hasTried.current) {
      // Still here: a link to that page, seen without a session, led to this one, and the router remembers it for minutes.
      // The page takes the place of this one in the history, or going back from there would lead here, and there again.
      window.history.replaceState(window.history.state, "", getPathname({ href: next, locale }));
      reloadPage();
    } else {
      hasTried.current = true;
      startLeaving(() => router.replace(next, { locale }));
    }
  }, [preferred, isLeaving, router, next, current]);

  if (user) return null;
  // Already in its place, for the dots that go around it.
  return <div className={isChecking ? "invisible" : undefined}>{children}</div>;
}
