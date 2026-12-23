"use client";

import { cn } from "cn";
import { PlayIcon, RotateCcwIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import { useCallback, useEffect, useEffectEvent, useRef, useState, type MouseEvent } from "react";
import { Button } from "@/components/ui/button";
import { LoadError } from "./load-error";
import { LoadingMark } from "./loading-mark";
import type { PlayableSource } from "./playable-source";
import { PlayerControls } from "./player-controls";
import type { PlayerEvent } from "./player-message";
import { sendPlayerEvent } from "./send-player-event";
import { useFullscreen } from "./use-fullscreen";
import { useVideoSource } from "./use-video-source";
import { rememberVolume, restoreVolume } from "./volume-memory";

const SEEK_SECONDS = 10;
const VOLUME_STEP = 0.1;
const HIDE_CONTROLS_MS = 3000;
const TIME_EVENT_EVERY_MS = 1000;
/** A real end comes a fraction of a second after the last known position. */
const CUT_SHORT_SECONDS = 10;

type VideoPlayerProps = {
  source: PlayableSource;
  /** Seconds to start from. */
  startAt: number;
  /** TMDB id sent with every event. */
  videoId: number;
};

/** "ready": loaded, but the browser wants a click before it plays. */
type Phase = "loading" | "ready" | "started" | "ended" | "failed";

/** Where files cannot be asked for in parts (Range), the browser would answer any jump by going back to the start. */
const hasJumps = ({ seekable }: HTMLVideoElement) => seekable.length > 0 && seekable.end(seekable.length - 1) > 0;

/** The site's own player. It fills the page, which is made to be shown in a frame, and starts by itself. */
export function VideoPlayer({ source, startAt, videoId }: VideoPlayerProps) {
  const t = useTranslations("player");
  const playerRef = useRef<HTMLDivElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const startFrom = useRef(startAt);
  const isGoingToStart = useRef(false);
  const lastTimeEvent = useRef(-Infinity);
  const [phase, setPhase] = useState<Phase>("loading");
  const [attempt, setAttempt] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [isWaiting, setIsWaiting] = useState(false);
  const [position, setPosition] = useState(0);
  const [duration, setDuration] = useState(0);
  const [canSeek, setCanSeek] = useState(true);
  const [volume, setVolume] = useState(1);
  const [isMuted, setIsMuted] = useState(false);
  const [isIdle, setIsIdle] = useState(false);
  const fullscreen = useFullscreen(videoRef);

  const fail = useCallback(() => {
    videoRef.current?.pause();
    setPhase("failed");
  }, []);
  useVideoSource(videoRef, source, attempt, fail);

  useEffect(() => {
    if (videoRef.current) restoreVolume(videoRef.current);
  }, []);

  useEffect(() => {
    let timer: ReturnType<typeof setTimeout>;
    const wake = () => {
      setIsIdle(false);
      clearTimeout(timer);
      timer = setTimeout(() => setIsIdle(true), HIDE_CONTROLS_MS);
    };
    // A touch counts once it is over: a control that comes back under the finger would take it.
    const onMove = ({ pointerType }: PointerEvent) => {
      if (pointerType !== "touch") wake();
    };
    wake();
    const gestures = ["click", "input", "keydown"] as const;
    gestures.forEach((gesture) => document.addEventListener(gesture, wake));
    document.addEventListener("pointermove", onMove);
    return () => {
      clearTimeout(timer);
      gestures.forEach((gesture) => document.removeEventListener(gesture, wake));
      document.removeEventListener("pointermove", onMove);
    };
  }, []);

  const send = (event: PlayerEvent["event"]) => {
    if (videoRef.current) sendPlayerEvent(event, videoRef.current, videoId);
  };

  const play = () => {
    videoRef.current?.play().catch((error: unknown) => {
      // Any other rejection is a play() overtaken by a pause or by a new source.
      if (!(error instanceof DOMException) || error.name !== "NotAllowedError") return;
      setPhase((current) => (current === "loading" ? "ready" : current));
      // Tells the page around that the player works and is waiting for a click.
      send("pause");
    });
  };

  const seekTo = (seconds: number) => {
    const video = videoRef.current;
    if (!video || !Number.isFinite(video.duration) || !canSeek) return;
    // It replaces the jump to the starting point, if that is still under way.
    isGoingToStart.current = false;
    video.currentTime = Math.min(video.duration, Math.max(0, seconds));
    setPosition(video.currentTime);
    setPhase((current) => (current === "ended" ? "started" : current));
  };

  const togglePlay = () => {
    if (videoRef.current?.paused) play();
    else videoRef.current?.pause();
  };

  const changeVolume = (value: number) => {
    const video = videoRef.current;
    if (!video) return;
    video.volume = Math.min(1, Math.max(0, value));
    video.muted = video.volume === 0;
  };

  const toggleMute = () => {
    const video = videoRef.current;
    if (!video) return;
    if (video.muted && video.volume === 0) video.volume = 0.5;
    video.muted = !video.muted;
  };

  /** For the buttons over the video, which disappear when pressed: focus stays in the player. */
  const keepFocus = () => playerRef.current?.focus({ preventScroll: true });

  const playFromOverlay = () => {
    play();
    keepFocus();
  };

  const retry = () => {
    if (position > 0) startFrom.current = position;
    setAttempt((current) => current + 1);
    setPhase("loading");
    keepFocus();
  };

  const onKeyDown = useEffectEvent((event: KeyboardEvent) => {
    if (phase === "failed" || event.ctrlKey || event.metaKey || event.altKey) return;
    const isButton = event.target instanceof HTMLButtonElement;
    const isSlider = event.target instanceof HTMLInputElement;
    const actions: Record<string, (() => void) | undefined> = {
      " ": isButton ? undefined : togglePlay,
      k: togglePlay,
      m: toggleMute,
      f: fullscreen.toggle,
      ArrowLeft: isSlider ? undefined : () => seekTo(position - SEEK_SECONDS),
      ArrowRight: isSlider ? undefined : () => seekTo(position + SEEK_SECONDS),
      ArrowUp: isSlider ? undefined : () => changeVolume(volume + VOLUME_STEP),
      ArrowDown: isSlider ? undefined : () => changeVolume(volume - VOLUME_STEP),
    };
    const isToggle = event.key.length === 1;
    const action = actions[isToggle ? event.key.toLowerCase() : event.key];
    if (!action) return;
    event.preventDefault();
    // Held down, these would keep switching on and off.
    if (!(isToggle && event.repeat)) action();
  });

  // The page holds nothing else, so the keys work wherever the focus is.
  useEffect(() => {
    const listener = (event: KeyboardEvent) => onKeyDown(event);
    window.addEventListener("keydown", listener);
    return () => window.removeEventListener("keydown", listener);
  }, []);

  const onVideoClick = (event: MouseEvent) => {
    // With touch, the first gesture shows the controls rather than pausing.
    if ((event.nativeEvent as PointerEvent).pointerType !== "touch") togglePlay();
  };

  const hasFailed = phase === "failed";
  const areControlsHidden = isPlaying && isIdle;

  return (
    <div
      ref={playerRef}
      tabIndex={-1}
      className={cn("relative flex size-full flex-col bg-black outline-none", areControlsHidden && "cursor-none")}
    >
      <div className="relative min-h-0 flex-1">
        <video
          ref={videoRef}
          playsInline
          preload="metadata"
          className="size-full"
          onClick={onVideoClick}
          onLoadedMetadata={({ currentTarget: video }) => {
            setDuration(video.duration);
            setCanSeek(hasJumps(video));
            if (startFrom.current > 0 && startFrom.current < video.duration && hasJumps(video)) {
              isGoingToStart.current = true;
              video.currentTime = startFrom.current;
            }
            play();
          }}
          onDurationChange={(event) => setDuration(event.currentTarget.duration)}
          onSeeking={(event) => setPosition(event.currentTarget.currentTime)}
          onTimeUpdate={({ currentTarget: video }) => {
            // onEnded needs the position reached before the end.
            if (video.ended) return;
            setPosition(video.currentTime);
            const now = performance.now();
            // It also fires for a jump made while paused.
            if (video.paused || now - lastTimeEvent.current < TIME_EVENT_EVERY_MS) return;
            lastTimeEvent.current = now;
            send("timeupdate");
          }}
          onSeeked={() => {
            // Reaching the starting point is not a choice of the user.
            if (isGoingToStart.current) isGoingToStart.current = false;
            else send("seeked");
          }}
          onWaiting={() => setIsWaiting(true)}
          onCanPlay={() => setIsWaiting(false)}
          onVolumeChange={({ currentTarget: video }) => {
            setVolume(video.volume);
            setIsMuted(video.muted);
            rememberVolume(video);
          }}
          onPlay={() => {
            setIsPlaying(true);
            setPhase("started");
            send("play");
          }}
          onPause={({ currentTarget: video }) => {
            setIsPlaying(false);
            // At the end the browser pauses first: "ended" says it all.
            if (!video.ended) send("pause");
          }}
          onEnded={({ currentTarget: video }) => {
            setIsPlaying(false);
            // Part of the file is missing, as after an interrupted upload: the browser moves to the end all the same.
            if (video.currentTime - position > CUT_SHORT_SECONDS) return fail();
            setPosition(video.currentTime);
            setPhase("ended");
            send("ended");
          }}
          onError={(event) => {
            // Removing the address on close raises an error that does not concern the user.
            if (event.currentTarget.hasAttribute("src")) fail();
          }}
        />

        {phase === "loading" || (phase === "started" && isWaiting) ? (
          <LoadingMark />
        ) : null}

        {phase === "ready" ? (
          <div className="absolute inset-0 grid place-items-center">
            <Button variant="play" aria-label={t("play")} onClick={playFromOverlay} className="size-20 rounded-xl">
              <PlayIcon aria-hidden="true" className="size-9 fill-current" />
            </Button>
          </div>
        ) : null}

        {phase === "ended" ? (
          // In a frame of medium width it moves to the corner: the page puts the panel of the next episode over the rest.
          <div className="absolute inset-0 grid place-items-center min-[30rem]:max-[70rem]:place-items-start min-[30rem]:max-[70rem]:p-3">
            <Button variant="secondary" onClick={playFromOverlay}>
              <RotateCcwIcon aria-hidden="true" />
              {t("replay")}
            </Button>
          </div>
        ) : null}
      </div>

      {hasFailed ? (
        <LoadError onRetry={retry} />
      ) : (
        <PlayerControls
          isPlaying={isPlaying}
          onTogglePlay={togglePlay}
          position={position}
          duration={duration}
          onSeek={seekTo}
          canSeek={canSeek}
          volume={volume}
          isMuted={isMuted}
          onVolumeChange={changeVolume}
          onToggleMute={toggleMute}
          fullscreen={fullscreen}
          isHidden={areControlsHidden}
        />
      )}
    </div>
  );
}
