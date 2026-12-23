"use client";

import { useQuery } from "@tanstack/react-query";
import { cn } from "cn";
import { useLocale, useTranslations } from "next-intl";
import { useId, useLayoutEffect, useMemo, useRef, useState } from "react";
import { ErrorState } from "@/components/feedback/error-state";
import { ImageProgress } from "@/components/media/image-progress";
import { TmdbImage } from "@/components/media/tmdb-image";
import { Skeleton } from "@/components/ui/skeleton";
import { useEpisodesProgress } from "@/features/library/use-episodes-progress";
import { isSameEpisode } from "@/features/player/resume";
import { Link } from "@/i18n/navigation";
import { api } from "@/lib/api/browser";
import { unwrap } from "@/lib/api/errors";
import type { Progress as WatchProgress, SeasonSummary } from "@/lib/api/types";
import { episodeLabel, seasonLabel } from "@/lib/media-format";
import { playHref } from "@/lib/media-href";
import { queryKeys } from "@/lib/query-keys";
import { GroupSelect, SeasonSelect } from "./season-select";
import { GROUP_SIZE, isLongSeason, seasonPart, type ListedEpisode, type SeasonPart } from "./seasons";
import { useEpisodeState } from "./use-episode-state";

type EpisodeListProps = {
  tmdbId: number;
  seasons: SeasonSummary[];
  /** The season being watched: if it is long, the group with the episode in the player. */
  part: SeasonPart;
  /** Number of the episode in the player. */
  playing: number;
  /** Without a video there is nothing to be watching. */
  hasVideo: boolean;
  /** Date of the server, as yyyy-mm-dd. */
  today: string;
};

/**
 * Episodes to go to while one plays. The menus show those of another season, or of another group, without touching the video. The
 * list scrolls on its own: beside the player it is as tall as the player, below it is short.
 */
export function EpisodeList({ tmdbId, seasons, part, playing, hasVideo, today }: EpisodeListProps) {
  const t = useTranslations();
  const headingId = useId();
  const sectionRef = useRef<HTMLElement>(null);
  const listRef = useRef<HTMLOListElement>(null);
  const [choice, setChoice] = useChoice(part);
  const { chosen, isError, refetch } = useChosenPart(tmdbId, choice, today);
  const shown = choice?.seasonNumber ?? part.seasonNumber;
  const episodes = choice ? chosen?.episodes : part.episodes;
  const groups = chosen?.groups ?? (shown === part.seasonNumber ? part.groups : []);
  const { data: positions } = useEpisodesProgress(tmdbId);
  const summary = seasons.find(({ seasonNumber }) => seasonNumber === shown);
  const count = summary?.episodeCount ?? 0;
  /** With the menu of the groups beside it there is no room for the number of episodes. */
  const shortName = groups.length > 0 ? summary?.name : undefined;

  useLayoutEffect(() => {
    const list = listRef.current;
    if (!list) return;
    // Part of the episode before stays in view: there is something above.
    const item = list.querySelector("[aria-current]")?.closest("li");
    list.scrollTop = item ? item.offsetTop - item.offsetHeight / 2 : 0;
  }, [episodes, playing]);

  const showSeason = (seasonNumber: number) => setChoice(seasonNumber === part.seasonNumber ? null : { seasonNumber, group: 0 });
  const showGroup = (group: number) =>
    setChoice(shown === part.seasonNumber && group === part.group ? null : { seasonNumber: shown, group, first: groups[group]?.[0] });

  const retry = () => {
    // The button goes away with the message: without this the keyboard would start again from the top of the page.
    sectionRef.current?.focus({ preventScroll: true });
    void refetch();
  };

  return (
    <section ref={sectionRef} tabIndex={-1} aria-labelledby={headingId} className="flex flex-col outline-none lg:absolute lg:inset-0">
      <div className="flex min-h-12 items-center gap-2">
        {summary && seasons.length > 1 ? (
          <>
            <h2 id={headingId} className="sr-only">
              {t("detail.episodes")}
            </h2>
            <SeasonSelect seasons={seasons} value={shown} shortText={shortName} onChange={showSeason} />
          </>
        ) : (
          <h2 id={headingId} className="font-display text-lg font-extrabold font-stretch-[110%]">
            {shortName ?? (summary ? seasonLabel(summary) : t("detail.episodes"))}
          </h2>
        )}
        {groups.length > 0 ? <GroupSelect groups={groups} value={choice?.group ?? part.group} onChange={showGroup} /> : null}
      </div>
      {isError ? (
        <div className="mt-2">
          <ErrorState onRetry={retry} />
        </div>
      ) : episodes?.length === 0 ? (
        <p className="mt-2 text-muted-foreground">{t("detail.noEpisodes")}</p>
      ) : (
        <ol
          ref={listRef}
          aria-busy={!episodes}
          className="relative mt-2 grid min-h-0 content-start gap-2 overflow-y-auto max-lg:max-h-[min(27rem,60svh)] sm:max-lg:grid-cols-2 lg:flex-1 lg:overscroll-contain"
        >
          {episodes
            ? episodes.map((episode) => (
                <li key={episode.episodeNumber}>
                  <EpisodeItem
                    tmdbId={tmdbId}
                    episode={episode}
                    progress={positions?.find((position) => isSameEpisode(position, episode))}
                    inPlayer={shown === part.seasonNumber && episode.episodeNumber === playing ? (hasVideo ? "playing" : "chosen") : undefined}
                  />
                </li>
              ))
            : Array.from({ length: isLongSeason(count) ? GROUP_SIZE : count }, (_, index) => (
                <li key={index} aria-hidden="true" className={itemLayout}>
                  <Skeleton className="aspect-video rounded-md" />
                  <Skeleton className="h-4 w-3/5" />
                </li>
              ))}
        </ol>
      )}
    </section>
  );
}

