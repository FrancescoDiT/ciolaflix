"use client";

import { XIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import { useCallback, useEffect, useRef, useState, type RefObject } from "react";
import { Button } from "@/components/ui/button";
import { useSession } from "@/features/session/use-session";
import { Link } from "@/i18n/navigation";
import type { EpisodeRef, MediaKey, PlaybackSource } from "@/lib/api/types";
import { prefersReducedMotion } from "@/lib/prefers-reduced-motion";
import { Viewing } from "./viewing";

/** Episodes that can start by themselves, one after the other, before the player asks whether anyone is watching. */
const MAX_AUTOMATIC_STARTS = 3;

export type NextEpisode = EpisodeRef & { title: string; stillPath: string | null };

export type PlayerProps = {
  media: MediaKey;
  title: string;
  /** null for a movie. */
  episode: EpisodeRef | null;
  source: PlaybackSource;
  backdropPath: string | null;
  closeHref: string;
  /** null for a movie, and when there is no other episode to play. */
  next: NextEpisode | null;
};

/**
 * What stays the same from one episode to the next: the place on the page, full screen included, and the count of the episodes
 * that nobody chose. The rest belongs to each viewing.
 */
export function Player(props: PlayerProps) {
  const { title, episode, closeHref } = props;
  const t = useTranslations("player");
  const placeRef = useRef<HTMLDivElement>(null);
  const regionRef = useRef<HTMLElement>(null);
  const [noticeSlot, setNoticeSlot] = useState<HTMLElement | null>(null);
  const [automaticStarts, setAutomaticStarts] = useState(0);
  const onInteraction = useCallback(() => setAutomaticStarts(0), []);
  const hasLostSession = useHasLostSession();

  // The player appears after a click on a link: focus has to be brought here.
  useEffect(() => regionRef.current?.focus({ preventScroll: true }), []);

  usePlaceInView(placeRef, episode ? `${episode.seasonNumber}-${episode.episodeNumber}` : "movie");

  // Anywhere on the page: whoever chooses an episode from the list is there too.
  useEffect(() => {
    document.addEventListener("pointerdown", onInteraction);
    document.addEventListener("keydown", onInteraction);
    return () => {
      document.removeEventListener("pointerdown", onInteraction);
      document.removeEventListener("keydown", onInteraction);
    };
  }, [onInteraction]);

  return (
    // On a phone held sideways only the player is on the screen: the edge of the screen is close to it, and the button beside it.
    // A message above takes its height from the video, whose controls would otherwise end up below the screen.
    <div
      ref={placeRef}
      className="short:-scroll-mt-4 short:grid short:grid-cols-[auto_minmax(0,1fr)] short:gap-x-2 short:has-[[data-notice]:not(:empty)]:[--notice:3.5rem]"
    >
      <div className="mb-2 flex flex-wrap items-center justify-between gap-x-5 gap-y-2 short:contents">
        <Button asChild variant="ghost" className="-ml-2 px-2 sm:-ml-5 sm:px-5 short:row-span-2 short:ml-0 short:size-11 short:px-0">
          <Link href={closeHref}>
            <XIcon aria-hidden="true" /> <span className="short:sr-only">{t("close")}</span>
          </Link>
        </Button>
        <div ref={setNoticeSlot} role="status" data-notice className="flex flex-wrap items-center gap-x-4 gap-y-2 short:col-start-2 short:not-empty:mb-2" />
      </div>
      <div className="@container short:col-start-2 short:max-w-[calc((100svh-1rem-var(--notice,0px))*16/9)]">
        {/* The player page puts this element in full screen, with everything in it. Then nothing outside it can have the focus. */}
        <section
          ref={regionRef}
          tabIndex={-1}
          aria-label={t("region", { title })}
          data-player-screen
          className="dark relative flex flex-col overflow-x-clip text-foreground outline-none [&:fullscreen]:bg-black"
        >
          <Viewing
            // Another episode is another viewing: it starts from scratch.
            key={episode ? `${episode.seasonNumber}-${episode.episodeNumber}` : "movie"}
            {...props}
            regionRef={regionRef}
            noticeSlot={noticeSlot}
            hasLostSession={hasLostSession}
            isUnattended={automaticStarts >= MAX_AUTOMATIC_STARTS}
            onAdvance={(isAutomatic) => setAutomaticStarts((count) => (isAutomatic ? count + 1 : 0))}
            onInteraction={onInteraction}
          />
        </section>
      </div>
    </div>
  );
}

/** The session ended while the player was open, for example from another device. Whoever was a guest all along has lost nothing. */
function useHasLostSession() {
  const { status } = useSession();
  const [wasUser, setWasUser] = useState(false);
  if (status === "user" && !wasUser) setWasUser(true);
  return wasUser && status === "guest";
}

/** Brings the player into view when it opens, with each episode, which may have been chosen far below, and when a phone is turned. */
function usePlaceInView(ref: RefObject<HTMLElement | null>, viewing: string) {
  const isOpen = useRef(false);

  useEffect(() => {
    const isMoving = isOpen.current && !prefersReducedMotion();
    isOpen.current = true;
    if (!document.fullscreenElement) ref.current?.scrollIntoView({ block: "start", behavior: isMoving ? "smooth" : "instant" });
  }, [ref, viewing]);

  useEffect(() => {
    const isShort = window.matchMedia("(max-height: 500px)");
    const onTurn = () => {
      if (!document.fullscreenElement) ref.current?.scrollIntoView({ block: "start", behavior: "instant" });
    };
    isShort.addEventListener("change", onTurn);
    return () => isShort.removeEventListener("change", onTurn);
  }, [ref]);
}
