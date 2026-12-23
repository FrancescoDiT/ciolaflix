"use client";

import { useQuery } from "@tanstack/react-query";
import { useLocale, useTranslations } from "next-intl";
import { useEffect, useRef, useState } from "react";
import { ErrorState } from "@/components/feedback/error-state";
import { MediaCard } from "@/components/media/media-card";
import { MediaRow } from "@/components/media/media-row";
import { CardSkeleton } from "@/components/media/skeletons";
import { api } from "@/lib/api/browser";
import { unwrap } from "@/lib/api/errors";
import type { Genre, MediaType } from "@/lib/api/types";
import { queryKeys } from "@/lib/query-keys";

/** How far below the screen a row starts loading. */
const LOAD_MARGIN = "600px";
const SKELETONS = 8;

/**
 * Titles of a genre, loaded by the browser when the row gets close to the screen: a page has almost twenty of them. Name and
 * link come from the server. As in the first version, a genre without titles is not shown.
 */
export function GenreRow({ genre, mediaType, href }: { genre: Genre; mediaType: MediaType; href: string }) {
  const t = useTranslations("catalog");
  const locale = useLocale();
  const ref = useRef<HTMLDivElement>(null);
  const [isNear, setIsNear] = useState(false);

  useEffect(() => {
    if (!ref.current) return;
    const observer = new IntersectionObserver(([entry]) => {
      if (!entry?.isIntersecting) return;
      setIsNear(true);
      observer.disconnect();
    }, { rootMargin: LOAD_MARGIN });
    observer.observe(ref.current);
    return () => observer.disconnect();
  }, []);

  const { data, isError, refetch } = useQuery({
    queryKey: queryKeys.genre(locale, mediaType, genre.id),
    queryFn: () => unwrap(api.GET("/catalog/discover", { params: { query: { locale, mediaType, genreId: genre.id, page: 1 } } })),
    enabled: isNear,
    staleTime: Infinity,
  });

  const retry = () => {
    // The button goes away with the message: without this the keyboard would start again from the top of the page.
    ref.current?.focus({ preventScroll: true });
    void refetch();
  };

  if (data?.items.length === 0) return null;
  return (
    <div ref={ref} tabIndex={-1} aria-busy={!data && !isError} className="outline-none">
      {isError ? (
        <div className="page-gutter">
          <ErrorState title={t("genreError", { genre: genre.name })} onRetry={retry} />
        </div>
      ) : (
        <MediaRow title={genre.name} seeAllHref={href}>
          {data
            ? data.items.map((media) => <MediaCard key={media.tmdbId} media={media} />)
            : Array.from({ length: SKELETONS }, (_, index) => <CardSkeleton key={index} />)}
        </MediaRow>
      )}
    </div>
  );
}
