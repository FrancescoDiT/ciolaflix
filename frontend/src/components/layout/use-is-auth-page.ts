"use client";

import { usePathname } from "@/i18n/navigation";

/** Login and sign-up show only their form: no footer, bottom bar or login link. */
export function useIsAuthPage(): boolean {
  const pathname = usePathname();
  return pathname === "/login" || pathname === "/signup";
}