/** What the menus ask for: a season, and in a long one the group that starts from the episode `first`. */
type Choice = { seasonNumber: number; group: number; first?: number };

/** null for the part being watched. When the video goes on to another season or to another group, that is the one on show. */
function useChoice({ seasonNumber, group }: SeasonPart) {
  const watched = `${seasonNumber}-${group}`;
  const [state, setState] = useState<{ watched: string; choice: Choice | null }>({ watched, choice: null });
  if (state.watched !== watched) setState({ watched, choice: null });
  return [state.choice, (choice: Choice | null) => setState({ watched, choice })] as const;
}

/** The page only has the part being watched. */
function useChosenPart(tmdbId: number, choice: Choice | null, today: string) {
  const locale = useLocale();
  const seasonNumber = choice?.seasonNumber ?? 0;
  const { data, isError, refetch } = useQuery({
    queryKey: queryKeys.season(locale, tmdbId, seasonNumber),
    queryFn: () =>
      unwrap(api.GET("/catalog/tv/{tmdbId}/seasons/{seasonNumber}", { params: { path: { tmdbId, seasonNumber }, query: { locale } } })),
    enabled: choice !== null,
    staleTime: Infinity,
  });
  const chosen = useMemo(() => (data && choice ? seasonPart(data, today, choice.first) : undefined), [data, choice, today]);
  return { chosen, isError, refetch };
}

type EpisodeItemProps = {
  tmdbId: number;
  episode: ListedEpisode;
  progress: WatchProgress | undefined;
  inPlayer: "playing" | "chosen" | undefined;
};

const itemLayout = "grid grid-cols-[6.5rem_minmax(0,1fr)] items-center gap-3 rounded-lg p-2 -outline-offset-3";

function EpisodeItem({ tmdbId, episode, progress, inPlayer }: EpisodeItemProps) {
  const { text, percent } = useEpisodeState(episode, { progress, inPlayer });
  const content = (
    <>
      <span className="relative block aspect-video overflow-hidden rounded-md bg-muted">
        <TmdbImage path={episode.stillPath} kind="still" sizes="104px" />
        {percent > 0 ? <ImageProgress value={percent} aria-hidden="true" className="inset-x-1.5 bottom-1.5 h-1.5" /> : null}
      </span>
      <span>
        <span className="line-clamp-2 leading-snug font-semibold">{episodeLabel(episode, episode.title)}</span>
        <span className={cn("block text-sm", inPlayer ? "font-semibold text-time" : "text-muted-foreground")}>{text}</span>
      </span>
    </>
  );
  // One that has not aired yet cannot be opened.
  if (!episode.isOut) return <div className={itemLayout}>{content}</div>;
  return (
    <Link
      href={playHref({ mediaType: "tv", tmdbId, ...episode })}
      // The player stays open: going back leads out of it.
      replace
      scroll={false}
      aria-current={inPlayer ? "true" : undefined}
      className={cn(itemLayout, inPlayer ? "bg-card ring-2 ring-time ring-inset" : "hover:bg-card")}
    >
      {content}
    </Link>
  );
}
