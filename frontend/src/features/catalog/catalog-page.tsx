import type { Metadata } from "next";
import { getLocale, getTranslations } from "next-intl/server";
import { Suspense } from "react";
import { EmptyState } from "@/components/feedback/empty-state";
import { PageHeader } from "@/components/layout/page-header";
import { GridSkeleton, RowSkeleton } from "@/components/media/skeletons";
import { discover, getCollection } from "@/lib/api/server";
import type { CollectionName, MediaType } from "@/lib/api/types";
import { CATALOG_PATHS } from "@/lib/media-href";
import { firstParam, pageParam, positiveInt } from "@/lib/params";
import { GenreFilter } from "./genre-filter";
import { GenreRow } from "./genre-row";
import { loadGenres } from "./load-genres";
import { MediaGridSection } from "./media-grid-section";
import { MediaRowSection } from "./media-row-section";

export type CatalogSearchParams = Record<string, string | string[] | undefined>;

const COLLECTIONS = {
  latest: { movie: "moviesLatest", tv: "tvLatest" },
  "top-rated": { movie: "moviesTopRated", tv: "tvTopRated" },
  popular: { movie: "moviesPopular", tv: "tvPopular" },
} as const satisfies Record<CollectionName, Record<MediaType, string>>;

const COLLECTION_NAMES = Object.keys(COLLECTIONS) as CollectionName[];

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
  const genre = genreId ? (await loadGenres(await getLocale(), mediaType))?.find(({ id }) => id === genreId) : undefined;
  if (genre) return { title: `${genre.name}, ${section}` };
  return { title: collection ? t(COLLECTIONS[collection][mediaType]) : section };
}

export async function CatalogPage({ mediaType, searchParams }: { mediaType: MediaType; searchParams: CatalogSearchParams }) {
  const [t, locale] = await Promise.all([getTranslations("catalog"), getLocale()]);
  const genres = await loadGenres(locale, mediaType);
  const { hasGenre, genreId, collection, page } = parseFilters(searchParams);
  const basePath = CATALOG_PATHS[mediaType];
  const section = t(mediaType === "movie" ? "moviesTitle" : "tvTitle");
  const genre = genres?.find(({ id }) => id === genreId);
  // Without the genre list there is no telling whether one is wrong: try it anyway.
  const isUnknownGenre = hasGenre && (genreId === undefined || (genres !== null && !genre));

  // No genre has the number 0: a collection and an unknown genre have no link of their own.
  const selected = hasGenre || collection ? (genreId ?? 0) : undefined;
  const header = (title: string, intro?: string) => (
    <PageHeader title={title} intro={intro} mediaType={mediaType}>
      {genres ? <GenreFilter genres={genres} basePath={basePath} selected={selected} /> : null}
    </PageHeader>
  );

  if (isUnknownGenre) {
    return (
      <>
        {header(section)}
        <div className="page-gutter pt-10">
          <EmptyState figure="search" title={t("unknownGenreTitle")} text={t("unknownGenreText")} />
        </div>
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
        <div className="page-gutter pt-10">
          <Suspense key={`${filter}-${page}`} fallback={<GridSkeleton />}>
            <MediaGridSection
              load={load}
              hrefFor={(target) => `${basePath}?${filter}&page=${target}`}
              empty={<EmptyState figure="play" title={t("noTitles")} text={t("noTitlesText")} />}
            />
          </Suspense>
        </div>
      </>
    );
  }

  return (
    <>
      {header(section, t(mediaType === "movie" ? "moviesIntro" : "tvIntro"))}
      <div className="space-y-12 pt-10">
        {COLLECTION_NAMES.map((name) => (
          <Suspense key={name} fallback={<RowSkeleton />}>
            <MediaRowSection
              title={t(COLLECTIONS[name][mediaType])}
              seeAllHref={`${basePath}?collection=${name}`}
              load={() => getCollection(locale, mediaType, name)}
            />
          </Suspense>
        ))}
        {genres?.map((item) => (
          <GenreRow key={item.id} genre={item} mediaType={mediaType} href={`${basePath}?genre=${item.id}`} />
        ))}
      </div>
    </>
  );
}
