import { ImageProgress } from "@/components/media/image-progress";
import { TmdbImage } from "@/components/media/tmdb-image";
import { Link } from "@/i18n/navigation";
import type { Progress as WatchProgress } from "@/lib/api/types";
import { episodeLabel } from "@/lib/media-format";
import { playHref } from "@/lib/media-href";
import type { ListedEpisode } from "./seasons";
import { useEpisodeState } from "./use-episode-state";

type EpisodeCardProps = {
  tmdbId: number;
  episode: ListedEpisode;
  progress: WatchProgress | undefined;
};

export function EpisodeCard({ tmdbId, episode, progress }: EpisodeCardProps) {
  const label = episodeLabel(episode, episode.title);
  const { text, percent } = useEpisodeState(episode, { progress });

  return (
    <article className="group/episode relative h-full rounded-art outline-offset-3 outline-ring has-[a:focus-visible]:outline-3">
      <div className="plates [--plate:var(--color-show)] group-has-[a:focus-visible]/episode:[--lift:1] group-has-[a]/episode:group-hover/episode:[--lift:1]">
        <div className="relative aspect-video overflow-hidden rounded-art bg-card">
          <TmdbImage path={episode.stillPath} kind="wide" sizes="344px" />
          {percent > 0 ? <ImageProgress value={percent} aria-hidden="true" /> : null}
        </div>
      </div>
      {/* The same room for every episode: seasons are equally tall. */}
      <div className="mt-3 min-h-30">
        <h3 className="line-clamp-2 leading-snug font-semibold">
          {/* One that has not aired yet cannot be opened. */}
          {episode.isOut ? (
            <Link href={playHref({ mediaType: "tv", tmdbId, ...episode })} className="outline-none after:absolute after:inset-0">
              {label}
            </Link>
          ) : (
            label
          )}
        </h3>
        <p className="mt-1 text-sm text-muted-foreground">{text}</p>
        {episode.overview ? <p className="mt-1.5 line-clamp-2 text-sm text-pretty">{episode.overview}</p> : null}
      </div>
    </article>
  );
}
