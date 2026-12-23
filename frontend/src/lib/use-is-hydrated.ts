"use client";

import { useSyncExternalStore } from "react";

const never = () => () => {};

/**
 * false while the HTML from the server is being hydrated. Page parts inside Suspense hydrate at different times: one may
 * find data already there that the server did not have, and would draw something different from its HTML.
 */
export function useIsHydrated(): boolean {
  return useSyncExternalStore(never, () => true, () => false);
}
