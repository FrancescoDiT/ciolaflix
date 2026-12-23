import { MediaCard } from "@/components/media/media-card";
import { MediaRow } from "@/components/media/media-row";
import { ServerErrorState } from "@/components/feedback/error-state";
import { orNull } from "@/lib/api/errors";
import type { MediaPage } from "@/lib/api/types";

type MediaRowSectionProps = { title: string; seeAllHref?: string; load: () => Promise<MediaPage> };

/** Row loaded by the server. An API error stays inside the section: the others are shown anyway. */
export async function MediaRowSection({ title, seeAllHref, load }: MediaRowSectionProps) {
  const page = await orNull(load());
  if (!page) {
    return (
      <div className="page-gutter">
        <ServerErrorState />
      </div>
    );
  }
  if (page.items.length === 0) return null;
  return (
    <MediaRow title={title} seeAllHref={seeAllHref}>
      {page.items.map((media) => (
        <MediaCard key={`${media.mediaType}-${media.tmdbId}`} media={media} />
      ))}
    </MediaRow>
  );
}
