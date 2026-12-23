"use client";

import { useEffect, useEffectEvent, type RefObject } from "react";
import { isPlayerMessage, type PlayerEvent } from "./player-message";

/** Listens to the player page in the frame. Messages from anywhere else, or in another form, are ignored. */
export function usePlayerMessages(
  frameRef: RefObject<HTMLIFrameElement | null>,
  onEvent: (event: PlayerEvent) => void,
) {
  const notify = useEffectEvent(onEvent);

  useEffect(() => {
    const onMessage = ({ source, origin, data }: MessageEvent<unknown>) => {
      const frame = frameRef.current?.contentWindow;
      // Both are null for a frame that is gone and for a message without a sender: they must not count as equal.
      if (!frame || source !== frame || origin !== window.location.origin) return;
      if (isPlayerMessage(data)) notify(data.data);
    };
    window.addEventListener("message", onMessage);
    return () => window.removeEventListener("message", onMessage);
  }, [frameRef]);
}
