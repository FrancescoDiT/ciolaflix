import { playableSource } from "@/features/player/playable-source";
import { api } from "@/lib/api/browser";
import { streamingOrigin } from "@/lib/csp";
import { orNull, unwrap } from "@/lib/api/errors";
import type { EpisodeRef } from "@/lib/api/types";

/** Whether an episode can be played. Always yes with an external player configured; when the server cannot say it counts as yes. */
export async function hasVideo(tmdbId: number, { seasonNumber, episodeNumber }: EpisodeRef): Promise<boolean> {
  if (streamingOrigin() !== null) return true;
  const source = await orNull(
    unwrap(
      api.GET("/playback/{mediaType}/{tmdbId}", {
        params: { path: { mediaType: "tv", tmdbId }, query: { seasonNumber, episodeNumber } },
      }),
    ),
  );
  return source === null || playableSource(source) !== null;
}
