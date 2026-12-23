import type { ComponentProps } from "react";
import { getTranslations } from "next-intl/server";
import { loadPlayback } from "@/features/detail/load";
import { firstEpisode } from "@/features/detail/seasons";
import type { WatchCta } from "@/features/detail/watch-cta";
import { playableSource } from "@/features/player/playable-source";
import { streamingOrigin } from "@/lib/csp";
import { orNull } from "@/lib/api/errors";
import { getMovie, getTrending, getTvShow } from "@/lib/api/server";
import type { AppLocale, MediaPage, MediaSummary, MediaType } from "@/lib/api/types";
import { formatRuntime, visibleSeasons } from "@/lib/media-format";

const FEATURED = 5;
/** With fewer titles than this, on a wide screen, the row would be half empty. */
const MIN_OTHERS = 8;

export type Featured = {
  media: MediaSummary;
  /** Running time of a movie or number of seasons of a show, if known. */
  length: string | null;
  /** What the play button needs, or null when there is no video. */
  watch: Omit<ComponentProps<typeof WatchCta>, "media"> | null;
};

/** The first trending titles that have an image. */
export const featuredOf = ({ items }: MediaPage): MediaSummary[] => items.filter(({ backdropPath }) => backdropPath).slice(0, FEATURED);

const keyOf = ({ mediaType, tmdbId }: MediaSummary) => `${mediaType}-${tmdbId}`;

/** For the rows under the featured titles: without them, as long as enough others remain. */
export async function getOtherTrending(locale: AppLocale, mediaType?: MediaType): Promise<MediaPage> {
  const all = getTrending(locale);
  const [page, withFeatured] = await Promise.all([mediaType ? getTrending(locale, mediaType) : all, orNull(all)]);
  const featured = withFeatured ? featuredOf(withFeatured).map(keyOf) : [];
  const others = page.items.filter((media) => !featured.includes(keyOf(media)));
  return others.length < MIN_OTHERS ? page : { ...page, items: others };
}

/** What the list of titles does not say. Any of it can be missing: the title is shown all the same. */
export async function loadFeatured(locale: AppLocale, media: MediaSummary): Promise<Featured> {
  const isExternal = streamingOrigin() !== null;
  if (media.mediaType === "movie") {
    const [movie, source] = await Promise.all([
      orNull(getMovie(locale, media.tmdbId)),
      isExternal ? null : loadPlayback(media, null),
    ]);
    return {
      media,
      length: formatRuntime(movie?.runtimeMinutes),
      watch: isExternal ? { kind: null } : source && playableSource(source) ? { kind: source.kind } : null,
    };
  }

  const [t, show] = await Promise.all([getTranslations("detail"), orNull(getTvShow(locale, media.tmdbId))]);
  const seasons = visibleSeasons(show?.seasons ?? []);
  const first = firstEpisode(seasons, null, new Date().toISOString().slice(0, 10));
  const source = isExternal || !first ? null : await loadPlayback(media, first);
  const canWatch = first !== null && (isExternal || (source !== null && playableSource(source) !== null));
  return {
    media,
    length: seasons.length > 0 ? t("seasonsOnly", { seasons: seasons.length }) : null,
    watch: canWatch ? { kind: isExternal ? null : (source?.kind ?? null), show: { firstEpisode: first, seasons, season: null } } : null,
  };
}
