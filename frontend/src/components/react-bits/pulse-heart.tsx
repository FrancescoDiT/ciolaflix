// From React Bits (PulseHeart, TS-TW variant), cut down to what is needed here. Licence in THIRD_PARTY_NOTICES.md.
"use client";

import { cn } from "cn";
import { HeartIcon } from "lucide-react";
import { useLayoutEffect, useRef, type ComponentProps } from "react";
import { prefersReducedMotion } from "@/lib/prefers-reduced-motion";

const DURATION_MS = 560;
/** Share of the time spent shrinking. The heart fills or empties when it is smallest. */
const SHRINK = 0.4;
const SMALLEST = 0.3;
const OVERSHOOT = 1.7;

function sizeAt(progress: number): number {
  if (progress < SHRINK) return SMALLEST + (1 - SMALLEST) * (1 - progress / SHRINK) ** 3;
  const rest = (progress - SHRINK) / (1 - SHRINK) - 1;
  return SMALLEST + (1 - SMALLEST) * (1 + (OVERSHOOT + 1) * rest ** 3 + OVERSHOOT * rest ** 2);
}

/** Button with a heart that beats when a press changes `liked`. It stays still when the value arrives from elsewhere. */
export function PulseHeart({ liked, onClick, ...props }: Omit<ComponentProps<"button">, "children"> & { liked: boolean }) {
  const heartRef = useRef<SVGSVGElement>(null);
  const wasPressed = useRef(false);

  useLayoutEffect(() => {
    const heart = heartRef.current;
    if (!heart || !wasPressed.current) return;
    wasPressed.current = false;

    let start: number | null = null;
    let frame = 0;
    const draw = (now: number) => {
      start ??= now;
      const progress = Math.min(1, (now - start) / DURATION_MS);
      if (progress >= SHRINK) heart.style.fill = "";
      heart.style.scale = progress < 1 ? sizeAt(progress).toFixed(3) : "";
      if (progress < 1) frame = requestAnimationFrame(draw);
    };
    // The value has already changed: the heart keeps its old look while it shrinks.
    heart.style.fill = liked ? "none" : "currentColor";
    frame = requestAnimationFrame(draw);
    return () => {
      cancelAnimationFrame(frame);
      heart.style.fill = "";
      heart.style.scale = "";
    };
  }, [liked]);

  return (
    <button
      type="button"
      onClick={(event) => {
        // From the keyboard, detail is 0.
        wasPressed.current = event.detail > 0 && !prefersReducedMotion();
        onClick?.(event);
      }}
      {...props}
    >
      <HeartIcon ref={heartRef} aria-hidden="true" className={cn("size-5", liked && "fill-current")} />
    </button>
  );
}
