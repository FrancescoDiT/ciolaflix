// From React Bits (CountUp, TS-TW variant), cut down to what is needed here. Licence in THIRD_PARTY_NOTICES.md.
"use client";

import { cn } from "cn";
import { useEffectEvent, useLayoutEffect, useRef } from "react";
import { prefersReducedMotion } from "@/lib/prefers-reduced-motion";

const DURATION_MS = 900;

/** Number that counts up to its value, and from the old value to a new one. Assistive technologies only find the final one. */
export function CountUp({ value, format = String, className }: { value: number; format?: (value: number) => string; className?: string }) {
  const ref = useRef<HTMLSpanElement>(null);
  const shown = useRef(0);
  const show = useEffectEvent((next: number) => {
    shown.current = next;
    if (ref.current) ref.current.textContent = format(next);
  });

  useLayoutEffect(() => {
    const from = shown.current;
    if (from === value || prefersReducedMotion()) return show(value);

    let start: number | null = null;
    let frame = 0;
    const draw = (now: number) => {
      start ??= now;
      const progress = Math.min(1, (now - start) / DURATION_MS);
      show(Math.round(value + (from - value) * (1 - progress) ** 3));
      if (progress < 1) frame = requestAnimationFrame(draw);
    };
    show(from);
    frame = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(frame);
  }, [value]);

  return (
    <>
      <span ref={ref} aria-hidden="true" className={cn("tabular-nums", className)}>
        {format(value)}
      </span>
      <span className="sr-only">{format(value)}</span>
    </>
  );
}
