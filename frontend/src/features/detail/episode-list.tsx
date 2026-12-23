import { cn } from "cn";
import { useTranslations } from "next-intl";
import { TmdbImage } from "@/components/media/tmdb-image";
import { Link } from "@/i18n/navigation";
import type { Episode } from "@/lib/api/types";
import { playHref } from "@/lib/media-href";

type EpisodeListProps = { tmdbId: number; episodes: Episode[]; playing: number | null };

export function EpisodeList({ tmdbId, episodes, playing }: EpisodeListProps) {
  const t = useTranslations("detail");
  if (episodes.length === 0) return <p className="text-muted-foreground">{t("noEpisodes")}</p>;
  return (
    <ol className="divide-y">
      {episodes.map((episode) => {
        const isPlaying = episode.episodeNumber === playing;
        return (
          <li
            key={episode.episodeNumber}
            className={cn(
              "group/episode relative flex gap-4 rounded-lg px-2 py-4 transition hover:bg-accent/60 has-focus-visible:outline-2 has-focus-visible:outline-ring sm:gap-6",
              isPlaying && "bg-accent",
            )}
          >
            <div className="relative aspect-video w-32 shrink-0 self-start overflow-hidden rounded-md bg-muted sm:w-52">
              <TmdbImage path={episode.stillPath} kind="still" sizes="(min-width: 640px) 208px, 128px" />
            </div>
            <div className="min-w-0 flex-1">
              <h3 className="font-semibold sm:text-lg">
                <Link
                  href={playHref({ mediaType: "tv", tmdbId, ...episode })}
                  aria-label={t("playEpisode", { episode: episode.episodeNumber, title: episode.title })}
                  aria-current={isPlaying ? "true" : undefined}
                  className="outline-none after:absolute after:inset-0"
                >
                  {`${episode.episodeNumber}. ${episode.title}`}
                </Link>
              </h3>
              <p className="text-sm text-muted-foreground">
                {[
                  isPlaying ? t("nowPlaying") : null,
                  episode.runtimeMinutes ? t("duration", { hours: 0, minutes: episode.runtimeMinutes }) : null,
                ]
                  .filter(Boolean)
                  .join(", ")}
              </p>
              {episode.overview ? <p className="mt-1.5 line-clamp-3 max-w-2xl text-pretty max-sm:text-sm">{episode.overview}</p> : null}
            </div>
          </li>
        );
      })}
    </ol>
  );
}
