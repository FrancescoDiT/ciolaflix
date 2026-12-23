// From React Bits (RubberSegment, TS-TW variant), cut down to what is needed here. Licence in THIRD_PARTY_NOTICES.md.
"use client";

import { cn } from "cn";
import { useLayoutEffect, useRef, type MouseEvent, type PointerEvent, type ReactNode } from "react";
import { prefersReducedMotion } from "@/lib/prefers-reduced-motion";

/** Movement that turns a press into a drag. */
const THRESHOLD_PX = 4;
/** Resistance past the ends. */
const RUBBER = 0.55;
/** How far a throw carries on, in seconds at the speed of the release. */
const THROW = 0.12;
/** The side behind starts later than the one ahead: meanwhile the thumb stretches. */
const LAG_MS = 90;
const AHEAD = { stiffness: 620, damping: 48 };
const BEHIND = { stiffness: 420, damping: 30 };
/** The speed at release is that of this last stretch. */
const SAMPLE_MS = 100;

const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));
const resist = (excess: number, size: number) => (excess * size * RUBBER) / (size + RUBBER * excess);

type Side = { at: number; speed: number; to: number; from: number; spring: typeof AHEAD };
type Slot = { left: number; right: number };

/** Moves the thumb, which is a clip over a copy of the labels. It works on the element: React draws nothing meanwhile. */
function createThumb(thumb: HTMLElement, choices: Element[]) {
  const left: Side = { at: 0, speed: 0, to: 0, from: 0, spring: AHEAD };
  const right: Side = { ...left };
  let slots: Slot[] = [];
  let width = 0;
  let index = -1;
  let frame = 0;
  let last = 0;

  const show = () => {
    thumb.style.clipPath = index < 0 ? "inset(0 100% 0 0)" : `inset(0 ${(width - right.at).toFixed(2)}px 0 ${left.at.toFixed(2)}px round var(--thumb-radius))`;
  };

  const step = (now: number) => {
    // Short steps, or the springs would not hold after a slow frame.
    const steps = Math.max(1, Math.ceil(Math.min(50, now - last) / 8));
    const h = Math.min(50, Math.max(0, now - last)) / 1000 / steps;
    last = now;
    let isMoving = false;
    for (const side of [left, right]) {
      if (now < side.from) {
        isMoving = true;
        continue;
      }
      for (let i = 0; i < steps; i++) {
        side.speed += ((side.to - side.at) * side.spring.stiffness - side.speed * side.spring.damping) * h;
        side.at += side.speed * h;
      }
      if (Math.abs(side.to - side.at) < 0.1 && Math.abs(side.speed) < 4) Object.assign(side, { at: side.to, speed: 0 });
      else isMoving = true;
    }
    show();
    frame = isMoving ? requestAnimationFrame(step) : 0;
  };

  const stop = () => {
    cancelAnimationFrame(frame);
    frame = 0;
  };

  const settle = (isStill: boolean) => {
    const slot = slots[index];
    if (!slot) return show();
    const goesRight = slot.left + slot.right > left.at + right.at;
    const now = performance.now();
    left.to = slot.left;
    right.to = slot.right;
    if (isStill || prefersReducedMotion()) {
      stop();
      Object.assign(left, { at: left.to, speed: 0 });
      Object.assign(right, { at: right.to, speed: 0 });
      return show();
    }
    for (const side of [left, right]) {
      const isAhead = (side === right) === goesRight;
      side.spring = isAhead ? AHEAD : BEHIND;
      side.from = isAhead ? 0 : now + LAG_MS;
    }
    if (frame) return;
    last = now;
    frame = requestAnimationFrame(step);
  };

  return {
    stop,
    measure() {
      const origin = thumb.getBoundingClientRect();
      width = origin.width;
      slots = choices.map((choice) => {
        const box = choice.getBoundingClientRect();
        return { left: box.left - origin.left, right: box.right - origin.left };
      });
      settle(true);
    },
    moveTo(next: number) {
      if (next === index) return;
      const isFirst = index < 0;
      index = next;
      settle(isFirst);
    },
    isUnder(clientX: number) {
      const x = clientX - thumb.getBoundingClientRect().left;
      return index >= 0 && x >= left.at && x <= right.at;
    },
    /** Follows the pointer. At the ends one side stays and the other is squeezed. */
    drag(distance: number) {
      const slot = slots[index];
      if (!slot) return;
      stop();
      const size = slot.right - slot.left;
      const start = slot.left + distance;
      const end = width - size;
      Object.assign(left, { at: start > end ? end + resist(start - end, size) : Math.max(0, start), speed: 0 });
      Object.assign(right, { at: start < 0 ? size - resist(-start, size) : Math.min(width, start + size), speed: 0 });
      show();
    },
    /** Back to the chosen slot. */
    letGo: () => settle(false),
    /** Goes where a release at this speed, in pixels per second, takes it, and returns that slot. */
    land(speed: number) {
      const middle = clamp((left.at + right.at) / 2 + speed * THROW, 0, width);
      const distances = slots.map((slot) => Math.abs((slot.left + slot.right) / 2 - middle));
      index = distances.indexOf(Math.min(...distances));
      settle(false);
      return index;
    },
  };
}

