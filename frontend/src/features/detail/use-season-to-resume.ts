"use client";

import { useCallback, useEffect, useRef } from "react";
import { useRouter } from "@/i18n/navigation";

/**
 * Opens the season to resume, or the group of its episodes, in place of what is on show. `href` is null when it is already open.
 * The saved position can arrive late: whoever has pressed a link meanwhile is about to see another page and must not be
 * brought back. The returned function says that the user is choosing by hand.
 */
export function useSeasonToResume(href: string | null): () => void {
  const router = useRouter();
  const hasActed = useRef(false);

  useEffect(() => {
    if (href !== null && !hasActed.current) router.replace(href, { scroll: false });
  }, [href, router]);

  useEffect(() => {
    const onClick = ({ target }: MouseEvent) => {
      if (target instanceof Element && target.closest("a")) hasActed.current = true;
    };
    document.addEventListener("click", onClick, { capture: true });
    return () => document.removeEventListener("click", onClick, { capture: true });
  }, []);

  return useCallback(() => {
    hasActed.current = true;
  }, []);
}
