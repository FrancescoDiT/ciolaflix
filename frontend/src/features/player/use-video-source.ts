"use client";

import { useEffect, type RefObject } from "react";
import type { PlayableSource } from "./playable-source";

const HLS_TYPE = "application/vnd.apple.mpegurl";

/** Only Safari has it. Chromium reads HLS by itself too, but gives up for good as soon as the connection is lost. */
const readsHlsWell = (video: HTMLVideoElement) => "webkitShowPlaybackTargetPicker" in video && video.canPlayType(HLS_TYPE) !== "";

/** Connects the source to the video. hls.js is downloaded only if needed, where the browser cannot read HLS well by itself. */
export function useVideoSource(
  videoRef: RefObject<HTMLVideoElement | null>,
  { kind, url }: PlayableSource,
  attempt: number,
  onFatalError: () => void,
) {
  useEffect(() => {
    const video = videoRef.current;
    if (!video) return undefined;
    if (kind !== "hls" || readsHlsWell(video)) {
      video.src = url;
      return () => {
        video.removeAttribute("src");
        video.load();
      };
    }

    let cancelled = false;
    let destroy = () => {};
    import("hls.js")
      .then(({ default: Hls }) => {
        if (cancelled) return;
        if (!Hls.isSupported()) return onFatalError();
        const hls = new Hls();
        destroy = () => hls.destroy();
        hls.on(Hls.Events.ERROR, (_event, data) => {
          if (data.fatal) onFatalError();
        });
        hls.loadSource(url);
        hls.attachMedia(video);
      })
      .catch(() => {
        if (!cancelled) onFatalError();
      });
    return () => {
      cancelled = true;
      destroy();
    };
  }, [videoRef, kind, url, attempt, onFatalError]);
}
