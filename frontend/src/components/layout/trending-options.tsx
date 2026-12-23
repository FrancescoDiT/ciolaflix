"use client";

import { useQuery } from "@tanstack/react-query";
import { cn } from "cn";
import { useLocale, useTranslations } from "next-intl";
import { useId } from "react";
import { TmdbImage } from "@/components/media/tmdb-image";
import { CommandItem } from "@/components/ui/command";
import { Skeleton } from "@/components/ui/skeleton";
import { api } from "@/lib/api/browser";
import { unwrap } from "@/lib/api/errors";
import type { MediaSummary } from "@/lib/api/types";
import { queryKeys } from "@/lib/query-keys";

/** One row, or two on phones. */
const COUNT = 6;

/** The first titles of the week. They are asked for when the search opens, and then kept until the page is loaded again. */
export function useTrending() {
  const locale = useLocale();
  const { data, isPending } = useQuery({
    queryKey: queryKeys.trending(locale),
    queryFn: ({ signal }) => unwrap(api.GET("/catalog/trending", { params: { query: { locale } }, signal })),
    staleTime: Infinity,
    gcTime: Infinity,
    // The search also works without them: no second attempt.
    retry: false,
  });
  return { trending: data?.items.slice(0, COUNT) ?? [], isPending };
}

type TrendingOptionsProps = { titles: MediaSummary[]; isPending: boolean; onSelect: (media: MediaSummary) => void };

/** Posters side by side. The one that is selected shows its plates, like the cards of the site. */
export function TrendingOptions({ titles, isPending, onSelect }: TrendingOptionsProps) {
  const t = useTranslations();
  const headingId = useId();
  return (
    <div role="group" aria-labelledby={headingId} className="p-3">
      {/* Hidden here and read as the name of the group: only options and groups can be inside a list of options. */}
      <div id={headingId} aria-hidden="true" className="mb-3 font-semibold">
        {t("home.trendingAll")}
      </div>
      <div className="isolate grid grid-cols-3 gap-x-3.5 gap-y-3 sm:grid-cols-6">
        {isPending
          ? Array.from({ length: COUNT }, (_, index) => (
              <div key={index} aria-hidden="true">
                <Skeleton className="aspect-2/3" />
                <div className="mt-2 h-10" />
              </div>
            ))
          : titles.map((media) => (
              <CommandItem
                key={`${media.mediaType}-${media.tmdbId}`}
                value={`${media.mediaType}-${media.tmdbId}`}
                onSelect={() => onSelect(media)}
                className="flex-col items-stretch gap-2 p-0 text-sm data-[selected=true]:bg-transparent data-[selected=true]:text-foreground"
              >
                <span
                  className={cn(
                    "plates aspect-2/3 [--radius-art:var(--radius-md)] group-data-[selected=true]/item:[--lift:1]",
                    media.mediaType === "movie" ? "[--plate:var(--color-film)]" : "[--plate:var(--color-show)]",
                  )}
                >
                  <span className="absolute inset-0 overflow-hidden rounded-md">
                    <TmdbImage path={media.posterPath} kind="poster" sizes="(min-width: 640px) 100px, 30vw" />
                  </span>
                </span>
                <span className="line-clamp-2 min-h-10 leading-5 font-semibold group-data-[selected=true]/item:underline">
                  {media.title}
                </span>
                <span className="sr-only">{`, ${t(`media.${media.mediaType}`)}`}</span>
              </CommandItem>
            ))}
      </div>
    </div>
  );
}
