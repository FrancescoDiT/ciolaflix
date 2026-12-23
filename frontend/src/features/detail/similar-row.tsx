import { useTranslations } from "next-intl";
import { MediaCard } from "@/components/media/media-card";
import { MediaRow } from "@/components/media/media-row";
import type { MediaSummary } from "@/lib/api/types";

export function SimilarRow({ items }: { items: MediaSummary[] }) {
  const t = useTranslations("detail");
  if (items.length === 0) return null;
  return (
    <MediaRow title={t("similar")}>
      {items.map((media) => (
        <MediaCard key={media.tmdbId} media={media} />
      ))}
    </MediaRow>
  );
}
