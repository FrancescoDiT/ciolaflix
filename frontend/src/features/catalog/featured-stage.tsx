"use client";

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cn } from "cn";
import { useTranslations } from "next-intl";
import { Fragment, useLayoutEffect, useRef, useState, type KeyboardEvent, type PointerEvent, type ReactNode } from "react";
import { LibraryButton } from "@/components/media/library-buttons";
import { RatingBadge } from "@/components/media/rating-badge";
import { HERO_HEIGHT } from "@/components/media/skeletons";
import { TmdbImage } from "@/components/media/tmdb-image";
import { FittedTitle } from "@/components/titles/fitted-title";
import { SCENE_IMAGE_SIZES, TitleScene } from "@/components/titles/title-scene";
import { Button } from "@/components/ui/button";
import { WatchCta } from "@/features/detail/watch-cta";
import { Link } from "@/i18n/navigation";
import { mediaHref } from "@/lib/media-href";
import { prefersReducedMotion } from "@/lib/prefers-reduced-motion";
import { useIsHydrated } from "@/lib/use-is-hydrated";
import type { Featured } from "./featured";

const DRAG_THRESHOLD_PX = 8;
/** Letting go past this share of the stage, or faster than this speed in pixels per millisecond, changes title. */
const CHANGE_SHARE = 0.22;
const CHANGE_SPEED = 0.5;
/** The speed at release is that of this last stretch. */
const SAMPLE_MS = 100;
const EDGE_PX = { cyan: 34, paper: 14, gap: 10 };

/** 1 uncovers the new scene from the right, -1 from the left. */
type Direction = 1 | -1;
type Drag = {
  id: number;
  x: number;
  samples: { x: number; time: number }[];
  /** What the drag is uncovering, once it has moved enough to be one. */
  wipe: { to: number; direction: Direction; share: number } | null;
};

