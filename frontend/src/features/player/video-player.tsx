"use client";

import { cn } from "cn";
import {
  MaximizeIcon,
  MinimizeIcon,
  PauseIcon,
  PlayIcon,
  RotateCcwIcon,
  Volume2Icon,
  VolumeXIcon,
} from "lucide-react";
import { useTranslations } from "next-intl";
import { useCallback, useEffect, useRef, useState, type KeyboardEvent, type MouseEvent, type ReactNode } from "react";
import { ErrorState } from "@/components/feedback/error-state";
import { Backdrop } from "@/components/media/backdrop";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { useProgress } from "@/features/library/use-progress";
import { useSession } from "@/features/session/use-session";
import { Link } from "@/i18n/navigation";
import type { MediaKey, PlaybackSource } from "@/lib/api/types";
import { formatClock } from "@/lib/time";
import { isSameEpisode, resumePosition } from "./resume";
import { useProgressSaver, type EpisodeRef } from "./use-progress-saver";
import { useVideoSource } from "./use-video-source";

const SEEK_SECONDS = 10;
const VOLUME_STEP = 0.1;
const HIDE_CONTROLS_MS = 3000;

export type NextEpisode = EpisodeRef & { href: string };

type VideoPlayerProps = {
  media: MediaKey;
  episode: EpisodeRef | null;
  source: Pick<PlaybackSource, "kind" | "url">;
  backdropPath: string | null;
  next: NextEpisode | null;
};

function ControlButton({ label, onClick, children }: { label: string; onClick: () => void; children: ReactNode }) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      onClick={onClick}
      className="grid size-11 shrink-0 place-items-center rounded-full text-white transition hover:bg-white/15 focus-visible:outline-2 focus-visible:outline-white [&_svg]:size-5"
    >
      {children}
    </button>
  );
}

