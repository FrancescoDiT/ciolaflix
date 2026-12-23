"use client";

import { cn } from "cn";
import { ChevronLeftIcon, ChevronRightIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import { Children, isValidElement, useEffect, useId, useLayoutEffect, useRef, useState, type FocusEvent, type ReactNode, type RefObject } from "react";
import { Button } from "@/components/ui/button";
import { Link } from "@/i18n/navigation";
import { prefersReducedMotion } from "@/lib/prefers-reduced-motion";
import { useDragScroll } from "@/lib/use-drag-scroll";
import { rememberPlace, restorePlace } from "./row-places";
import { scrollTargetByCards } from "./scroll-target";

type MediaRowProps = {
  title: string;
  seeAllHref?: string;
  isWide?: boolean;
  /** Next to the title, for example a menu that changes what the row shows. */
  control?: ReactNode;
  /** Card to show first. When it changes the row moves there, otherwise it stays where the user left it. */
  startIndex?: number;
  /** What the row shows now, if `control` can change it: other content starts from its first card. */
  contentKey?: number;
  /** In place of the cards when there are none. */
  empty?: ReactNode;
  children: ReactNode;
};

/** Natively scrolling row: works with touch, trackpad and keyboard. The mouse can also hold and drag it, or use the arrows. */
export function MediaRow({ title, seeAllHref, isWide = false, control, startIndex, contentKey, empty, children }: MediaRowProps) {
  const t = useTranslations("media");
  const headingId = useId();
  const trackRef = useRef<HTMLUListElement>(null);
  const stopGliding = useDragScroll(trackRef);
  const cardCount = Children.count(children);
  const { atStart, atEnd } = useTrackEnds(trackRef, cardCount);
  const isStill = atStart && atEnd;

  // Not a new row for new content: that would take the keyboard focus away from `control`.
  const shownKey = useRef(contentKey);
  useLayoutEffect(() => {
    const isOtherContent = shownKey.current !== contentKey;
    shownKey.current = contentKey;
    const track = trackRef.current;
    const card = track?.children[startIndex ?? (isOtherContent ? 0 : -1)];
    if (!track || !(card instanceof HTMLElement)) return;
    track.scrollLeft = card.offsetLeft - (track.firstElementChild as HTMLElement).offsetLeft;
  }, [startIndex, contentKey]);

  // After the effect above: where the user left this row counts more than where it would start, as long as that is the same too.
  const cards = [contentKey, startIndex, ...Children.toArray(children).map((card) => (isValidElement(card) ? card.key : null))].join();
  useLayoutEffect(() => {
    if (trackRef.current) restorePlace(trackRef.current, title, cards);
  }, [title, cards]);

  /** Where an arrow is taking the row: quick clicks add up instead of starting again from halfway. */
  const target = useRef<number | null>(null);
  const forgetTarget = () => {
    target.current = null;
  };

  const scroll = (direction: 1 | -1) => {
    const track = trackRef.current;
    if (!track) return;
    stopGliding();
    target.current = scrollTargetByCards(track, target.current ?? track.scrollLeft, direction);
    track.scrollTo({ left: target.current, behavior: prefersReducedMotion() ? "auto" : "smooth" });
  };

  /** The browser scrolls only as far as the title, which can be narrower than its card. */
  const showFocusedCard = (event: FocusEvent) => {
    forgetTarget();
    if (event.target.matches(":focus-visible")) {
      event.target.closest("li")?.scrollIntoView({ block: "nearest", inline: "nearest" });
    }
  };

  // aria-disabled and not disabled: at the end of the row the arrow must not lose the keyboard focus.
  const arrow = (direction: 1 | -1, label: string, isAtEdge: boolean, icon: ReactNode) => (
    <Button
      variant="secondary"
      size="icon-sm"
      aria-label={label}
      aria-disabled={isAtEdge}
      onClick={() => {
        if (!isAtEdge) scroll(direction);
      }}
      className="hover:bg-foreground hover:text-background aria-disabled:pointer-events-none aria-disabled:opacity-35"
    >
      {icon}
    </Button>
  );

  return (
    <section aria-labelledby={headingId}>
      {/* Two lines of title fit on a phone without making the row taller than its skeleton. */}
      <div className="page-gutter mb-1 flex min-h-14 items-center gap-4 sm:min-h-11">
        <div
          className={cn(
            "flex min-w-0 flex-1 items-baseline-last justify-between gap-4 sm:justify-start",
            // On the narrowest phones the control goes below the title.
            control !== undefined && "gap-y-1 max-sm:flex-wrap",
          )}
        >
          <h2 id={headingId} className="heading-section min-w-0 wrap-break-word">
            {title}
          </h2>
          {seeAllHref ? (
            <Link
              href={seeAllHref}
              aria-label={t("seeAllOf", { row: title })}
              className="relative shrink-0 rounded-sm font-medium text-muted-foreground underline-offset-4 after:absolute after:-inset-x-2 after:-inset-y-2.5 hover:text-foreground hover:underline"
            >
              {t("seeAll")}
            </Link>
          ) : null}
          {control}
        </div>
        <div className={cn("hidden gap-2 sm:not-touch:flex", isStill && "invisible")}>
          {arrow(-1, t("previous", { row: title }), atStart, <ChevronLeftIcon aria-hidden="true" />)}
          {arrow(1, t("next", { row: title }), atEnd, <ChevronRightIcon aria-hidden="true" />)}
        </div>
      </div>
      {cardCount === 0 ? <div className="page-gutter">{empty}</div> : null}
      <ul
        ref={trackRef}
        hidden={cardCount === 0}
        onFocus={showFocusedCard}
        onScroll={(event) => rememberPlace(event.currentTarget, title, cards)}
        // Also when a card is opened: a menu of the page may have made a new history entry since the row was moved.
        onClickCapture={(event) => rememberPlace(event.currentTarget, title, cards)}
        onScrollEnd={forgetTarget}
        // Safari has scrollend only since version 26.2: any other way of moving the row counts as well.
        onPointerDown={forgetTarget}
        onWheel={forgetTarget}
        className={cn("media-track", isWide && "media-track-wide", !isStill && "cursor-grab")}
      >
        {Children.map(children, (child) => (
          <li>{child}</li>
        ))}
      </ul>
    </section>
  );
}

/** Before the first measurement the row is at its start and has more to show, as most rows do. */
function useTrackEnds(ref: RefObject<HTMLElement | null>, cardCount: number) {
  const [atStart, setAtStart] = useState(true);
  const [atEnd, setAtEnd] = useState(false);

  useEffect(() => {
    const track = ref.current;
    if (!track) return;
    // Scroll positions can be fractions of a pixel short of the end.
    const update = () => {
      setAtStart(track.scrollLeft < 2);
      setAtEnd(track.scrollLeft > track.scrollWidth - track.clientWidth - 2);
    };
    const observer = new ResizeObserver(update);
    observer.observe(track);
    track.addEventListener("scroll", update, { passive: true });
    return () => {
      observer.disconnect();
      track.removeEventListener("scroll", update);
    };
  }, [ref, cardCount]);

  return { atStart, atEnd };
}
