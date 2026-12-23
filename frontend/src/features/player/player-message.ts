const EVENTS = ["play", "pause", "seeked", "ended", "timeupdate"] as const;

export type PlayerEvent = {
  event: (typeof EVENTS)[number];
  /** Times are in seconds. */
  currentTime: number;
  duration: number;
  /** TMDB id of the movie or TV show. */
  video_id: number;
};

/** What a player page tells the page around it. */
export type PlayerMessage = { type: "PLAYER_EVENT"; data: PlayerEvent };

const isRecord = (value: unknown): value is Record<string, unknown> => typeof value === "object" && value !== null;

/** Written by hand: a validation library would weigh on every title page only for this. */
export function isPlayerMessage(message: unknown): message is PlayerMessage {
  if (!isRecord(message) || message.type !== "PLAYER_EVENT" || !isRecord(message.data)) return false;
  const { event, currentTime, duration, video_id: id } = message.data;
  return (
    EVENTS.some((known) => known === event) &&
    Number.isFinite(currentTime) &&
    Number(currentTime) >= 0 &&
    Number.isFinite(duration) &&
    Number(duration) > 0 &&
    Number.isSafeInteger(id) &&
    Number(id) > 0
  );
}
