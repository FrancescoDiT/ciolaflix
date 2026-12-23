"use client";

import { useEffect, useRef, type ReactNode } from "react";

/** The page of a title, with or without the player. */
export function TitlePage({ title, isPlaying, children }: { title: string; isPlaying: boolean; children: ReactNode }) {
  const ref = useRef<HTMLElement>(null);
  const wasPlaying = useRef(isPlaying);

  // Opening or closing the player removes the link that did it. The player takes the focus by itself; without it the keyboard
  // starts again from here, not from the bar of the site.
  useEffect(() => {
    const hasChanged = wasPlaying.current !== isPlaying;
    wasPlaying.current = isPlaying;
    if (hasChanged && document.activeElement === document.body) ref.current?.focus({ preventScroll: true });
  }, [isPlaying]);

  return (
    <article ref={ref} tabIndex={-1} aria-label={title} className="space-y-12 outline-none">
      {children}
    </article>
  );
}
