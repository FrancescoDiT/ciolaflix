"use client";

// From React Bits (SpotlightCard, TS-TW variant), cut down to what is needed here. Licence in THIRD_PARTY_NOTICES.md.

import { cn } from "cn";
import { useEffect, useRef, type ReactNode } from "react";

const PROXIMITY = 80;
const SMOOTHING_SECONDS = 0.08;
const EDGE_MASK =
  "p-px [mask:linear-gradient(#000_0_0)_content-box_exclude,linear-gradient(#000_0_0)]";

/** Panel with a light that follows the pointer or the focused element. The light carries no information. */
export default function SpotlightCard({ children, className }: { children: ReactNode; className?: string }) {
  const rootRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const root = rootRef.current;
    if (!root) return undefined;

    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const state = { x: 0, y: 0, presence: 0 };
    let pointer: { x: number; y: number } | null = null;
    let focus: Element | null = null;
    let raf = 0;
    let last = 0;

    const target = (rect: DOMRect) => {
      if (focus) {
        const box = focus.getBoundingClientRect();
        return { x: box.left + box.width / 2 - rect.left, y: box.top + box.height / 2 - rect.top, presence: 1 };
      }
      if (!pointer) return { x: state.x, y: state.y, presence: 0 };
      const x = pointer.x - rect.left;
      const y = pointer.y - rect.top;
      const gap = Math.hypot(Math.max(0, -x, x - rect.width), Math.max(0, -y, y - rect.height));
      return { x, y, presence: Math.max(0, 1 - gap / PROXIMITY) ** 2 };
    };

    const tick = (now: number) => {
      raf = 0;
      const elapsed = Math.min(0.05, (now - last) / 1000);
      last = now;
      const goal = target(root.getBoundingClientRect());
      const ease = reduce ? 1 : 1 - Math.exp(-elapsed / SMOOTHING_SECONDS);
      if (state.presence < 0.02) Object.assign(state, { x: goal.x, y: goal.y });
      state.x += (goal.x - state.x) * ease;
      state.y += (goal.y - state.y) * ease;
      state.presence += (goal.presence - state.presence) * ease;
      const settled =
        Math.abs(goal.x - state.x) + Math.abs(goal.y - state.y) < 0.5 && Math.abs(goal.presence - state.presence) < 0.005;
      if (settled) Object.assign(state, goal);
      root.style.setProperty("--spot-x", `${state.x.toFixed(1)}px`);
      root.style.setProperty("--spot-y", `${state.y.toFixed(1)}px`);
      root.style.setProperty("--spot", state.presence.toFixed(3));
      if (!settled) raf = requestAnimationFrame(tick);
    };

    const wake = () => {
      if (raf) return;
      last = performance.now();
      raf = requestAnimationFrame(tick);
    };
    const onMove = (event: PointerEvent) => {
      if (event.pointerType !== "mouse") return;
      pointer = { x: event.clientX, y: event.clientY };
      wake();
    };
    const onOut = (event: PointerEvent) => {
      if (event.relatedTarget) return;
      pointer = null;
      wake();
    };
    const onFocusIn = (event: FocusEvent) => {
      focus = event.target instanceof Element && event.target.matches(":focus-visible") ? event.target : null;
      wake();
    };
    const onFocusOut = () => {
      focus = null;
      wake();
    };

    window.addEventListener("pointermove", onMove, { passive: true });
    document.addEventListener("pointerout", onOut);
    root.addEventListener("focusin", onFocusIn);
    root.addEventListener("focusout", onFocusOut);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("pointermove", onMove);
      document.removeEventListener("pointerout", onOut);
      root.removeEventListener("focusin", onFocusIn);
      root.removeEventListener("focusout", onFocusOut);
    };
  }, []);

  return (
    <div ref={rootRef} className={cn("relative isolate overflow-hidden rounded-2xl border bg-card p-6", className)}>
      <span
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 -z-10 opacity-[calc(var(--spot,0)*0.16)]"
        style={{ background: "radial-gradient(circle 260px at var(--spot-x) var(--spot-y), var(--color-purple-400), transparent)" }}
      />
      {children}
      <span
        aria-hidden="true"
        className={cn("pointer-events-none absolute inset-0 rounded-[inherit] opacity-[var(--spot,0)]", EDGE_MASK)}
        style={{
          background:
            "radial-gradient(circle 180px at var(--spot-x) var(--spot-y), var(--color-cyan-400), var(--color-purple-400) 45%, transparent)",
        }}
      />
    </div>
  );
}
