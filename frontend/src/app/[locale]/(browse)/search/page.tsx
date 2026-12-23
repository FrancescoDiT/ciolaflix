import { SearchIcon, SearchXIcon } from "lucide-react";
import type { Metadata } from "next";
import { getLocale, getTranslations } from "next-intl/server";
import { Suspense } from "react";
import { EmptyState } from "@/components/feedback/empty-state";
import { PageHeader } from "@/components/layout/page-header";
import { SearchField } from "@/components/layout/search-field";
import { GridSkeleton } from "@/components/media/skeletons";
import { MediaGridSection } from "@/features/catalog/media-grid-section";
import { searchCatalog } from "@/lib/api/server";
import { firstParam, pageParam } from "@/lib/params";

const MAX_QUERY_LENGTH = 100;

type Props = PageProps<"/[locale]/search">;

async function readQuery(searchParams: Props["searchParams"]) {
  const params = await searchParams;
  return { query: (firstParam(params.q) ?? "").trim().slice(0, MAX_QUERY_LENGTH), page: pageParam(params.page) };
}

export async function generateMetadata({ searchParams }: Props): Promise<Metadata> {
  const [t, { query }] = await Promise.all([getTranslations("search"), readQuery(searchParams)]);
  return { title: query ? t("resultsFor", { query }) : t("title") };
}

export default async function SearchPage({ searchParams }: Props) {
  const [t, locale, { query, page }] = await Promise.all([
    getTranslations("search"),
    getLocale(),
    readQuery(searchParams),
  ]);
  return (
    <>
      <PageHeader title={query ? t("resultsFor", { query }) : t("title")}>
        <SearchField defaultValue={query} className="mt-7 max-w-xl" />
      </PageHeader>
      <div className="page-gutter">
        {query ? (
          <Suspense key={`${query}-${page}`} fallback={<GridSkeleton />}>
            <MediaGridSection
              load={() => searchCatalog(locale, query, page)}
              hrefFor={(target) => `/search?${new URLSearchParams({ q: query, page: String(target) })}`}
              summary={(count) => t("count", { count })}
              empty={<EmptyState icon={SearchXIcon} title={t("emptyTitle", { query })} text={t("emptyText")} />}
            />
          </Suspense>
        ) : (
          <EmptyState icon={SearchIcon} title={t("startTitle")} text={t("startText")} />
        )}
      </div>
    </>
  );
}
