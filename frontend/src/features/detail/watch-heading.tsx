import { cn } from "cn";
import { ChevronLeftIcon, ChevronRightIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import type { ReactNode } from "react";
import { scriptLeading, titleLanguage } from "@/components/titles/title-language";
import { Button } from "@/components/ui/button";
import { Link } from "@/i18n/navigation";
import type { EpisodeRef, MediaKey } from "@/lib/api/types";
import { episodeLabel } from "@/lib/media-format";
import { playHref } from "@/lib/media-href";

type WatchHeadingProps = {
  media: MediaKey;
  title: string;
  /** Only for a TV show. */
  episode?: { label: string; previous: EpisodeRef | null; next: EpisodeRef | null };
};

/**
 * Title of the page while the player is open, with the way to the episodes before and after. Under a narrow player the panel for
 * the end of an episode takes this place, which is always large enough for it.
 */
export function WatchHeading({ media, title, episode }: WatchHeadingProps) {
  const t = useTranslations("detail");
  return (
    <div
      className={cn(
        "flex flex-col gap-x-6 gap-y-4 pt-5 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between",
        "@max-[30rem]:not-focus-within:group-has-data-[slot=end-panel]/watch:invisible",
        episode?.next && "@max-[30rem]:min-h-42",
      )}
    >
      <div>
        <h1 {...titleLanguage(title)} className="heading-section text-left" style={{ lineHeight: scriptLeading(title) }}>
          {title}
        </h1>
        {episode ? <p className="mt-1 text-lg text-muted-foreground">{episode.label}</p> : null}
      </div>
      {episode && (episode.previous || episode.next) ? (
        <nav aria-label={t("otherEpisodes")} className="flex flex-wrap gap-3">
          {episode.previous ? (
            <EpisodeLink media={media} episode={episode.previous} label={t("previousEpisode", { episode: episodeLabel(episode.previous) })}>
              <ChevronLeftIcon aria-hidden="true" /> {t("previous")}
            </EpisodeLink>
          ) : null}
          {episode.next ? (
            <EpisodeLink media={media} episode={episode.next} label={t("nextEpisode", { episode: episodeLabel(episode.next) })}>
              {t("next")} <ChevronRightIcon aria-hidden="true" />
            </EpisodeLink>
          ) : null}
        </nav>
      ) : null}
    </div>
  );
}

type EpisodeLinkProps = { media: MediaKey; episode: EpisodeRef; label: string; children: ReactNode };

/** It replaces the address: the player stays open, and going back leads out of it. */
function EpisodeLink({ media, episode, label, children }: EpisodeLinkProps) {
  const { seasonNumber, episodeNumber } = episode;
  return (
    <Button asChild variant="outline">
      <Link href={playHref({ ...media, seasonNumber, episodeNumber })} replace scroll={false} aria-label={label}>
        {children}
      </Link>
    </Button>
  );
}
