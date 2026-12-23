import type { PlaybackSource } from "@/lib/api/types";

export type PlayableSource = { kind: "hls" | "mp4"; url: string };

/** The file to play, or null. Only the operator's own files can be played: any other kind counts as no video. */
export function playableSource({ kind, url }: PlaybackSource): PlayableSource | null {
  return (kind === "hls" || kind === "mp4") && url ? { kind, url } : null;
}
