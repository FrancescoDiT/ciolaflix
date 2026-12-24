"use client";

import { usePathname } from "@/i18n/navigation";

/** The login page shows only its form: no footer, navigation, search or login link. */
export function useIsAuthPage(): boolean {
  return usePathname() === "/login";
}
