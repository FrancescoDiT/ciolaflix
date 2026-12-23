// From React Bits (PixelTransition, TS-TW variant), cut down to what is needed here. Licence in THIRD_PARTY_NOTICES.md.
"use client";

import { useRef, type ReactNode } from "react";
import { prefersReducedMotion } from "@/lib/prefers-reduced-motion";

const COLUMNS = 14;
/** Half of the time to cover the box, half to uncover the image. */
const DURATION_MS = 700;

/** Shows an image the first time it loads: squares fill the box one by one, then leave the image behind. */
export function PixelTransition({ children }: { children: ReactNode }) {
  const contentRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const hasStarted = useRef(false);

  const start = () => {
    const [content, canvas] = [contentRef.current, canvasRef.current];
    const context = canvas?.getContext("2d");
    if (hasStarted.current || !content || !canvas || !context || prefersReducedMotion()) return;
    hasStarted.current = true;

    const density = Math.min(window.devicePixelRatio, 2);
    canvas.width = Math.round(canvas.clientWidth * density);
    canvas.height = Math.round(canvas.clientHeight * density);
    context.fillStyle = getComputedStyle(canvas).color;
    const size = canvas.width / COLUMNS;
    const turns = Array.from({ length: COLUMNS * Math.ceil(canvas.height / size) }, () => Math.random());

    let startedAt: number | null = null;
    const draw = (now: number) => {
      startedAt ??= now;
      const progress = Math.min(1, (now - startedAt) / DURATION_MS);
      const isCovering = progress < 0.5;
      const turn = isCovering ? progress * 2 : progress * 2 - 1;
      content.style.visibility = isCovering ? "hidden" : "";
      context.clearRect(0, 0, canvas.width, canvas.height);
      turns.forEach((own, index) => {
        if (turn >= own !== isCovering) return;
        const [x, y] = [(index % COLUMNS) * size, Math.floor(index / COLUMNS) * size];
        // Whole pixels: between two squares no line of the image shows.
        context.fillRect(Math.round(x), Math.round(y), Math.ceil(size), Math.ceil(size));
      });
      if (progress < 1 && canvas.isConnected) requestAnimationFrame(draw);
    };
    content.style.visibility = "hidden";
    requestAnimationFrame(draw);
  };

  return (
    <div onLoad={start} className="absolute inset-0">
      <div ref={contentRef}>{children}</div>
      <canvas ref={canvasRef} aria-hidden="true" className="pointer-events-none absolute inset-0 size-full text-play" />
    </div>
  );
}
