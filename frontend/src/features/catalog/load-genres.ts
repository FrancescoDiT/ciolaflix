import { getTranslations } from "next-intl/server";
import { orNull } from "@/lib/api/errors";
import { getGenres } from "@/lib/api/server";
import type { AppLocale, Genre, MediaType } from "@/lib/api/types";
import { genreName, orderGenres } from "@/lib/media-format";

/** In the site's order and with its names. Genres are an aid: if they do not arrive, the page works all the same. */
export async function loadGenres(locale: AppLocale, mediaType: MediaType): Promise<Genre[] | null> {
  const [t, genres] = await Promise.all([getTranslations("genres"), orNull(getGenres(locale, mediaType))]);
  return genres && orderGenres(genres, mediaType).map((genre) => ({ ...genre, name: genreName(genre, t) }));
}
