"use client";

import { cn } from "cn";
import { useLocale, useTranslations } from "next-intl";
import { useSearchParams } from "next/navigation";
import { useEffect, useRef, useState, type RefObject } from "react";
import { createPortal } from "react-dom";
import { TmdbImage } from "@/components/media/tmdb-image";
import { Button } from "@/components/ui/button";
import { useEpisodesProgress } from "@/features/library/use-episodes-progress";
import { useProgress } from "@/features/library/use-progress";
import { loginHref } from "@/features/session/safe-next";
import { useCurrentPath } from "@/features/session/use-current-path";
import { useSession } from "@/features/session/use-session";
import { Link } from "@/i18n/navigation";
import type { Progress } from "@/lib/api/types";
import { streamingOrigin } from "@/lib/csp";
import { episodeLabel } from "@/lib/media-format";
import { startFrom } from "@/lib/media-href";
import { LoadingMark } from "./loading-mark";
import { COUNTDOWN_SECONDS, NextEpisodeCard } from "./next-episode-card";
import { canPlaySource } from "./playable-source";
import type { PlayerProps } from "./player";
import { playerAddress } from "./player-address";
import { PlayerNotice } from "./player-notice";
import { isSameEpisode, resumePosition } from "./resume";
import { ResumeQuestion } from "./resume-question";
import { StillWatching } from "./still-watching";
import { useNextEpisode } from "./use-next-episode";
import { usePlayerMessages } from "./use-player-messages";
import { useProgressSaver } from "./use-progress-saver";

/** How long a loaded frame can stay silent before the page offers to reload it. */
const SILENCE_MS = 12_000;
/** There is no mark for the closing credits: this long before the end, or a tenth of a short video. */
const ENDING_SECONDS = 30;

type ViewingProps = PlayerProps & {
  regionRef: RefObject<HTMLElement | null>;
  /** Place for the messages that must not cover the video. */
  noticeSlot: HTMLElement | null;
  /** The position was being saved, and no longer is. */
  hasLostSession: boolean;
  /** Too many episodes have started by themselves. */
  isUnattended: boolean;
  onAdvance: (isAutomatic: boolean) => void;
  onInteraction: () => void;
};

type SavedProgress = {
  /** The position saved for this movie or episode, undefined while it is loading. */
  saved: Progress | null | undefined;
  /** It could not be loaded: there may be one, or a newer one than that in memory. */
  isSavedUnknown: boolean;
};

/** One movie or one episode: the frame with the player page, and around it resuming, saving and the next episode. */
export function Viewing(props: ViewingProps) {
  // The two kinds of title keep their positions in different places.
  return props.episode ? <EpisodeViewing {...props} /> : <MovieViewing {...props} />;
}

function MovieViewing(props: ViewingProps) {
  const progress = useProgress(props.media, "always");
  const isLoading = useIsLoading(progress.isFetching);
  const saved = progress.data ?? null;
  return <ViewingFrame {...props} saved={isLoading ? undefined : saved} isSavedUnknown={!progress.isSuccess} />;
}

function EpisodeViewing(props: ViewingProps) {
  const progress = useEpisodesProgress(props.media.tmdbId, "always");
  const isLoading = useIsLoading(progress.isFetching);
  const saved = progress.data?.find((entry) => isSameEpisode(entry, props.episode)) ?? null;
  return <ViewingFrame {...props} saved={isLoading ? undefined : saved} isSavedUnknown={!progress.isSuccess} />;
}

/** A position already in memory may be old: the one on its way decides. */
function useIsLoading(isFetching: boolean) {
  const { status } = useSession();
  return status === "loading" || (status === "user" && isFetching);
}

type Step = { name: "loading" } | { name: "asking"; position: number } | { name: "playing"; startAt: number | null };

