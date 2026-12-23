"use client";

import { useTranslations } from "next-intl";
import { MediaRow } from "@/components/media/media-row";
import { ProgressCard } from "./progress-card";
import { useProgressList } from "./use-progress";

/** Only for users with a session and something to resume. If the list does not load, the home page stays as it is. */
export function ContinueWatchingRow() {
  const t = useTranslations("home");
  const { data } = useProgressList(1);
  if (!data?.items.length) return null;
  return (
    <MediaRow title={t("continueWatching")} seeAllHref="/profile?tab=progress">
      {data.items.map((item) => (
        <ProgressCard key={`${item.media.mediaType}-${item.media.tmdbId}`} item={item} />
      ))}
    </MediaRow>
  );
}