export function VideoPlayer({ media, episode, source, backdropPath, next }: VideoPlayerProps) {
  const t = useTranslations("player");
  const containerRef = useRef<HTMLDivElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const startAt = useRef(0);
  const [phase, setPhase] = useState<"idle" | "started" | "ended" | "failed">("idle");
  const [attempt, setAttempt] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [position, setPosition] = useState(0);
  const [duration, setDuration] = useState(0);
  const [volume, setVolume] = useState(1);
  const [isMuted, setIsMuted] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [isPointerIdle, setIsPointerIdle] = useState(false);

  const session = useSession();
  const progress = useProgress(media);
  const isProgressPending = session.status === "loading" || (session.status === "user" && progress.isPending);
  const resumeAt = progress.data && isSameEpisode(progress.data, episode) ? resumePosition(progress.data) : null;

  const fail = useCallback(() => setPhase("failed"), []);
  useVideoSource(videoRef, source, attempt, fail);
  const save = useProgressSaver(videoRef, media, episode, isPlaying);

  useEffect(() => {
    const onChange = () => setIsFullscreen(document.fullscreenElement === containerRef.current);
    document.addEventListener("fullscreenchange", onChange);
    return () => document.removeEventListener("fullscreenchange", onChange);
  }, []);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return undefined;
    let timer: ReturnType<typeof setTimeout>;
    const wake = () => {
      setIsPointerIdle(false);
      clearTimeout(timer);
      timer = setTimeout(() => setIsPointerIdle(true), HIDE_CONTROLS_MS);
    };
    container.addEventListener("pointermove", wake);
    container.addEventListener("pointerdown", wake);
    return () => {
      clearTimeout(timer);
      container.removeEventListener("pointermove", wake);
      container.removeEventListener("pointerdown", wake);
    };
  }, []);

  const seekTo = (seconds: number) => {
    const video = videoRef.current;
    if (!video || !Number.isFinite(video.duration)) return;
    video.currentTime = Math.min(video.duration, Math.max(0, seconds));
    setPosition(video.currentTime);
  };

  const play = () => {
    // Il rifiuto arriva quando il browser blocca l'avvio: i comandi restano in pausa e l'utente può riprovare.
    videoRef.current?.play().catch(() => setIsPlaying(false));
  };

  const start = (seconds: number) => {
    startAt.current = seconds;
    if ((videoRef.current?.readyState ?? 0) >= HTMLMediaElement.HAVE_METADATA) seekTo(seconds);
    setPhase("started");
    play();
    // Il pulsante premuto scompare: il focus passa al player, così la tastiera continua a funzionare.
    containerRef.current?.focus({ preventScroll: true });
  };

  const togglePlay = () => {
    if (phase === "idle") return;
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

  const toggleFullscreen = () => {
    const video = videoRef.current as (HTMLVideoElement & { webkitEnterFullscreen?: () => void }) | null;
    if (document.fullscreenElement) void document.exitFullscreen();
    else if (containerRef.current?.requestFullscreen) containerRef.current.requestFullscreen().catch(() => undefined);
    // Su iPhone solo l'elemento video può andare a schermo intero.
    else video?.webkitEnterFullscreen?.();
  };

  const onKeyDown = (event: KeyboardEvent) => {
    if (phase !== "started" || event.ctrlKey || event.metaKey || event.altKey) return;
    const target = event.target as HTMLElement;
    const isSlider = target instanceof HTMLInputElement;
    const actions: Record<string, (() => void) | undefined> = {
      " ": target instanceof HTMLButtonElement ? undefined : togglePlay,
      k: togglePlay,
      m: toggleMute,
      f: toggleFullscreen,
      ArrowLeft: isSlider ? undefined : () => seekTo(position - SEEK_SECONDS),
      ArrowRight: isSlider ? undefined : () => seekTo(position + SEEK_SECONDS),
      ArrowUp: isSlider ? undefined : () => changeVolume(volume + VOLUME_STEP),
      ArrowDown: isSlider ? undefined : () => changeVolume(volume - VOLUME_STEP),
    };
    const action = actions[event.key.length === 1 ? event.key.toLowerCase() : event.key];
    if (!action) return;
    event.preventDefault();
    action();
  };

  const onVideoClick = (event: MouseEvent) => {
    // Con il tocco il primo gesto serve a mostrare i comandi, non a mettere in pausa.
    if ((event.nativeEvent as PointerEvent).pointerType !== "touch") togglePlay();
  };

  const retry = () => {
    startAt.current = position;
    setAttempt((current) => current + 1);
    setPhase("idle");
  };

  const areControlsHidden = isPlaying && isPointerIdle;

  return (
    <div
      ref={containerRef}
      tabIndex={-1}
      onKeyDown={onKeyDown}
      data-phase={phase}
      className={cn("dark relative isolate size-full overflow-hidden bg-black text-white outline-none", areControlsHidden && "cursor-none")}
    >
      <video
        ref={videoRef}
        playsInline
        preload="metadata"
        className="size-full"
        onClick={onVideoClick}
        onLoadedMetadata={(event) => {
          if (startAt.current > 0) event.currentTarget.currentTime = startAt.current;
          setDuration(event.currentTarget.duration);
        }}
        onDurationChange={(event) => setDuration(event.currentTarget.duration)}
        onTimeUpdate={(event) => setPosition(event.currentTarget.currentTime)}
        onVolumeChange={(event) => {
          setVolume(event.currentTarget.volume);
          setIsMuted(event.currentTarget.muted);
        }}
        onPlay={() => {
          setIsPlaying(true);
          setPhase("started");
        }}
        onPause={() => {
          setIsPlaying(false);
          save();
        }}
        onEnded={() => {
          setIsPlaying(false);
          setPhase("ended");
        }}
        onError={(event) => {
          // Togliere l'indirizzo alla chiusura genera un errore che non riguarda l'utente.
          if (event.currentTarget.hasAttribute("src")) fail();
        }}
      />

      {phase === "idle" ? (
        <div className="absolute inset-0 isolate grid place-items-center">
          <Backdrop path={backdropPath} />
          {isProgressPending ? (
            <Skeleton className="size-20 rounded-full" />
          ) : resumeAt === null ? (
            <Button variant="brand" size="icon" aria-label={t("play")} onClick={() => start(startAt.current)} className="size-20 rounded-full [&_svg]:size-8">
              <PlayIcon aria-hidden="true" className="fill-current" />
            </Button>
          ) : (
            <div className="space-y-5 px-4 text-center">
              <p className="font-display text-4xl leading-none font-extrabold">{t("resumeTitle")}</p>
              <div className="flex flex-wrap justify-center gap-3">
                <Button variant="brand" size="lg" onClick={() => start(resumeAt)}>
                  <PlayIcon aria-hidden="true" className="fill-current" />
                  {t("resume", { time: formatClock(resumeAt) })}
                </Button>
                <Button variant="outline" size="lg" onClick={() => start(0)}>
                  <RotateCcwIcon aria-hidden="true" />
                  {t("restart")}
                </Button>
              </div>
            </div>
          )}
        </div>
      ) : null}

      {phase === "ended" ? (
        <div className="absolute inset-0 grid place-items-center bg-black/80 px-4">
          <div className="space-y-5 text-center">
            {next ? <p className="font-display text-4xl leading-none font-extrabold">{t("nextEpisode")}</p> : null}
            <div className="flex flex-wrap justify-center gap-3">
              {next ? (
                <Button asChild variant="brand" size="lg">
                  <Link href={next.href}>
                    {t("playNext", { season: next.seasonNumber, episode: next.episodeNumber })}
                  </Link>
                </Button>
              ) : null}
              <Button variant="outline" size="lg" onClick={() => start(0)}>
                <RotateCcwIcon aria-hidden="true" />
                {t("replay")}
              </Button>
            </div>
          </div>
        </div>
      ) : null}

      {phase === "failed" ? (
        <div className="absolute inset-0 grid place-items-center overflow-y-auto bg-background">
          <ErrorState title={t("error")} onRetry={retry} className="py-4" />
        </div>
      ) : null}

      {phase === "started" ? (
        <div
          className={cn(
            "absolute inset-x-0 bottom-0 bg-linear-to-t from-black/90 to-transparent px-3 pt-14 pb-2 transition-opacity has-focus-visible:opacity-100 sm:px-5",
            areControlsHidden && "pointer-events-none opacity-0",
          )}
        >
          <input
            type="range"
            min={0}
            max={Math.max(1, Math.floor(duration))}
            step={1}
            value={Math.floor(position)}
            onChange={(event) => seekTo(Number(event.target.value))}
            aria-label={t("seek")}
            aria-valuetext={t("seekValue", { current: formatClock(position), total: formatClock(duration) })}
            className="h-6 w-full cursor-pointer accent-purple-400"
          />
          <div className="flex items-center gap-1">
            <ControlButton label={t(isPlaying ? "pause" : "play")} onClick={togglePlay}>
              {isPlaying ? <PauseIcon aria-hidden="true" className="fill-current" /> : <PlayIcon aria-hidden="true" className="fill-current" />}
            </ControlButton>
            <ControlButton label={t(isMuted ? "unmute" : "mute")} onClick={toggleMute}>
              {isMuted ? <VolumeXIcon aria-hidden="true" /> : <Volume2Icon aria-hidden="true" />}
            </ControlButton>
            <input
              type="range"
              min={0}
              max={100}
              step={5}
              value={isMuted ? 0 : Math.round(volume * 100)}
              onChange={(event) => changeVolume(Number(event.target.value) / 100)}
              aria-label={t("volume")}
              className="hidden h-6 w-24 cursor-pointer accent-white sm:block"
            />
            <span className="ml-2 text-sm tabular-nums">{`${formatClock(position)} / ${formatClock(duration)}`}</span>
            <span className="ml-auto" />
            <ControlButton label={t(isFullscreen ? "exitFullscreen" : "fullscreen")} onClick={toggleFullscreen}>
              {isFullscreen ? <MinimizeIcon aria-hidden="true" /> : <MaximizeIcon aria-hidden="true" />}
            </ControlButton>
          </div>
        </div>
      ) : null}
    </div>
  );
}
