"use client";

import { cn } from "cn";
import { useSyncExternalStore } from "react";

function onScroll(listener: () => void) {
  window.addEventListener("scroll", listener, { passive: true });
  return () => window.removeEventListener("scroll", listener);
}

/**
 * Solid field behind the blocks of the top bar while the page is scrolled: what passes there ends at its straight edge. Without
 * it, at the top of the page, clicks between the blocks reach what is below.
 */
export function BarStrip() {
  const isScrolled = useSyncExternalStore(
    onScroll,
    () => window.scrollY > 0,
    () => false,
  );
  return (
    <div
      aria-hidden="true"
      className={cn(
        "absolute inset-0 -z-10 border-b-2 border-card bg-background transition-[translate,visibility] duration-200 ease-snap short:hidden",
        isScrolled ? "pointer-events-auto" : "invisible -translate-y-full",
      )}
    />
  );
}
