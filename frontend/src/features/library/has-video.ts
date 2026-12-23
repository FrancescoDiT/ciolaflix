import { playableSource } from "@/features/player/playable-source";
import { api } from "@/lib/api/browser";
import { orNull, unwrap } from "@/lib/api/errors";
import type { EpisodeRef } from "@/lib/api/types";

/** Whether an episode can be played. When the server cannot say it counts as yes: the player tries anyway. */
export async function hasVideo(tmdbId: number, { seasonNumber, episodeNumber }: EpisodeRef): Promise<boolean> {
  const source = await orNull(
    unwrap(
      api.GET("/playback/{mediaType}/{tmdbId}", {
        params: { path: { mediaType: "tv", tmdbId }, query: { seasonNumber, episodeNumber } },
      }),
    ),
  );
  return source === null || playableSource(source) !== null;
}