/** Row of the choices and look of each one. The copies under the thumb have the same, so they fall exactly on the originals. */
export const segmentRow = "grid auto-cols-auto grid-flow-col";
export const segmentChoice =
  "flex min-h-11 cursor-pointer items-center justify-center rounded-[10px] px-[clamp(0.35rem,2.2vw,1rem)] text-base font-semibold whitespace-nowrap text-muted-foreground transition-colors hover:text-foreground";

type RubberSegmentProps = {
  /** One element with a control for each label: radio buttons or tabs, with their own names and their own keyboard. */
  children: ReactNode;
  labels: ReactNode[];
  /** Position of the chosen one. */
  index: number;
  onSelect: (index: number) => void;
  className?: string;
};

/** Choices in a row, with a thumb that stretches while it slides to the chosen one, and that can be held and dragged. */
export function RubberSegment({ children, labels, index, onSelect, className }: RubberSegmentProps) {
  const trackRef = useRef<HTMLDivElement>(null);
  const copiesRef = useRef<HTMLDivElement>(null);
  const thumbRef = useRef<ReturnType<typeof createThumb>>(null);
  const press = useRef<{ x: number; isDragging: boolean; samples: { x: number; time: number }[] }>(null);
  const blocksClick = useRef(false);

  useLayoutEffect(() => {
    const choices = [...(trackRef.current?.firstElementChild?.children ?? [])];
    if (!copiesRef.current) return;
    const thumb = createThumb(copiesRef.current, choices);
    thumbRef.current = thumb;
    // Right away too: the thumb must be there from the first drawing.
    thumb.measure();
    const sizes = new ResizeObserver(thumb.measure);
    for (const choice of choices) sizes.observe(choice);
    return () => {
      thumb.stop();
      sizes.disconnect();
    };
  }, [labels.length]);

  useLayoutEffect(() => thumbRef.current?.moveTo(index), [index, labels.length]);

  const release = () => {
    const isDragging = press.current?.isDragging;
    press.current = null;
    delete trackRef.current?.dataset.dragging;
    // The click of this drag comes before the timer.
    if (isDragging) setTimeout(() => (blocksClick.current = false));
    return isDragging;
  };

  const onPointerCancel = () => {
    if (release()) thumbRef.current?.letGo();
  };

  const onPointerDown = (event: PointerEvent) => {
    if (event.button !== 0 || !event.isPrimary || !thumbRef.current?.isUnder(event.clientX)) return;
    press.current = { x: event.clientX, isDragging: false, samples: [] };
  };

  const onPointerMove = (event: PointerEvent<HTMLElement>) => {
    const current = press.current;
    if (!current) return;
    // The button was released where the row could not see it.
    if ((event.buttons & 1) === 0) return onPointerCancel();
    const distance = event.clientX - current.x;
    if (!current.isDragging) {
      if (Math.abs(distance) < THRESHOLD_PX) return;
      current.isDragging = true;
      blocksClick.current = true;
      event.currentTarget.setPointerCapture(event.pointerId);
      event.currentTarget.dataset.dragging = "";
    }
    current.samples = [...current.samples.filter(({ time }) => event.timeStamp - time <= SAMPLE_MS), { x: event.clientX, time: event.timeStamp }];
    thumbRef.current?.drag(distance);
  };

  const onPointerUp = (event: PointerEvent) => {
    const samples = press.current?.samples.filter(({ time }) => event.timeStamp - time <= SAMPLE_MS) ?? [];
    if (!release()) return;
    const [first] = samples;
    const last = samples.at(-1);
    const elapsed = first && last ? last.time - first.time : 0;
    const speed = first && last && elapsed > 0 ? ((last.x - first.x) / elapsed) * 1000 : 0;
    const next = thumbRef.current?.land(speed) ?? index;
    if (next !== index) onSelect(next);
  };

  const onClickCapture = (event: MouseEvent) => {
    if (!blocksClick.current) return;
    event.preventDefault();
    event.stopPropagation();
  };

  return (
    <div
      ref={trackRef}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onPointerCancel={onPointerCancel}
      onClickCapture={onClickCapture}
      className={cn(
        "relative w-fit max-w-full touch-pan-y rounded-lg bg-muted p-1 select-none data-dragging:cursor-grabbing data-dragging:*:pointer-events-none",
        className,
      )}
    >
      {children}
      <div
        ref={copiesRef}
        aria-hidden="true"
        className={cn(segmentRow, "pointer-events-none absolute inset-1 bg-foreground forced-color-adjust-none [--thumb-radius:10px] [clip-path:inset(0_100%_0_0)]")}
      >
        {labels.map((label, position) => (
          <span key={position} className={cn(segmentChoice, "text-background")}>
            {label}
          </span>
        ))}
      </div>
    </div>
  );
}
