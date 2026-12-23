"use client";

import { useSearchParams } from "next/navigation";
import { useEffect, useMemo, useSyncExternalStore } from "react";
import type { MediaKey } from "@/lib/api/types";
import type { SavedList } from "@/lib/query-keys";
import { safeNext } from "./safe-next";

const KEY = "ciolaflix.pending-save";

type SavedTitle = MediaKey & { title: string };
/** What a guest wanted to save when they were sent to the login page, and the page they came from. */
type PendingSave = { list: SavedList; media: SavedTitle; next: string };

export function rememberSave(list: SavedList, { mediaType, tmdbId, title }: SavedTitle, path: string) {
  const pending: PendingSave = { list, media: { mediaType, tmdbId, title }, next: safeNext(path) };
  try {
    window.sessionStorage.setItem(KEY, JSON.stringify(pending));
  } catch {
    // Storage disabled: after the login the heart has to be pressed again.
  }
}

export function forgetSave() {
  try {
    window.sessionStorage.removeItem(KEY);
  } catch {
    // Nothing was stored either.
  }
}

/** As text, because React compares the values it reads by identity. */
function readSave(next: string): string | null {
  try {
    const text = window.sessionStorage.getItem(KEY);
    if (!text) return null;
    return (JSON.parse(text) as PendingSave).next === next ? text : null;
  } catch {
    return null;
  }
}

const never = () => () => {};

/** For the login and sign-up pages. It belongs to the page the guest came from: a login that leads elsewhere has another reason. */
export function usePendingSave(): PendingSave | null {
  const next = safeNext(useSearchParams().get("next"));
  const text = useSyncExternalStore(never, () => readSave(next), () => null);
  return useMemo(() => (text ? (JSON.parse(text) as PendingSave) : null), [text]);
}

/**
 * Whoever is anywhere else on the site has logged in or has changed their mind. The visit to another page decides and not the end of
 * the one to the login page, which an address typed by hand or a closed tab would leave out.
 */
export function useForgetSaveElsewhere(isAuthPage: boolean) {
  useEffect(() => {
    if (!isAuthPage) forgetSave();
  }, [isAuthPage]);
}
