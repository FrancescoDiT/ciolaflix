"use client";

import { useEffect, type RefObject } from "react";
import type { PlaybackSource } from "@/lib/api/types";

const HLS_TYPE = "application/vnd.apple.mpegurl";

/** Connects the source to the video. hls.js is downloaded only if needed, where the browser cannot read HLS by itself. */
export function useVideoSource(
  videoRef: RefObject<HTMLVideoElement | null>,
  { kind, url }: Pick<PlaybackSource, "kind" | "url">,
  attempt: number,
  onFatalError: () => void,
) {
  useEffect(() => {
    const video = videoRef.current;
    if (!video || !url) return undefined;
    if (kind !== "hls" || video.canPlayType(HLS_TYPE)) {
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
