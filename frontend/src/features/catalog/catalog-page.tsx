import { CompassIcon } from "lucide-react";
import type { Metadata } from "next";
import { getLocale, getTranslations } from "next-intl/server";
import { Suspense } from "react";
import { EmptyState } from "@/components/feedback/empty-state";
import { PageHeader } from "@/components/layout/page-header";
import { GridSkeleton, RowSkeleton } from "@/components/media/skeletons";
import { ApiError } from "@/lib/api/errors";
import { discover, getCollection, getGenres } from "@/lib/api/server";
import type { CollectionName, Genre, MediaType } from "@/lib/api/types";
import { firstParam, pageParam, positiveInt } from "@/lib/params";
import { GenreFilter } from "./genre-filter";
import { MediaGridSection } from "./media-grid-section";
import { MediaRowSection } from "./media-row-section";

export type CatalogSearchParams = Record<string, string | string[] | undefined>;

const COLLECTIONS = {
  latest: { movie: "moviesLatest", tv: "tvLatest" },
  "top-rated": { movie: "moviesTopRated", tv: "tvTopRated" },
  popular: { movie: "moviesPopular", tv: "tvPopular" },
} as const satisfies Record<CollectionName, Record<MediaType, string>>;

const COLLECTION_NAMES = Object.keys(COLLECTIONS) as CollectionName[];
const PATHS = { movie: "/movies", tv: "/tv" } as const;

/** I filtri sono un aiuto: se i generi non arrivano, la pagina funziona lo stesso. */
async function loadGenres(mediaType: MediaType): Promise<Genre[] | null> {
  try {
    return await getGenres(await getLocale(), mediaType);
  } catch (error) {
    if (error instanceof ApiError) return null;
    throw error;
  }
}

function parseFilters(searchParams: CatalogSearchParams) {
  return {
    hasGenre: firstParam(searchParams.genre) !== undefined,
    genreId: positiveInt(searchParams.genre),
    collection: COLLECTION_NAMES.find((name) => name === firstParam(searchParams.collection)),
    page: pageParam(searchParams.page),
  };
}

export async function catalogMetadata(mediaType: MediaType, searchParams: CatalogSearchParams): Promise<Metadata> {
  const t = await getTranslations("catalog");
  const { genreId, collection } = parseFilters(searchParams);
  const section = t(mediaType === "movie" ? "moviesTitle" : "tvTitle");
  const genre = genreId ? (await loadGenres(mediaType))?.find(({ id }) => id === genreId) : undefined;
  if (genre) return { title: `${genre.name}, ${section}` };
  return { title: collection ? t(COLLECTIONS[collection][mediaType]) : section };
}

export async function CatalogPage({ mediaType, searchParams }: { mediaType: MediaType; searchParams: CatalogSearchParams }) {
  const [t, locale, genres] = await Promise.all([getTranslations("catalog"), getLocale(), loadGenres(mediaType)]);
  const { hasGenre, genreId, collection, page } = parseFilters(searchParams);
  const basePath = PATHS[mediaType];
  const section = t(mediaType === "movie" ? "moviesTitle" : "tvTitle");
  const genre = genres?.find(({ id }) => id === genreId);
  // Senza l'elenco dei generi non si può dire che uno sia sbagliato: si prova comunque.
  const isUnknownGenre = hasGenre && (genreId === undefined || (genres !== null && !genre));

  const header = (title: string, intro?: string) => (
    <PageHeader title={title} intro={intro}>
      {genres ? <GenreFilter genres={genres} basePath={basePath} selected={hasGenre ? (genreId ?? 0) : undefined} /> : null}
    </PageHeader>
  );

  if (isUnknownGenre) {
    return (
      <>
        {header(section)}
        <EmptyState icon={CompassIcon} title={t("unknownGenreTitle")} text={t("unknownGenreText")} />
      </>
    );
  }

  if (genreId !== undefined || collection) {
    const filter = genreId === undefined ? `collection=${collection}` : `genre=${genreId}`;
    const load = () =>
      genreId === undefined
        ? getCollection(locale, mediaType, collection ?? "popular", page)
        : discover(locale, mediaType, genreId, page);
    return (
      <>
        {header(genre?.name ?? (collection ? t(COLLECTIONS[collection][mediaType]) : section))}
        <div className="page-gutter">
          <Suspense key={`${filter}-${page}`} fallback={<GridSkeleton />}>
            <MediaGridSection load={load} hrefFor={(target) => `${basePath}?${filter}&page=${target}`} />
          </Suspense>
        </div>
      </>
    );
  }

  return (
    <>
      {header(section, t(mediaType === "movie" ? "moviesIntro" : "tvIntro"))}
      <div className="space-y-12">
        {COLLECTION_NAMES.map((name) => (
          <Suspense key={name} fallback={<RowSkeleton />}>
            <MediaRowSection
              title={t(COLLECTIONS[name][mediaType])}
              seeAllHref={`${basePath}?collection=${name}`}
              load={() => getCollection(locale, mediaType, name)}
            />
          </Suspense>
        ))}
      </div>
    </>
  );
}
