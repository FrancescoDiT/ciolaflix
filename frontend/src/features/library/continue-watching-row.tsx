"use client";

import { useTranslations } from "next-intl";
import { MediaRow } from "@/components/media/media-row";
import { ProgressCard } from "./progress-card";
import { useProgressList } from "./use-progress";

/** Solo per chi ha una sessione e qualcosa da riprendere. Se l'elenco non si carica, la home resta com'è. */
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
