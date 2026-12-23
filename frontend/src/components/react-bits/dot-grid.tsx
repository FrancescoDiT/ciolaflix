"use client";

import { useEffect, useRef } from "react";
import type { Figure } from "./dot-grid-engine";

/** Safari has no requestIdleCallback. */
function whenIdle(run: () => void): () => void {
  if (!("requestIdleCallback" in window)) {
    const timer = setTimeout(run, 200);
    return () => clearTimeout(timer);
  }
  const request = window.requestIdleCallback(run, { timeout: 1500 });
  return () => window.cancelIdleCallback(request);
}

/**
 * Grid of dots behind the content of its parent, which has to be `relative isolate`. It arrives once the page is there and idle;
 * until then, and where WebGL is missing, the parent keeps its flat colour.
 *
 * In the parent, data-dots="clear" marks what has no dots behind it and data-dots="figure" the place of the figure.
 */
export function DotGrid({ figure }: { figure?: Figure }) {
  const hostRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const host = hostRef.current;
    const field = host?.parentElement;
    if (!host || !field || !("WebGL2RenderingContext" in window)) return;
    // Made here and not by React: a canvas whose graphics have been released cannot be used again.
    const canvas = document.createElement("canvas");
    canvas.className = "size-full";
    host.append(canvas);

    let isGone = false;
    let stop: (() => void) | undefined;
    const cancel = whenIdle(async () => {
      const { startDotGrid } = await import("./dot-grid-engine");
      if (!isGone) stop = startDotGrid(field, canvas, figure);
    });

    return () => {
      isGone = true;
      cancel();
      stop?.();
      canvas.remove();
    };
  }, [figure]);

  return <div ref={hostRef} aria-hidden="true" className="pointer-events-none absolute inset-0 -z-10 overflow-hidden" />;
}
