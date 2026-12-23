"use client";

import { VideoOffIcon, XIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import { useEffect, useRef } from "react";
import { EmptyState } from "@/components/feedback/empty-state";
import { Button } from "@/components/ui/button";
import { Link } from "@/i18n/navigation";
import type { MediaKey, PlaybackSource } from "@/lib/api/types";
import { TrailerPlayer } from "./trailer-player";
import type { EpisodeRef } from "./use-progress-saver";
import { VideoPlayer, type NextEpisode } from "./video-player";

type PlayerProps = {
  media: MediaKey;
  title: string;
  episode: EpisodeRef | null;
  source: PlaybackSource;
  backdropPath: string | null;
  closeHref: string;
  next: NextEpisode | null;
};

export function Player({ media, title, episode, source, backdropPath, closeHref, next }: PlayerProps) {
  const t = useTranslations("player");
  const regionRef = useRef<HTMLElement>(null);

  // The player appears after a click on a link: focus has to be brought here.
  useEffect(() => regionRef.current?.focus({ preventScroll: true }), []);

  const content = () => {
    if ((source.kind === "mp4" || source.kind === "hls") && source.url) {
      return <VideoPlayer media={media} episode={episode} source={source} backdropPath={backdropPath} next={next} />;
    }
    if (source.kind === "youtube_trailer" && source.youtubeKey) {
      return <TrailerPlayer title={title} youtubeKey={source.youtubeKey} backdropPath={backdropPath} />;
    }
    return (
      <div className="grid size-full place-items-center overflow-y-auto bg-card">
        <EmptyState icon={VideoOffIcon} title={t("unavailableTitle")} text={t("unavailableText")} className="py-4" />
      </div>
    );
  };

  return (
    <section
      ref={regionRef}
      tabIndex={-1}
      aria-label={t("region", { title })}
      className="page-gutter mx-auto w-full max-w-7xl pt-20 outline-none"
    >
      <div className="mb-2 flex justify-end">
        <Button asChild variant="ghost">
          <Link href={closeHref}>
            <XIcon aria-hidden="true" /> {t("close")}
          </Link>
        </Button>
      </div>
      <div className="aspect-video max-h-[80svh] w-full overflow-hidden rounded-xl bg-black max-sm:min-h-64">{content()}</div>
    </section>
  );
}
