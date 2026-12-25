"use client";

import { useEffect, useEffectEvent, type RefObject } from "react";
import { useStreamingOrigin } from "@/components/providers";
import { parsePlayerEvent, type PlayerEvent } from "./player-message";

type OriginApi = { from(value: unknown): { isSameOrigin(other: unknown): boolean } };

/** Strict same-origin check using the Origin API when available, with URL fallback rejecting opaque "null" origins. */
function isTrustedOrigin(event: MessageEvent<unknown>, expectedOrigin: string): boolean {
  try {
    if ("Origin" in globalThis) {
      const { Origin } = globalThis as typeof globalThis & { Origin: OriginApi };
      const trusted = Origin.from(expectedOrigin);
      let sender: { isSameOrigin(other: unknown): boolean };
      try {
        sender = Origin.from(event);
      } catch {
        // Synthetic MessageEvent instances created in tests lack an internal browser origin.
        sender = Origin.from(event.origin);
      }
      return sender.isSameOrigin(trusted);
    }
    const candidate = new URL(event.origin);
    const trusted = new URL(expectedOrigin);
    return candidate.origin !== "null" && candidate.origin === trusted.origin;
  } catch {
    return false;
  }
}

/** Listens to the player page in the frame. Messages from anywhere else, or in another form, are ignored. */
export function usePlayerMessages(
  frameRef: RefObject<HTMLIFrameElement | null>,
  onEvent: (event: PlayerEvent) => void,
) {
  const notify = useEffectEvent(onEvent);
  const expectedOrigin = useStreamingOrigin();

  useEffect(() => {
    if (expectedOrigin === null) return undefined;
    const onMessage = (event: MessageEvent<unknown>) => {
      const frame = frameRef.current?.contentWindow;
      // Both are null for a frame that is gone and for a message without a sender: they must not count as equal.
      if (!frame || event.source !== frame || !isTrustedOrigin(event, expectedOrigin)) return;
      const parsed = parsePlayerEvent(event.data);
      if (parsed) notify(parsed);
    };
    window.addEventListener("message", onMessage);
    return () => window.removeEventListener("message", onMessage);
  }, [frameRef, expectedOrigin]);
}
