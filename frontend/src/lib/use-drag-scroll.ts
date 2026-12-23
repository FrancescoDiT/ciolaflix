"use client";

import { useCallback, useEffect, useRef, type RefObject } from "react";
import { prefersReducedMotion } from "./prefers-reduced-motion";

/** Movement that turns a press into a drag. */
const THRESHOLD_PX = 5;
/** Time constant of the slowdown after the release, close to native scrolling. */
const GLIDE_MS = 325;
/** Speeds are in pixels per millisecond. */
const STOP_SPEED = 0.02;
/** The speed at release is that of this last stretch. */
const SAMPLE_MS = 100;
/** A mouse held still for longer than this does not throw the row. */
const STILL_MS = 50;
/** Speed that slides the plates out completely. */
const FULL_PLATES_SPEED = 2.5;
const PLATES_MS = 80;

/**
 * Lets the mouse hold and drag a row that already scrolls natively with touch, trackpad and keyboard. The row moves as much as
 * the pointer and slows down by itself on release. Everything goes straight to the element: React draws nothing meanwhile.
 * Returns a function that stops the slowdown, for anyone about to scroll the row in another way.
 */
export function useDragScroll(ref: RefObject<HTMLElement | null>): () => void {
  const glide = useRef(0);
  const stop = useCallback(() => cancelAnimationFrame(glide.current), []);

  useEffect(() => {
    const track = ref.current;
    if (!track) return;
    const lifetime = new AbortController();
    followMouse(track, glide, lifetime.signal);
    showSpeed(track, lifetime.signal);
    return () => {
      lifetime.abort();
      stop();
    };
  }, [ref, stop]);

  return stop;
}

function followMouse(track: HTMLElement, glide: RefObject<number>, signal: AbortSignal) {
  let press: { x: number; scrollLeft: number } | null = null;
  let samples: { x: number; time: number }[] = [];
  let isDragging = false;
  let blocksClick = false;

  const stop = () => cancelAnimationFrame(glide.current);

  const glideAt = (speed: number) => {
    const from = track.scrollLeft;
    const start = performance.now();
    const step = (now: number) => {
      const remaining = Math.exp(-Math.max(0, now - start) / GLIDE_MS);
      const target = from + speed * GLIDE_MS * (1 - remaining);
      track.scrollLeft = target;
      const isInside = target > 0 && target < track.scrollWidth - track.clientWidth;
      if (isInside && Math.abs(speed) * remaining > STOP_SPEED) glide.current = requestAnimationFrame(step);
    };
    glide.current = requestAnimationFrame(step);
  };

  const onPointerDown = (event: PointerEvent) => {
    stop();
    const isRowThatFits = track.scrollWidth <= track.clientWidth;
    if (event.pointerType !== "mouse" || event.button !== 0 || isRowThatFits) return;
    press = { x: event.clientX, scrollLeft: track.scrollLeft };
    // Stops the smooth scroll of an arrow too: it would go on under the mouse that holds the row.
    track.scrollLeft = press.scrollLeft;
    samples = [{ x: event.clientX, time: event.timeStamp }];
  };

  const onPointerMove = (event: PointerEvent) => {
    if (!press) return;
    // The button was released where the page could not see it.
    if ((event.buttons & 1) === 0) return onRelease(event);
    const distance = event.clientX - press.x;
    if (!isDragging) {
      if (Math.abs(distance) < THRESHOLD_PX) return;
      isDragging = true;
      blocksClick = true;
      // Read again: a smooth scroll can take one more frame to stop.
      press.scrollLeft = track.scrollLeft;
      track.setPointerCapture(event.pointerId);
      track.dataset.dragging = "";
    }
    track.scrollLeft = press.scrollLeft - distance;
    samples = samples.filter(({ time }) => event.timeStamp - time <= SAMPLE_MS);
    samples.push({ x: event.clientX, time: event.timeStamp });
  };

  const onRelease = (event: PointerEvent) => {
    press = null;
    if (!isDragging) return;
    isDragging = false;
    delete track.dataset.dragging;
    // The click of this drag comes before the timer. The next ones, from the keyboard too, must work.
    setTimeout(() => {
      blocksClick = false;
    });
    const [first] = samples;
    const last = samples.at(-1);
    if (event.type === "pointercancel" || !first || !last || prefersReducedMotion()) return;
    const isStill = event.timeStamp - last.time > STILL_MS || last.time === first.time;
    if (!isStill) glideAt((first.x - last.x) / (last.time - first.time));
  };

  const onClick = (event: MouseEvent) => {
    if (!blocksClick) return;
    event.preventDefault();
    event.stopPropagation();
  };

  track.addEventListener("pointerdown", onPointerDown, { signal });
  // On the window: a quick mouse can leave the row with its first movement, before the drag has captured it.
  window.addEventListener("pointermove", onPointerMove, { signal });
  window.addEventListener("pointerup", onRelease, { signal });
  window.addEventListener("pointercancel", onRelease, { signal });
  track.addEventListener("click", onClick, { capture: true, signal });
  // Links and images would start their own drag, which takes the pointer away.
  track.addEventListener("dragstart", (event) => event.preventDefault(), { signal });
  track.addEventListener("wheel", stop, { passive: true, signal });
  track.addEventListener("keydown", stop, { signal });
  track.addEventListener("focusin", stop, { signal });
}

/** Writes in --speed how fast the row is scrolling, by any means, from -1 to 1. It works only while the row moves. */
function showSpeed(track: HTMLElement, signal: AbortSignal) {
  let frame = 0;
  let speed = 0;
  let position = track.scrollLeft;
  let time = 0;

  const step = (now: number) => {
    // The first frame can come right after the event that asked for it.
    const elapsed = Math.max(8, now - time);
    const moved = track.scrollLeft - position;
    const wanted = Math.max(-1, Math.min(1, moved / elapsed / FULL_PLATES_SPEED));
    speed += (wanted - speed) * (1 - Math.exp(-elapsed / PLATES_MS));
    position = track.scrollLeft;
    time = now;
    if (moved === 0 && Math.abs(speed) < 0.01) {
      frame = 0;
      speed = 0;
      track.style.removeProperty("--speed");
      delete track.dataset.moving;
      return;
    }
    track.style.setProperty("--speed", speed.toFixed(3));
    frame = requestAnimationFrame(step);
  };

  const onScroll = () => {
    if (frame !== 0 || prefersReducedMotion()) return;
    time = performance.now();
    track.dataset.moving = "";
    frame = requestAnimationFrame(step);
  };

  track.addEventListener("scroll", onScroll, { passive: true, signal });
  signal.addEventListener("abort", () => cancelAnimationFrame(frame));
}
