"use client";

import { useSyncExternalStore } from "react";

const never = () => () => {};

/**
 * false durante l'attivazione dell'HTML arrivato dal server. Le parti di pagina dentro Suspense si attivano in momenti
 * diversi: una può trovare già pronti dati che il server non aveva, e disegnerebbe qualcosa di diverso dal suo HTML.
 */
export function useIsHydrated(): boolean {
  return useSyncExternalStore(never, () => true, () => false);
}
