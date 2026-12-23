import { MediaCard } from "@/components/media/media-card";
import { MediaRow } from "@/components/media/media-row";
import { ServerErrorState } from "@/components/feedback/error-state";
import { ApiError } from "@/lib/api/errors";
import type { MediaPage } from "@/lib/api/types";

type MediaRowSectionProps = { title: string; seeAllHref?: string; load: () => Promise<MediaPage> };

/**
 * Riga caricata dal server. Un errore dell'API resta dentro la sezione: le altre si vedono comunque. Gli altri errori
 * sono difetti del codice e salgono fino a error.tsx.
 */
export async function MediaRowSection({ title, seeAllHref, load }: MediaRowSectionProps) {
  const page = await load().catch((error: unknown) => {
    if (error instanceof ApiError) return null;
    throw error;
  });
  if (!page) return <ServerErrorState />;
  if (page.items.length === 0) return null;
  return (
    <MediaRow title={title} seeAllHref={seeAllHref}>
      {page.items.map((media) => (
        <MediaCard key={`${media.mediaType}-${media.tmdbId}`} media={media} />
      ))}
    </MediaRow>
  );
}