function ViewingFrame({
  media,
  title,
  episode,
  source,
  backdropPath,
  closeHref,
  next,
  regionRef,
  noticeSlot,
  hasLostSession,
  isUnattended,
  onAdvance,
  onInteraction,
  saved,
  isSavedUnknown,
}: ViewingProps & SavedProgress) {
  const t = useTranslations("player");
  const tNav = useTranslations("nav");
  const locale = useLocale();
  const path = useCurrentPath();
  /** Button of the question on show, if there is one. */
  const answerRef = useRef<HTMLButtonElement>(null);
  const frameRef = useRef<HTMLIFrameElement>(null);
  const [step, setStep] = useState<Step>({ name: "loading" });
  /** As it was when the video was given its start: a position that arrives later is not the one it started from. */
  const [isStartUnsure, setIsStartUnsure] = useState(false);
  const [frame, setFrame] = useState<"loading" | "loaded" | "silent" | "working">("loading");
  const [reloads, setReloads] = useState(0);
  /** "unattended": ended, and nobody seems to be there. It lasts until the answer, which is itself a sign of life. */
  const [stage, setStage] = useState<"watching" | "ending" | "ended" | "unattended">("watching");
  const [isStaying, setIsStaying] = useState(false);
  /** The keyboard focus is in the card of the next episode. */
  const [isChoosing, setIsChoosing] = useState(false);
  const { isLeaving, goToNext, cancelNext } = useNextEpisode({ media, episode, next, onAdvance });
  const canPlay = canPlaySource(source);
  // From the address and not from the page: going forward to the player again brings back the page of before, which would start
  // over a second time. Read once, because it leaves the address as soon as it has been used.
  const address = useSearchParams();
  const [from] = useState(() => startFrom(address.get("from")));

  // Decided once: saving changes the position while the video plays.
  if (step.name === "loading" && saved !== undefined) {
    const position = from === "beginning" ? null : resumePosition(saved);
    setIsStartUnsure(isSavedUnknown);
    setStep(position === null || from === "saved" ? { name: "playing", startAt: position } : { name: "asking", position });
  }

  const { save, isFailing } = useProgressSaver(media, episode, step.name === "playing" ? step.startAt : null, isStartUnsure);
  usePlayerMessages(frameRef, (message) => {
    const { event, currentTime, duration, video_id: videoId } = message;
    if (videoId !== media.tmdbId) return;
    setFrame("working");
    if (event === "ended") setStage(isUnattended ? "unattended" : "ended");
    else setStage(duration - currentTime <= Math.min(ENDING_SECONDS, duration / 10) ? "ending" : "watching");
    if (event === "pause" || event === "seeked") onInteraction();
    if (event === "play" || event === "seeked") cancelNext();
    save(message);
  });

  // The frame that had the focus went away with the previous episode.
  useEffect(() => {
    if (document.activeElement === document.body) regionRef.current?.focus({ preventScroll: true });
  }, [regionRef]);

  // The choice was for that click: after a reload the player asks again, instead of starting over.
  useEffect(() => {
    if (!from) return;
    const url = new URL(window.location.href);
    url.searchParams.delete("from");
    window.history.replaceState(null, "", url);
  }, [from]);

  useEffect(() => {
    if (frame !== "loaded") return undefined;
    const timer = setTimeout(() => setFrame("silent"), SILENCE_MS);
    return () => clearTimeout(timer);
  }, [frame]);

  const canAdvance = next !== null && stage !== "watching" && !isStaying;
  const asksWhoIsThere = canAdvance && stage === "unattended";
  const isCountingDown = canAdvance && stage === "ended" && !isChoosing && !isLeaving;

  // The video waits for the answer, so Enter is enough to go on. Anyone who has moved elsewhere stays there.
  useEffect(() => {
    if (step.name !== "asking" && !asksWhoIsThere) return;
    const active = document.activeElement;
    if (active === regionRef.current || active === frameRef.current) answerRef.current?.focus({ preventScroll: true });
  }, [step.name, asksWhoIsThere, regionRef]);

  const start = (startAt: number | null) => {
    setStep({ name: "playing", startAt });
    // The pressed button disappears: focus waits here for the frame.
    regionRef.current?.focus({ preventScroll: true });
  };

  const onLoad = () => {
    setFrame((current) => (current === "loading" ? "loaded" : current));
    // The page in the frame keeps its keys and clicks to itself. It is null cross-origin or on a browser error page.
    const page = streamingOrigin() ? null : frameRef.current?.contentDocument;
    page?.addEventListener("pointerdown", onInteraction);
    page?.addEventListener("keydown", onInteraction);
    // The keys of the player work when focus is inside it.
    if (document.activeElement === regionRef.current) frameRef.current?.focus({ preventScroll: true });
  };

  const reload = () => {
    setReloads((current) => current + 1);
    // The position may have arrived in the meantime.
    if (isStartUnsure) setStep({ name: "loading" });
    setFrame("loading");
    regionRef.current?.focus({ preventScroll: true });
  };

  const stay = () => {
    setIsStaying(true);
    cancelNext();
    frameRef.current?.focus({ preventScroll: true });
  };

  const src = step.name === "playing" ? playerAddress({ tmdbId: media.tmdbId, episode, locale, startAt: step.startAt }) : null;

  /** One at a time, the most urgent first. */
  const notice = () => {
    if (frame === "silent") {
      return (
        <>
          <p>{t("notStarted")}</p>
          <Button variant="outline" onClick={reload}>
            {t("reload")}
          </Button>
        </>
      );
    }
    if (hasLostSession) {
      return (
        <>
          <p>{t("sessionEnded")}</p>
          <Button asChild variant="outline">
            <Link href={loginHref(path)}>{tNav("login")}</Link>
          </Button>
        </>
      );
    }
    return isFailing ? <p>{t("notSaving")}</p> : null;
  };

  const nextLabel = next ? episodeLabel(next, next.title) : "";
  const announcement = () => {
    if (asksWhoIsThere) return t("stillWatching");
    if (isCountingDown) return t("nextStarts", { seconds: COUNTDOWN_SECONDS });
    return canAdvance && !isLeaving ? `${t("nextEpisode")}: ${nextLabel}` : "";
  };

  return (
    <>
      {noticeSlot ? createPortal(notice(), noticeSlot) : null}
      {/*
        When it is narrow there is room below the video for the controls: PlayerControls moves them there at the same width. Without
        a layer of its own, Chrome stops rounding the corners of the frame when a panel slides over it.
      */}
      <div className="relative aspect-video overflow-hidden will-change-transform rounded-xl bg-black in-[:fullscreen]:rounded-none @max-[30rem]:aspect-auto @max-[30rem]:h-[calc(100cqw*9/16+5.5rem)] in-[:fullscreen]:aspect-auto in-[:fullscreen]:h-auto in-[:fullscreen]:flex-1">
        {canPlay ? null : <PlayerNotice title={t("unavailableTitle")} text={t("unavailableText")} />}
        {canPlay && src ? (
          <iframe
            // Always a new element: in a reused one, late messages of the previous video would look like those of the new one.
            key={`${src} ${reloads}`}
            ref={frameRef}
            src={src}
            title={t("frame", { title })}
            allow="autoplay; fullscreen; picture-in-picture"
            onLoad={onLoad}
            className="size-full border-0"
          />
        ) : null}
        {/* Until the player page is there, with its own mark in the same place. */}
        {canPlay && frame === "loading" ? (
          <div className={cn("absolute inset-0", src && "pointer-events-none")}>
            <TmdbImage path={backdropPath} kind="backdrop" sizes="100vw" preload />
            {step.name === "asking" ? (
              <ResumeQuestion
                mediaType={media.mediaType}
                position={step.position}
                resumeRef={answerRef}
                onResume={() => start(step.position)}
                onRestart={() => start(null)}
              />
            ) : (
              // When it is quick nobody has to see it.
              <LoadingMark className="animate-in delay-300 duration-150 fade-in fill-mode-backwards @max-[30rem]:bottom-22 in-[:fullscreen]:bottom-0" />
            )}
          </div>
        ) : null}
      </div>
      <p role="status" className="sr-only">
        {announcement()}
      </p>
      {asksWhoIsThere ? (
        <StillWatching
          episode={nextLabel}
          closeHref={closeHref}
          continueRef={answerRef}
          isStarting={isLeaving}
          onContinue={() => goToNext(false)}
        />
      ) : null}
      {canAdvance && !asksWhoIsThere ? (
        <NextEpisodeCard
          title={nextLabel}
          stillPath={next.stillPath}
          isCountingDown={isCountingDown}
          isStarting={isLeaving}
          onChoosing={setIsChoosing}
          onPlay={goToNext}
          onStay={stay}
        />
      ) : null}
    </>
  );
}
