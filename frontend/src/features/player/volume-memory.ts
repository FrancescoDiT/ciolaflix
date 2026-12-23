const KEY = "ciolaflix-volume";

/** Every episode has a new player page: the volume chosen before comes back. Without storage it starts from the top. */
export function restoreVolume(video: HTMLVideoElement) {
  try {
    const { volume, isMuted } = JSON.parse(localStorage.getItem(KEY) ?? "{}") as { volume?: unknown; isMuted?: unknown };
    if (typeof volume === "number" && volume >= 0 && volume <= 1) video.volume = volume;
    video.muted = isMuted === true;
  } catch {
    // Storage denied or changed by hand.
  }
}

export function rememberVolume({ volume, muted }: HTMLVideoElement) {
  try {
    localStorage.setItem(KEY, JSON.stringify({ volume, isMuted: muted }));
  } catch {
    // Storage denied or full.
  }
}
