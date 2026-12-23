import type { Metadata } from "next";
import { getLocale, getTranslations } from "next-intl/server";
import { Suspense, type ReactNode } from "react";
import { EmptyState } from "@/components/feedback/empty-state";
import { PageHeader } from "@/components/layout/page-header";
import { SearchField } from "@/components/layout/search-field";
import { MediaCard } from "@/components/media/media-card";
import { MediaRow } from "@/components/media/media-row";
import { GridSkeleton, RowSkeleton } from "@/components/media/skeletons";
import { MediaGridSection } from "@/features/catalog/media-grid-section";
import { orNull } from "@/lib/api/errors";
import { getTrending, searchCatalog } from "@/lib/api/server";
import { firstParam, MAX_QUERY_LENGTH, pageParam } from "@/lib/params";

type Props = PageProps<"/[locale]/search">;

async function readQuery(searchParams: Props["searchParams"]) {
  const params = await searchParams;
  return { query: (firstParam(params.q) ?? "").trim().slice(0, MAX_QUERY_LENGTH), page: pageParam(params.page) };
}

export async function generateMetadata({ searchParams }: Props): Promise<Metadata> {
  const [t, { query }] = await Promise.all([getTranslations("search"), readQuery(searchParams)]);
  return { title: query ? t("searchedFor", { query }) : t("title") };
}

/** Something to choose from before a search, as in the search dialog, and after one that finds nothing. */
async function Trending({ fallback = null }: { fallback?: ReactNode }) {
  const [t, locale] = await Promise.all([getTranslations("home"), getLocale()]);
  const trending = await orNull(getTrending(locale));
  if (!trending?.items.length) return fallback;
  return (
    <MediaRow title={t("trendingAll")}>
      {trending.items.map((media) => (
        <MediaCard key={`${media.mediaType}-${media.tmdbId}`} media={media} />
      ))}
    </MediaRow>
  );
}

async function Results({ query, page }: { query: string; page: number }) {
  const [t, locale] = await Promise.all([getTranslations("search"), getLocale()]);
  return (
    <MediaGridSection
      load={() => searchCatalog(locale, query, page)}
      hrefFor={(target) => `/search?${new URLSearchParams({ q: query, page: String(target) })}`}
      summary={(count) => t("count", { count })}
      empty={
        <>
          <EmptyState figure="search" title={t("count", { count: 0 })} text={t("emptyText")} />
          <div className="-mx-gutter mt-12">
            <Suspense fallback={<RowSkeleton />}>
              <Trending />
            </Suspense>
          </div>
        </>
      }
      errorTitle={t("unavailable")}
    />
  );
}

export default async function SearchPage({ searchParams }: Props) {
  const [t, { query, page }] = await Promise.all([getTranslations("search"), readQuery(searchParams)]);
  return (
    <>
      {query ? (
        <PageHeader isCompact title={t("searchedFor", { query })}>
          <SearchField defaultValue={query} className="mt-5 max-w-xl split:short:mt-0" />
        </PageHeader>
      ) : (
        <PageHeader title={t("title")}>
          <SearchField className="mt-7 max-w-xl" />
        </PageHeader>
      )}
      {query ? (
        <div className="page-gutter">
          <Suspense key={`${query}-${page}`} fallback={<GridSkeleton hasSummary />}>
            <Results query={query} page={page} />
          </Suspense>
        </div>
      ) : (
        <Suspense fallback={<RowSkeleton />}>
          <Trending
            fallback={
              <div className="page-gutter">
                <EmptyState figure="search" title={t("startTitle")} text={t("startText")} />
              </div>
            }
          />
        </Suspense>
      )}
    </>
  );
}
