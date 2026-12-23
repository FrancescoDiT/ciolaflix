"use client";

import type { LucideIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import type { ReactNode } from "react";
import { EmptyState } from "@/components/feedback/empty-state";
import { ErrorState } from "@/components/feedback/error-state";
import { MediaGrid } from "@/components/media/media-grid";
import { Pagination } from "@/components/media/pagination";
import { GridSkeleton } from "@/components/media/skeletons";
import { Button } from "@/components/ui/button";
import { Link } from "@/i18n/navigation";

type LibraryTabProps<Item> = {
  query: {
    data?: { items: Item[]; totalPages: number };
    isError: boolean;
    isPlaceholderData: boolean;
    refetch: () => unknown;
  };
  page: number;
  onPageChange: (page: number) => void;
  empty: { icon: LucideIcon; title: string; text: string };
  renderItem: (item: Item) => ReactNode;
};

/** Stati comuni alle tre liste del profilo: caricamento, errore, vuoto e pagine. */
export function LibraryTab<Item>({ query, page, onPageChange, empty, renderItem }: LibraryTabProps<Item>) {
  const t = useTranslations("profile");
  if (!query.data) return query.isError ? <ErrorState onRetry={() => void query.refetch()} /> : <GridSkeleton />;

  const { items, totalPages } = query.data;
  if (items.length === 0 && page === 1) {
    return (
      <EmptyState
        {...empty}
        action={
          <Button asChild variant="outline">
            <Link href="/movies">{t("browse")}</Link>
          </Button>
        }
      />
    );
  }
  return (
    <div aria-busy={query.isPlaceholderData}>
      <MediaGrid>{items.map(renderItem)}</MediaGrid>
      {/* Togliere l'ultimo titolo di una pagina la svuota: si può sempre tornare indietro. */}
      <Pagination page={page} totalPages={Math.max(totalPages, page)} onChange={onPageChange} />
    </div>
  );
}