/** Titles in evidence, one at a time. The wipe between two of them follows the finger, and nothing moves by itself. */
export function FeaturedStage({ items }: { items: Featured[] }) {
  const t = useTranslations("home");
  const isHydrated = useIsHydrated();
  const [current, setCurrent] = useState(0);
  const [seen, setSeen] = useState([0]);
  const [isInUse, setIsInUse] = useState(false);
  const stageRef = useRef<HTMLDivElement>(null);
  const sceneRefs = useRef<(HTMLDivElement | null)[]>([]);
  const cyanRef = useRef<HTMLSpanElement>(null);
  const paperRef = useRef<HTMLSpanElement>(null);
  const pickerRef = useRef<HTMLDivElement>(null);
  const drag = useRef<Drag | null>(null);
  const frame = useRef(0);

  useLayoutEffect(() => () => cancelAnimationFrame(frame.current), []);

  /** Leaves only the current scene in view, even halfway through a wipe. */
  const settle = () => {
    cancelAnimationFrame(frame.current);
    for (const element of [...sceneRefs.current, cyanRef.current, paperRef.current, pickerRef.current]) {
      element?.removeAttribute("style");
    }
  };

  /** share: how much of the stage the new scene already covers, from 0 to 1. Direct styles, because it runs at every frame. */
  const wipe = (to: number, direction: Direction, share: number) => {
    const width = stageRef.current?.clientWidth ?? 0;
    const edge = direction > 0 ? width * (1 - share) : width * share;
    sceneRefs.current.forEach((scene, index) => {
      if (!scene) return;
      const isNew = index === to;
      scene.style.visibility = isNew || index === current ? "visible" : "";
      scene.style.zIndex = isNew ? "2" : "";
      scene.style.clipPath = !isNew ? "" : direction > 0 ? `inset(0 0 0 ${edge}px)` : `inset(0 ${width - edge}px 0 0)`;
    });
    const { cyan, paper, gap } = EDGE_PX;
    const place = (element: HTMLElement | null, x: number) => {
      if (!element) return;
      element.style.visibility = share > 0 && share < 1 ? "visible" : "";
      element.style.transform = `translateX(${x}px)`;
    };
    place(cyanRef.current, direction > 0 ? edge - cyan : edge);
    place(paperRef.current, direction > 0 ? edge - cyan - gap - paper : edge + cyan + gap);
  };

  /** Moves the wipe by itself from one share to the end, or back to the start. */
  const run = (to: number, direction: Direction, from: number, end: 0 | 1) => {
    if (prefersReducedMotion()) return settle();
    let start: number | null = null;
    const duration = 120 + 520 * Math.abs(end - from);
    const step = (now: number) => {
      start ??= now;
      const progress = Math.min(1, (now - start) / duration);
      if (progress === 1) return settle();
      wipe(to, direction, from + (end - from) * (1 - (1 - progress) ** 3));
      frame.current = requestAnimationFrame(step);
    };
    wipe(to, direction, from);
    frame.current = requestAnimationFrame(step);
  };

  /** The new title is the current one from the start of the wipe: a click, a key or another drag can already act on it. */
  const show = (to: number, direction: Direction, from: number) => {
    const picker = pickerRef.current;
    // The marks keep the colour that suits the scene still below them.
    if (picker) picker.style.color = getComputedStyle(picker).color;
    run(to, direction, from, 1);
    // The old scene is about to become inert, which would drop the keyboard focus.
    if (sceneRefs.current[current]?.contains(document.activeElement)) pickButton(to)?.focus({ preventScroll: true });
    setCurrent(to);
    setSeen((before) => (before.includes(to) ? before : [...before, to]));
  };

  const pickButton = (index: number) => pickerRef.current?.querySelectorAll("button")[index];

  const pick = (to: number) => {
    if (to === current) return;
    drag.current = null;
    settle();
    show(to, to > current ? 1 : -1, 0);
  };

  /** The images wait for the first one, the largest thing to load on the page. Then come the two a drag can reach, and the rest on use. */
  const isImageDue = (index: number) => index === 0 || (isHydrated && (isInUse || index === 1 || index === items.length - 1));

  const onPointerDown = (event: PointerEvent) => {
    if (event.button !== 0 || !event.isPrimary || items.length < 2) return;
    settle();
    drag.current = { id: event.pointerId, x: event.clientX, samples: [{ x: event.clientX, time: event.timeStamp }], wipe: null };
  };

  const onPointerMove = (event: PointerEvent) => {
    const stage = stageRef.current;
    const held = drag.current;
    if (!stage || held?.id !== event.pointerId) return;
    // The button was released where the page could not see it.
    if ((event.buttons & 1) === 0) return onPointerEnd(event);
    const distance = event.clientX - held.x;
    if (!held.wipe) {
      if (Math.abs(distance) < DRAG_THRESHOLD_PX) return;
      stage.setPointerCapture(held.id);
    }
    const direction = distance < 0 ? 1 : -1;
    const to = (current + direction + items.length) % items.length;
    held.wipe = { to, direction, share: Math.min(1, Math.abs(distance) / stage.clientWidth) };
    held.samples = held.samples.filter(({ time }) => event.timeStamp - time <= SAMPLE_MS);
    held.samples.push({ x: event.clientX, time: event.timeStamp });
    wipe(to, direction, held.wipe.share);
  };

  const onPointerEnd = (event: PointerEvent) => {
    const held = drag.current;
    if (held?.id !== event.pointerId) return;
    drag.current = null;
    if (!held.wipe) return;
    // The click that follows a drag must not open the link under the finger.
    const stopClick = (click: MouseEvent) => {
      click.preventDefault();
      click.stopPropagation();
    };
    window.addEventListener("click", stopClick, { capture: true, once: true });
    setTimeout(() => window.removeEventListener("click", stopClick, true), 60);

    const { to, direction, share } = held.wipe;
    const [first] = held.samples.filter(({ time }) => event.timeStamp - time <= SAMPLE_MS);
    /** Positive while it uncovers the new scene, negative on the way back. */
    const speed = first ? ((first.x - event.clientX) * direction) / Math.max(1, event.timeStamp - first.time) : 0;
    const isChange = speed > CHANGE_SPEED || (share > CHANGE_SHARE && speed > -CHANGE_SPEED);
    if (event.type === "pointerup" && isChange) show(to, direction, share);
    else run(to, direction, share, 0);
  };

  const onPickerKeyDown = (event: KeyboardEvent) => {
    const step = event.key === "ArrowRight" ? 1 : event.key === "ArrowLeft" ? -1 : 0;
    if (step === 0) return;
    event.preventDefault();
    const to = Math.min(items.length - 1, Math.max(0, current + step));
    pickButton(to)?.focus();
    pick(to);
  };

  return (
    <div
      ref={stageRef}
      onPointerEnter={() => setIsInUse(true)}
      onFocus={() => setIsInUse(true)}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerEnd}
      onPointerCancel={onPointerEnd}
      onDragStart={(event) => event.preventDefault()}
      className={cn(
        "relative grid overflow-hidden select-none",
        HERO_HEIGHT,
        items.length > 1 && "cursor-grab touch-pan-y touch-pinch-zoom active:cursor-grabbing",
      )}
    >
      {items.map((item, index) => (
        <Scene
          key={`${item.media.mediaType}-${item.media.tmdbId}`}
          ref={(element) => {
            sceneRefs.current[index] = element;
          }}
          item={item}
          isFirst={index === 0}
          isCurrent={index === current}
          isSeen={seen.includes(index)}
          isImageDue={isImageDue(index)}
        />
      ))}
      <span ref={cyanRef} aria-hidden="true" className="pointer-events-none invisible absolute inset-y-0 left-0 z-10 w-[34px] bg-play" />
      <span ref={paperRef} aria-hidden="true" className="pointer-events-none invisible absolute inset-y-0 left-0 z-10 w-[14px] bg-paper" />
      {items.length > 1 ? (
        <div
          ref={pickerRef}
          role="group"
          aria-label={t("featuredPicker")}
          onKeyDown={onPickerKeyDown}
          onPointerDown={(event) => event.stopPropagation()}
          className={cn(
            "page-gutter absolute bottom-5 left-0 z-10 flex gap-2.5",
            // On a phone held sideways the text can be longer than the screen: the marks are under the image, on the first screen.
            "sideways:top-[calc(100svh-var(--bottom-bar)-2.875rem)] sideways:right-0 sideways:bottom-auto sideways:left-auto sideways:gap-0 sideways:pr-[calc(var(--spacing-gutter)-4px)]",
            items[current]?.media.mediaType === "movie" ? "text-paper" : "text-ink",
          )}
        >
          {items.map(({ media }, index) => (
            <button
              key={`${media.mediaType}-${media.tmdbId}`}
              type="button"
              aria-label={media.title}
              aria-current={index === current ? "true" : undefined}
              onClick={() => pick(index)}
              className="group grid h-11 w-11 place-items-center rounded-sm focus-visible:outline-current"
            >
              <span className="h-2.5 w-full rounded-[3px] border-2 border-current group-aria-[current]:bg-current sideways:w-9" />
            </button>
          ))}
        </div>
      ) : null}
    </div>
  );
}

