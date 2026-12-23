import type { PlayerEvent, PlayerMessage } from "./player-message";

/** Tells the page around the frame what the video is doing. Outside a frame there is nobody to tell. */
export function sendPlayerEvent(event: PlayerEvent["event"], video: HTMLVideoElement, videoId: number) {
  if (window.parent === window) return;
  const { currentTime, duration } = video;
  // The duration is not a number until it is known, and infinite for a live stream.
  if (!Number.isFinite(currentTime) || !Number.isFinite(duration) || duration <= 0) return;
  const message: PlayerMessage = { type: "PLAYER_EVENT", data: { event, currentTime, duration, video_id: videoId } };
  window.parent.postMessage(message, window.location.origin);
}
