"use client";

import { useCallback, useSyncExternalStore, type RefObject } from "react";
import { useIsHydrated } from "@/lib/use-is-hydrated";

type AppleVideo = HTMLVideoElement & { webkitEnterFullscreen?: () => void };

/**
 * What goes full screen. In a frame it is the element that holds the frame, which belongs to the page around: that page can
 * then lay its own panels over the video.
 */
const screenElement = () => window.frameElement?.closest("[data-player-screen]") ?? document.documentElement;

function subscribe(onChange: () => void) {
  const page = screenElement().ownerDocument;
  const stop = () => {
    page.removeEventListener("fullscreenchange", onChange);
    window.removeEventListener("pagehide", onHide);
  };
  // Nothing is unmounted in a frame that is taken away: the page around would keep it in memory, video included.
  const onHide = ({ persisted }: PageTransitionEvent) => {
    if (!persisted) stop();
  };
  page.addEventListener("fullscreenchange", onChange);
  window.addEventListener("pagehide", onHide);
  return stop;
}

const isOpen = () => screenElement().ownerDocument.fullscreenElement === screenElement();

export function useFullscreen(videoRef: RefObject<HTMLVideoElement | null>) {
  const isHydrated = useIsHydrated();
  const isFullscreen = useSyncExternalStore(subscribe, isOpen, () => false);

  const toggle = useCallback(() => {
    const element = screenElement();
    const page = element.ownerDocument;
    if (page.fullscreenElement) page.exitFullscreen().catch(() => undefined);
    else if (page.fullscreenEnabled) element.requestFullscreen().catch(() => undefined);
    // On iPhone only the video itself can go full screen, with the controls of the system.
    else (videoRef.current as AppleVideo | null)?.webkitEnterFullscreen?.();
  }, [videoRef]);

  const isSupported =
    isHydrated && (screenElement().ownerDocument.fullscreenEnabled || "webkitEnterFullscreen" in HTMLVideoElement.prototype);

  return { isFullscreen, isSupported, toggle };
}
