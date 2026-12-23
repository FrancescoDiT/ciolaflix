import type { Metadata } from "next";
import type { MediaSummary } from "@/lib/api/types";

/** What a search engine or a chat shows of a title page. `kind` is the word for it, used when there is no overview. */
export function titleMetadata(media: MediaSummary, kind: string, title = media.title): Metadata {
  const { mediaType, year, overview, backdropPath, posterPath } = media;
  const description = overview || [kind, year].filter(Boolean).join(", ");
  // Straight from TMDB: its addresses are absolute, and do not depend on where the site is.
  const image = backdropPath ? `w1280${backdropPath}` : posterPath && `w780${posterPath}`;
  return {
    title,
    description,
    openGraph: {
      title,
      description,
      siteName: "Ciolaflix",
      type: mediaType === "movie" ? "video.movie" : "video.tv_show",
      images: image ? [`https://image.tmdb.org/t/p/${image}`] : undefined,
    },
  };
}
