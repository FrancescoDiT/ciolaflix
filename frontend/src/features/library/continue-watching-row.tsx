"use client";

import { useQuery } from "@tanstack/react-query";
import { useLocale, useTranslations } from "next-intl";
import { useEffect } from "react";
import { MediaRow } from "@/components/media/media-row";
import { useStreamingOrigin } from "@/components/providers";
import { RowSkeleton } from "@/components/media/skeletons";
import { useSession } from "@/features/session/use-session";
import { api } from "@/lib/api/browser";
import { unwrap } from "@/lib/api/errors";
import type { AppLocale, ProgressPage } from "@/lib/api/types";
import { queryKeys } from "@/lib/query-keys";
import { ProgressCard } from "./progress-card";
import { rememberProgress } from "./progress-hint";
import { useWithoutRemoved } from "./removed-progress";

/**
 * Only for users with a session and something to resume. If the list does not load, the home page stays as it is.
 * `isExpected`: this browser had something to resume last time, so the place is kept while the list arrives.
 */
export function ContinueWatchingRow({ isExpected }: { isExpected: boolean }) {
  const t = useTranslations("home");
  const { status } = useSession();
  const { data, isError } = useResumable();
  const hasItems = status === "guest" ? false : data && data.items.length > 0;

  useEffect(() => {
    if (hasItems !== undefined) rememberProgress(hasItems);
  }, [hasItems]);

  if (!data || !hasItems) {
    const isPending = hasItems === undefined && status !== "error" && !isError;
    return isExpected && isPending ? <RowSkeleton isWide /> : null;
  }
  return (
    <MediaRow isWide title={t("continueWatching")} seeAllHref="/profile?tab=progress">
      {data.items.map((item) => (
        <ProgressCard key={`${item.media.mediaType}-${item.media.tmdbId}`} item={item} />
      ))}
    </MediaRow>
  );
}

/** The profile has the whole list. Together with it, this one is refreshed after watching something. */
function useResumable() {
  const locale = useLocale();
  const session = useSession();
  const canPlay = useStreamingOrigin() !== null;
  return useQuery({
    queryKey: queryKeys.resumable(locale),
    queryFn: () => getResumable(locale, canPlay),
    select: useWithoutRemoved(),
    enabled: session.status === "user",
  });
}

/** Without an external player, leaves out the shows whose next episode has yet to start: there is nothing to continue. */
async function getResumable(locale: AppLocale, canPlay: boolean): Promise<ProgressPage> {
  const page = await unwrap(api.GET("/me/progress", { params: { query: { locale, page: 1 } } }));
  if (canPlay) return page;
  return { ...page, items: page.items.filter(({ progress }) => progress.status !== "next_up") };
}
