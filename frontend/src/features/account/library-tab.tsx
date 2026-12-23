"use client";

import { cn } from "cn";
import { useTranslations } from "next-intl";
import { useRef, type ReactNode } from "react";
import { EmptyState } from "@/components/feedback/empty-state";
import { ErrorState } from "@/components/feedback/error-state";
import { MediaGrid } from "@/components/media/media-grid";
import { Pagination } from "@/components/media/pagination";
import { GridSkeleton } from "@/components/media/skeletons";
import type { Figure } from "@/components/react-bits/dot-grid-engine";
import { Button } from "@/components/ui/button";
import { Link } from "@/i18n/navigation";
import { ApiError } from "@/lib/api/errors";

type LibraryTabProps<Item> = {
  query: {
    data?: { items: Item[]; totalPages: number };
    error: unknown;
    isPlaceholderData: boolean;
    refetch: () => unknown;
  };
  page: number;
  onPageChange: (page: number) => void;
  empty: { figure: Figure; title: string; text: string; action: string; href: string };
  renderItem: (item: Item) => ReactNode;
  isWide?: boolean;
};

/** States shared by the three profile lists: loading, error, empty and pages. */
export function LibraryTab<Item>({ query, page, onPageChange, empty, renderItem, isWide }: LibraryTabProps<Item>) {
  const listRef = useRef<HTMLDivElement>(null);
  const t = useTranslations("search");
  if (!query.data) {
    if (!query.error) return <GridSkeleton isWide={isWide} />;
    const isCatalog = query.error instanceof ApiError && query.error.code === "UPSTREAM_UNAVAILABLE";
    return <ErrorState isMain title={isCatalog ? t("unavailable") : undefined} onRetry={() => void query.refetch()} />;
  }

  const { items, totalPages } = query.data;
  if (items.length === 0 && page === 1) {
    return (
      <EmptyState
        figure={empty.figure}
        title={empty.title}
        text={empty.text}
        action={
          <Button asChild>
            <Link href={empty.href}>{empty.action}</Link>
          </Button>
        }
      />
    );
  }
  // The buttons are at the end of the list: without this the new page would start from its last titles.
  const changePage = (target: number) => {
    onPageChange(target);
    listRef.current?.focus({ preventScroll: true });
    listRef.current?.scrollIntoView();
  };
  return (
    <div
      ref={listRef}
      tabIndex={-1}
      aria-busy={query.isPlaceholderData}
      className={cn("scroll-mt-4", query.isPlaceholderData && "opacity-60")}
    >
      <MediaGrid>{items.map(renderItem)}</MediaGrid>
      {/* Removing the last title on a page empties it: going back is always possible. */}
      <Pagination page={page} totalPages={Math.max(totalPages, page)} onChange={changePage} />
    </div>
  );
}
