import { FilmIcon } from "lucide-react";
import { getTranslations } from "next-intl/server";
import type { ReactNode } from "react";
import { EmptyState } from "@/components/feedback/empty-state";
import { ServerErrorState } from "@/components/feedback/error-state";
import { MediaCard } from "@/components/media/media-card";
import { MediaGrid } from "@/components/media/media-grid";
import { Pagination } from "@/components/media/pagination";
import { Button } from "@/components/ui/button";
import { Link } from "@/i18n/navigation";
import { ApiError } from "@/lib/api/errors";
import type { MediaPage } from "@/lib/api/types";
import { MAX_PAGE } from "@/lib/params";

type MediaGridSectionProps = {
  load: () => Promise<MediaPage>;
  hrefFor: (page: number) => string;
  /** Mostrato quando non c'è alcun risultato, neppure nella prima pagina. */
  empty?: ReactNode;
  summary?: (totalItems: number) => string;
};

export async function MediaGridSection({ load, hrefFor, empty, summary }: MediaGridSectionProps) {
  const result = await load().catch((error: unknown) => {
    if (error instanceof ApiError) return null;
    throw error;
  });
  if (!result) return <ServerErrorState />;

  if (result.items.length === 0) {
    if (result.page === 1 && empty) return empty;
    const t = await getTranslations("catalog");
    return (
      <EmptyState
        icon={FilmIcon}
        title={t("emptyTitle")}
        text={t("emptyText")}
        action={
          <Button asChild variant="outline">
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
        {result.items.map((media) => (
          <MediaCard key={`${media.mediaType}-${media.tmdbId}`} media={media} />
        ))}
      </MediaGrid>
      <Pagination page={result.page} totalPages={Math.min(result.totalPages, MAX_PAGE)} hrefFor={hrefFor} />
    </>
  );
}