type SceneProps = {
  ref: (element: HTMLDivElement | null) => void;
  item: Featured;
  isFirst: boolean;
  isCurrent: boolean;
  isSeen: boolean;
  isImageDue: boolean;
};

function Scene({ ref, item: { media, length, watch }, isFirst, isCurrent, isSeen, isImageDue }: SceneProps) {
  const t = useTranslations("home");
  const tMedia = useTranslations("media");
  const Requests = isSeen ? Fragment : NoRequests;
  return (
    <TitleScene
      ref={ref}
      role="group"
      aria-label={media.title}
      inert={!isCurrent}
      mediaType={media.mediaType}
      className={cn(
        "[grid-area:1/1] min-w-0 pb-[78px] lg:pb-[84px]",
        // The marks take the end of the column of the image.
        "sideways:pb-5 sideways:[--in-view:calc(100svh-var(--scene-top)-var(--bottom-bar)-2.5rem)]",
        isCurrent ? "z-1" : "invisible",
      )}
      image={
        isImageDue ? (
          <TmdbImage
            path={media.backdropPath}
            kind="backdrop"
            sizes={SCENE_IMAGE_SIZES}
            preload={isFirst}
            // On wide, short boxes the crop keeps the faces, which are seldom in the lower half.
            className="object-[50%_30%]"
          />
        ) : null
      }
    >
      <FittedTitle as="h2" title={media.title} className="max-lg:max-w-[34rem]" />
      <p className="flex flex-wrap items-center gap-x-4 gap-y-1 font-semibold">
        {[tMedia(media.mediaType), media.year, length].filter(Boolean).map((fact) => (
          <span key={fact}>{fact}</span>
        ))}
        <RatingBadge value={media.voteAverage} className="text-base" />
      </p>
      {media.overview ? (
        // On a phone there is room for either this or one more row of buttons: the scene has to fit in the screen.
        <p className={cn("line-clamp-2 max-w-[46ch] text-lg leading-normal lg:line-clamp-3 short:hidden", watch && "max-sm:hidden")}>{media.overview}</p>
      ) : null}
      <div className="mt-1 flex w-full flex-wrap items-center gap-3">
        {watch ? (
          <Requests>
            <WatchCta media={media} {...watch} />
          </Requests>
        ) : null}
        {/* Together on the next line where there is no room for all of them. */}
        <div className="flex gap-3 max-sm:w-full">
          <Button asChild variant={watch ? "outline" : "default"} className="max-sm:grow">
            <Link href={mediaHref(media)}>{t("details")}</Link>
          </Button>
          <LibraryButton list="favorites" media={media} tone="surface" />
          <LibraryButton list="watchlist" media={media} tone="surface" />
        </div>
      </div>
    </TitleScene>
  );
}

/** Keeps what is inside as a guest sees it: the saved position is asked for only when its scene comes on show. */
function NoRequests({ children }: { children: ReactNode }) {
  const [client] = useState(() => new QueryClient({ defaultOptions: { queries: { enabled: false } } }));
  return <QueryClientProvider client={client}>{children}</QueryClientProvider>;
}
