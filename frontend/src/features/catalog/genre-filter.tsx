"use client";

import { cn } from "cn";
import { useTranslations } from "next-intl";
import { useLayoutEffect, useRef, type FocusEvent, type RefObject } from "react";
import { Link } from "@/i18n/navigation";
import type { Genre } from "@/lib/api/types";
import { prefersReducedMotion } from "@/lib/prefers-reduced-motion";
import { useDragScroll } from "@/lib/use-drag-scroll";

/** The browser leaves a link that is only partly in view where it is. */
function showFocusedGenre({ target }: FocusEvent<Element>) {
  if (target.matches(":focus-visible")) target.scrollIntoView({ block: "nearest", inline: "nearest" });
}

/**
 * The row opens on the selected genre, also in the browsers that do not know scroll-initial-target. The page stays the same from
 * one genre to another: then the row slides until the new one is in the middle.
 */
function useSelectedInView(ref: RefObject<HTMLElement | null>, selected: number | undefined) {
  const shown = useRef(selected);
  useLayoutEffect(() => {
    const isOther = shown.current !== selected;
    shown.current = selected;
    const track = ref.current;
    const item = track?.querySelector("[aria-current]")?.parentElement;
    if (!track || !item) return;
    const left = item.offsetLeft - (track.clientWidth - item.offsetWidth) / 2;
    if (isOther) track.scrollTo({ left, behavior: prefersReducedMotion() ? "auto" : "smooth" });
    else if (item.offsetLeft + item.offsetWidth > track.scrollLeft + track.clientWidth) track.scrollLeft = left;
  }, [ref, selected]);
}

/**
 * Links to the genres, on the field of the header. On phones and tablets they stay on one line, so the titles are not pushed
 * below the screen: it scrolls, and the mouse can hold and drag it too.
 */
export function GenreFilter({ genres, basePath, selected }: { genres: Genre[]; basePath: string; selected?: number }) {
  const t = useTranslations("catalog");
  const trackRef = useRef<HTMLUListElement>(null);
  useDragScroll(trackRef);
  useSelectedInView(trackRef, selected);

  const item = (href: string, name: string, isCurrent: boolean) => (
    <li key={href} className={cn("shrink-0", isCurrent && "[scroll-initial-target:nearest]")}>
      <Link
        href={href}
        aria-current={isCurrent ? "page" : undefined}
        className={cn(
          "inline-flex h-11 items-center rounded-md px-4 font-semibold transition-colors",
          isCurrent ? "bg-foreground text-background" : "bg-secondary text-secondary-foreground hover:bg-accent hover:text-accent-foreground",
        )}
      >
        {name}
      </Link>
    </li>
  );
  return (
    <nav aria-label={t("genres")} className="-mx-gutter mt-6">
      <ul
        ref={trackRef}
        onFocus={showFocusedGenre}
        className="page-gutter relative flex scroll-px-gutter gap-2 overflow-x-auto overscroll-x-contain py-1.5 select-none [scrollbar-width:none] data-dragging:cursor-grabbing data-dragging:**:cursor-grabbing lg:flex-wrap"
      >
        {item(basePath, t("allGenres"), selected === undefined)}
        {genres.map((genre) => item(`${basePath}?genre=${genre.id}`, genre.name, genre.id === selected))}
      </ul>
    </nav>
  );
}
