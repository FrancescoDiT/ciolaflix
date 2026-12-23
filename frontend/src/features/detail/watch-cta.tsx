"use client";

import { PlayIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import { useProgress } from "@/features/library/use-progress";
import { resumePosition } from "@/features/player/resume";
import type { EpisodeRef } from "@/features/player/use-progress-saver";
import { Link } from "@/i18n/navigation";
import type { MediaKey, PlaybackSource } from "@/lib/api/types";
import { playHref } from "@/lib/media-href";
import { formatClock } from "@/lib/time";

type WatchCtaProps = {
  media: MediaKey;
  /** null quando il server non ha saputo dire che cosa si può riprodurre: si prova comunque. */
  kind: PlaybackSource["kind"] | null;
  firstEpisode: EpisodeRef | null;
};

/** Azione principale della scheda. Per una serie riapre l'episodio salvato. */
export function WatchCta({ media, kind, firstEpisode }: WatchCtaProps) {
  const t = useTranslations("detail");
  const { data: progress } = useProgress(media);

  const link = (href: string, label: string) => (
    <Button asChild variant="brand" size="lg">
      <Link href={href}>
        <PlayIcon aria-hidden="true" className="fill-current" />
        {label}
      </Link>
    </Button>
  );

  if (progress && kind !== "youtube_trailer" && kind !== "none") {
    const { seasonNumber, episodeNumber } = progress;
    const position = resumePosition(progress);
    const episode = seasonNumber === null || episodeNumber === null ? null : { season: seasonNumber, episode: episodeNumber };
    if (position !== null) {
      const time = formatClock(position);
      return link(playHref(progress), episode ? t("resumeEpisode", { ...episode, time }) : t("resume", { time }));
    }
    if (episode) return link(playHref(progress), t("watchEpisode", episode));
  }

  if (kind === "none") {
    return (
      <Button variant="secondary" size="lg" disabled>
        {t("unavailable")}
      </Button>
    );
  }
  // Il trailer riguarda la serie intera, non un episodio.
  if (kind === "youtube_trailer") return link(playHref(media), t("watchTrailer"));
  if (firstEpisode) {
    return link(
      playHref({ ...media, ...firstEpisode }),
      t("watchEpisode", { season: firstEpisode.seasonNumber, episode: firstEpisode.episodeNumber }),
    );
  }
  return link(playHref(media), t("watch"));
}
