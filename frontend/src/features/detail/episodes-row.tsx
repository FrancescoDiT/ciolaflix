"use client";

import { cn } from "cn";
import { useTranslations } from "next-intl";
import { useOptimistic, useTransition } from "react";
import { ServerErrorState } from "@/components/feedback/error-state";
import { MediaRow } from "@/components/media/media-row";
import { useEpisodesProgress } from "@/features/library/use-episodes-progress";
import { useProgress } from "@/features/library/use-progress";
import { isSameEpisode } from "@/features/player/resume";
import { useRouter } from "@/i18n/navigation";
import type { SeasonSummary } from "@/lib/api/types";
import { EpisodeCard } from "./episode-card";
import { GroupSelect, SeasonSelect } from "./season-select";
import { isLongSeason, seasonHref, type SeasonPart } from "./seasons";
import { useSeasonToResume } from "./use-season-to-resume";

type EpisodesRowProps = {
  tmdbId: number;
  seasons: SeasonSummary[];
  /** The season on show. */
  seasonNumber: number;
  /** null when it did not load. */
  part: SeasonPart | null;
  /** The season is in the address: nobody else decides which one to show. */
  isChosen: boolean;
  /** Episode in the address, around which a long season opens. */
  near?: number;
};

/**
 * Episodes of a season, a group at a time if it is long. Without a season or a group in the address it opens on those to resume.
 * Every season is equally tall, but on phones the menu of the groups takes one more line.
 */
export function EpisodesRow({ tmdbId, seasons, seasonNumber, part, isChosen, near }: EpisodesRowProps) {
  const t = useTranslations("detail");
  const router = useRouter();
  const { data: current } = useProgress({ mediaType: "tv", tmdbId });
  const { data: positions } = useEpisodesProgress(tmdbId);
  const [isPending, startTransition] = useTransition();
  // The menus show the choice at once, its episodes arrive from the server.
  const [shownSeason, setShownSeason] = useOptimistic(seasonNumber);
  const [shownGroup, setShownGroup] = useOptimistic(part?.group ?? 0);

  const resumed = seasons.find((season) => season.seasonNumber === current?.seasonNumber);
  const isResumedSeason = resumed?.seasonNumber === seasonNumber;
  const indexOf = (number?: number | null) => part?.episodes.findIndex(({ episodeNumber }) => episodeNumber === number) ?? -1;
  const resumedIndex = isResumedSeason ? indexOf(current?.episodeNumber) : -1;
  const startIndex = resumedIndex === -1 ? indexOf(near) : resumedIndex;
  const groups = part?.groups ?? [];

  /** A long season opens on the episode to resume, if that is one of its own. */
  const hrefOf = (season: SeasonSummary) =>
    seasonHref(tmdbId, season.seasonNumber, season === resumed && isLongSeason(season.episodeCount) ? current?.episodeNumber : null);
  const isResumedOnShow = isResumedSeason && (resumedIndex !== -1 || groups.length === 0);
  const canMove = !near && (!isChosen || isResumedSeason);
  const keepChoice = useSeasonToResume(resumed && canMove && !isResumedOnShow ? hrefOf(resumed) : null);

  const open = (href: string, showChoice: () => void) =>
    startTransition(() => {
      showChoice();
      router.push(href, { scroll: false });
    });
  const openSeason = (number: number) => {
    const season = seasons.find((entry) => entry.seasonNumber === number);
    if (season) open(hrefOf(season), () => setShownSeason(number));
  };
  const openGroup = (group: number) => open(seasonHref(tmdbId, seasonNumber, groups[group]?.[0]), () => setShownGroup(group));

  return (
    <div aria-busy={isPending} className={cn(isPending && "opacity-60")}>
      <MediaRow
        isWide
        title={t("episodes")}
        control={
          // On a phone the season stays beside the title, as without groups, and these go below it.
          <div className="flex min-w-0 gap-2 max-sm:contents">
            <SeasonSelect seasons={seasons} value={shownSeason} onOpen={keepChoice} onChange={openSeason} />
            {groups.length > 0 ? (
              <GroupSelect
                groups={groups}
                value={shownGroup}
                onOpen={keepChoice}
                onChange={openGroup}
                // While another season loads it only keeps its place.
                className={cn("max-sm:mt-1 min-[22rem]:max-sm:ml-auto", shownSeason !== seasonNumber && "invisible")}
              />
            ) : null}
          </div>
        }
        // One number for the season and the group.
        contentKey={seasonNumber * 1000 + (part?.group ?? 0)}
        startIndex={startIndex === -1 ? undefined : startIndex}
        empty={part ? <p className="text-muted-foreground">{t("noEpisodes")}</p> : <ServerErrorState />}
      >
        {part?.episodes.map((episode) => (
          <EpisodeCard
            key={episode.episodeNumber}
            tmdbId={tmdbId}
            episode={episode}
            progress={positions?.find((position) => isSameEpisode(position, episode))}
          />
        ))}
      </MediaRow>
    </div>
  );
}
