"use client";

import { useLocale } from "next-intl";
import { useSearchParams } from "next/navigation";
import { useEffect, type ReactNode } from "react";
import { chosenLocale } from "@/features/locale/chosen-locale";
import { safeNext } from "@/features/session/safe-next";
import { useSession } from "@/features/session/use-session";
import { useRouter } from "@/i18n/navigation";

/**
 * Pagine di accesso. Quando c'è una sessione, appena aperta o già esistente, porta alla pagina richiesta nella lingua
 * del profilo, salvo una scelta fatta a mano in questa visita.
 */
export function GuestOnly({ children }: { children: ReactNode }) {
  const session = useSession();
  const router = useRouter();
  const current = useLocale();
  const next = safeNext(useSearchParams().get("next"));
  const preferred = session.user?.preferredLocale;

  useEffect(() => {
    if (preferred) router.replace(next, { locale: chosenLocale() ? current : preferred });
  }, [preferred, router, next, current]);

  return session.status === "user" ? null : children;
}
