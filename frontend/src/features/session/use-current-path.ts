"use client";

import { useSearchParams } from "next/navigation";
import { usePathname } from "@/i18n/navigation";

/** Current path with its parameters, without the language. */
export function useCurrentPath(): string {
  const pathname = usePathname();
  const search = useSearchParams().toString();
  return search ? `${pathname}?${search}` : pathname;
}
