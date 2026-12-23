import type { PlaybackSource } from "@/lib/api/types";
import { streamingOrigin } from "@/lib/csp";

export type PlayableSource = { kind: "hls" | "mp4"; url: string };

/** The file to play, or null. Only the operator's own files can be played: any other kind counts as no video. */
export function playableSource({ kind, url }: PlaybackSource): PlayableSource | null {
  return (kind === "hls" || kind === "mp4") && url ? { kind, url } : null;
}

/** Whether a title can be played: always with an external player configured, otherwise only with a local file. */
export function canPlaySource(source: PlaybackSource | null): boolean {
  return streamingOrigin() !== null || (source !== null && playableSource(source) !== null);
}
