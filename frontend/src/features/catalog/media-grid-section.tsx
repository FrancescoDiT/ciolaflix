import { getTranslations } from "next-intl/server";
import type { ReactNode } from "react";
import { EmptyState } from "@/components/feedback/empty-state";
import { ServerErrorState } from "@/components/feedback/error-state";
import { MediaCard } from "@/components/media/media-card";
import { MediaGrid } from "@/components/media/media-grid";
import { Pagination } from "@/components/media/pagination";
import { Button } from "@/components/ui/button";
import { Link } from "@/i18n/navigation";
import { orNull } from "@/lib/api/errors";
import type { MediaPage } from "@/lib/api/types";
import { MAX_PAGE } from "@/lib/params";

/** On the widest screens. They are on the page as soon as it opens. */
const FIRST_ROW = 6;

type MediaGridSectionProps = {
  load: () => Promise<MediaPage>;
  hrefFor: (page: number) => string;
  /** Shown when there are no results at all, not even on the first page. */
  empty?: ReactNode;
  summary?: (totalItems: number) => string;
  /** In place of the ordinary one, when the titles do not load. */
  errorTitle?: string;
};

export async function MediaGridSection({ load, hrefFor, empty, summary, errorTitle }: MediaGridSectionProps) {
  const result = await orNull(load());
  if (!result) return <ServerErrorState isMain title={errorTitle} />;

  if (result.items.length === 0) {
    if (result.page === 1 && empty) return empty;
    const t = await getTranslations("catalog");
    return (
      <EmptyState
        figure="play"
        title={t("emptyTitle")}
        text={t("emptyText")}
        action={
          <Button asChild>
            <Link href={hrefFor(1)}>{t("firstPage")}</Link>
          </Button>
        }
      />
    );
  }

  return (
    <>
      {summary ? <p className="mb-6 text-muted-foreground">{summary(result.totalItems)}</p> : null}
      <MediaGrid>
        {result.items.map((media, index) => (
          <MediaCard key={`${media.mediaType}-${media.tmdbId}`} media={media} isEager={index < FIRST_ROW} />
        ))}
      </MediaGrid>
      <Pagination page={result.page} totalPages={Math.min(result.totalPages, MAX_PAGE)} hrefFor={hrefFor} />
    </>
  );
}
