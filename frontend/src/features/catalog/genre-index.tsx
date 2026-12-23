import { cn } from "cn";
import { getLocale, getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import type { MediaType } from "@/lib/api/types";
import { CATALOG_PATHS } from "@/lib/media-href";
import { loadGenres } from "./load-genres";

const SHOWN = 8;

/** The main genres in large letters, at the end of the home page. Without genres there is nothing to show. */
export async function GenreIndex() {
  const [t, locale] = await Promise.all([getTranslations("home"), getLocale()]);
  const [movies, shows] = await Promise.all([loadGenres(locale, "movie"), loadGenres(locale, "tv")]);
  const list = (mediaType: MediaType, title: string, seeAll: string, genres: typeof movies) =>
    genres && genres.length > 0 ? (
      <section aria-labelledby={`genres-${mediaType}`} className="min-w-0 flex-1">
        <h2 id={`genres-${mediaType}`} className="heading-section page-gutter pb-4">
          {title}
        </h2>
        <ul className="border-t-2 border-card">
          {genres.slice(0, SHOWN).map(({ id, name }) => (
            <li key={id} className="overflow-hidden border-b-2 border-card">
              <Link
                href={`${CATALOG_PATHS[mediaType]}?genre=${id}`}
                className={cn(
                  "page-gutter block py-3 font-display text-[clamp(1.5rem,2.8vw,2.4rem)] leading-tight font-extrabold whitespace-nowrap transition-[font-stretch] duration-300 ease-snap [font-stretch:75%] [--wide:105%] focus-visible:-outline-offset-4 focus-visible:[font-stretch:var(--wide)] hover:[font-stretch:var(--wide)] sm:[--wide:125%]",
                  mediaType === "movie" ? "hover:field-film focus-visible:field-film" : "hover:field-show focus-visible:field-show",
                )}
              >
                {name}
              </Link>
            </li>
          ))}
        </ul>
        {/* The page of the section has them all at the top. */}
        {genres.length > SHOWN ? (
          <Link
            href={CATALOG_PATHS[mediaType]}
            className="mx-gutter mt-3 inline-flex min-h-11 items-center rounded-sm font-semibold underline underline-offset-4 hover:no-underline"
          >
            {seeAll}
          </Link>
        ) : null}
      </section>
    ) : null;

  return (
    <div className="flex flex-col gap-y-12 md:flex-row">
      {list("movie", t("movieGenres"), t("allMovieGenres"), movies)}
      {list("tv", t("tvGenres"), t("allTvGenres"), shows)}
    </div>
  );
}
