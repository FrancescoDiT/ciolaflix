const EVENTS = ["play", "pause", "seeked", "ended", "timeupdate"] as const;

export type PlayerEvent = {
  event: (typeof EVENTS)[number];
  /** Times are in seconds. */
  currentTime: number;
  duration: number;
  /** Video id reported by the player. It may be the provider's own id. */
  video_id: number;
};

const isRecord = (value: unknown): value is Record<string, unknown> => typeof value === "object" && value !== null;

function parsePositiveInt(value: unknown): number | null {
  if (typeof value === "number") return Number.isSafeInteger(value) && value > 0 ? value : null;
  if (typeof value === "string" && /^\d+$/.test(value)) {
    const parsed = Number(value);
    return Number.isSafeInteger(parsed) && parsed > 0 ? parsed : null;
  }
  return null;
}

/** Written by hand: a validation library would weigh on every title page only for this. */
export function parsePlayerEvent(message: unknown): PlayerEvent | null {
  if (!isRecord(message) || message.type !== "PLAYER_EVENT") return null;
  const payload = isRecord(message.data) ? message.data : isRecord(message.event) ? message.event : null;
  if (!payload) return null;
  const { event, currentTime, duration, video_id: rawId } = payload;
  const videoId = parsePositiveInt(rawId);
  if (
    !EVENTS.some((known) => known === event) ||
    !Number.isFinite(currentTime) ||
    Number(currentTime) < 0 ||
    !Number.isFinite(duration) ||
    Number(duration) <= 0 ||
    videoId === null
  ) {
    return null;
  }
  return { event: event as PlayerEvent["event"], currentTime: Number(currentTime), duration: Number(duration), video_id: videoId };
}
