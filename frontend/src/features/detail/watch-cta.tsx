"use client";

import { skipToken, useQuery } from "@tanstack/react-query";
import { cn } from "cn";
import { PlayIcon, RotateCcwIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { hasVideo } from "@/features/library/has-video";
import { useProgress } from "@/features/library/use-progress";
import { isSameEpisode, resumePosition } from "@/features/player/resume";
import { Link } from "@/i18n/navigation";
import type { EpisodeRef, MediaKey, PlaybackSource, Progress, SeasonSummary } from "@/lib/api/types";
import { episodeLabel } from "@/lib/media-format";
import { playHref } from "@/lib/media-href";
import { queryKeys } from "@/lib/query-keys";
import { formatClock } from "@/lib/time";
import { stillExists, type SeasonNumbers } from "./seasons";

type Show = {
  /** null when no episode is out yet. */
  firstEpisode: EpisodeRef | null;
  seasons: SeasonSummary[];
  /** The one the page is showing, if it has loaded. */
  season: SeasonNumbers | null;
};

type WatchCtaProps = {
  media: MediaKey;
  /** For a TV show it is about the first episode. null when the server could not say what can be played: try anyway. */
  kind: PlaybackSource["kind"] | null;
  /** Only for a TV show. */
  show?: Show;
};

/** Wide enough for "resume" too, which arrives later: the buttons beside it do not move. */
const WIDTH = "w-full max-w-full short:w-auto short:max-w-80 short:min-w-0 short:flex-[1_1_11rem]";
const WIDTH_FROM_TABLETS = { movie: "sm:w-70", tv: "sm:w-80" } as const;

/** What the buttons play: the episode or the point to resume, or the one that comes next. */
function useWatchTarget({ media, kind, show }: WatchCtaProps) {
  const { data: progress } = useProgress(media);
  const resumed = progress && canResume(progress, show) ? progress : null;
  const first = show?.firstEpisode ?? null;
  // The page knows about the first episode, and one left halfway has a video. The next one may have none.
  const isFirst = !resumed || !show || (first !== null && isSameEpisode(resumed, first));
  const other = !isFirst && resumed.status === "next_up" ? toEpisode(resumed) : null;
  const { data: otherHasVideo } = useQuery({
    queryKey: queryKeys.hasVideo(media.tmdbId, other),
    queryFn: other ? () => hasVideo(media.tmdbId, other) : skipToken,
  });
  const firstHasVideo = kind !== "none" && show?.firstEpisode !== null;
  const canPlay = other ? otherHasVideo : isFirst ? firstHasVideo : true;

  // Until the answer arrives the button stays as it was: it changes only once.
  const [known, setKnown] = useState<{ resumed: Progress | null; canPlay: boolean }>({ resumed: null, canPlay: firstHasVideo });
  if (canPlay !== undefined && (known.resumed !== resumed || known.canPlay !== canPlay)) setKnown({ resumed, canPlay });
  return {
    episode: known.resumed ? toEpisode(known.resumed) : first,
    position: resumePosition(known.resumed),
    isResumed: known.resumed !== null,
    canPlay: known.canPlay,
  };
}

/** Main action of the page. For a TV show it opens the episode to resume, or the one that comes next. */
export function WatchCta(props: WatchCtaProps) {
  const { media } = props;
  const t = useTranslations("detail");
  const { episode, position, isResumed, canPlay } = useWatchTarget(props);
  const width = cn(WIDTH, WIDTH_FROM_TABLETS[media.mediaType]);

  if (!canPlay) {
    return (
      <p className={cn("flex h-14 items-center justify-center rounded-lg border-2 border-dashed border-current px-3 text-center text-lg leading-tight font-semibold short:h-12 short:text-sm", width)}>
        {/* Without a saved position it is about the title. */}
        {episode && isResumed ? t("episodeUnavailable", { episode: episodeLabel(episode) }) : t("unavailable")}
      </p>
    );
  }

  const time = position === null ? null : formatClock(position);
  const label = episode
    ? time === null
      ? t("watchEpisode", { episode: episodeLabel(episode) })
      : t("resumeEpisode", { episode: episodeLabel(episode), time })
    : time === null
      ? t("watch")
      : t("resume", { time });
  return (
    <Button asChild variant="play" size="lg" className={cn("max-sm:px-3 short:h-12 short:gap-2 short:px-3 short:text-sm", width)}>
      <Link href={playHref({ ...media, ...episode }, position === null ? undefined : "saved")}>
        <PlayIcon aria-hidden="true" className="fill-current" />
        <span className="truncate">{label}</span>
      </Link>
    </Button>
  );
}

/**
 * Only for a movie or an episode left halfway. It comes last among the buttons, so that none of them moves when it appears.
 * With the mouse on wide screens, and on a phone held sideways, it is an icon like the others, and the mouse shows its name.
 */
export function StartOverButton(props: WatchCtaProps) {
  const t = useTranslations("detail");
  const { episode, position, canPlay } = useWatchTarget(props);
  if (!canPlay || position === null) return null;
  const label = episode ? t("startOverEpisode", { episode: episodeLabel(episode) }) : t("startOver");
  return (
    <Button asChild variant="outline" className="min-w-12 gap-2 px-3 lg:not-touch:px-0 short:px-0">
      <Link href={playHref({ ...props.media, ...episode }, "beginning")} aria-label={label} title={label}>
        <RotateCcwIcon aria-hidden="true" className="max-[22rem]:hidden" />
        <span className="lg:not-touch:hidden short:hidden">{t("fromStart")}</span>
      </Link>
    </Button>
  );
}

function canResume(progress: Progress, show: Show | undefined): boolean {
  if (progress.status === "finished") return false;
  if (!show) return true;
  const episode = toEpisode(progress);
  return episode !== null && stillExists(episode, show.seasons, show.season);
}

function toEpisode({ seasonNumber, episodeNumber }: Progress): EpisodeRef | null {
  return seasonNumber === null || episodeNumber === null ? null : { seasonNumber, episodeNumber };
}
