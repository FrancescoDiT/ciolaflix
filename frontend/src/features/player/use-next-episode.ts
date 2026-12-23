"use client";

import { useState, useTransition } from "react";
import { useRouter } from "@/i18n/navigation";
import type { EpisodeRef, MediaKey } from "@/lib/api/types";
import { playHref } from "@/lib/media-href";
import type { NextEpisode } from "./player";

type Options = {
  media: MediaKey;
  episode: EpisodeRef | null;
  next: NextEpisode | null;
  onAdvance: (isAutomatic: boolean) => void;
};

/** The way to the next episode, and back while it is still loading. */
export function useNextEpisode({ media, episode, next, onAdvance }: Options) {
  const router = useRouter();
  const [wantsNext, setWantsNext] = useState(false);
  const [isNavigating, startNavigation] = useTransition();
  const isLeaving = isNavigating && wantsNext;

  // In place of this episode: going back leads out of the player, whatever the number of episodes watched.
  const open = (href: string) => startNavigation(() => router.replace(href, { scroll: false }));

  const goToNext = (isAutomatic: boolean) => {
    if (!next || isLeaving) return;
    onAdvance(isAutomatic);
    setWantsNext(true);
    open(playHref({ ...media, ...next }, "saved"));
  };

  /** On a slow connection there is time for a second thought: asking for this episode takes the place of the other request. */
  const cancelNext = () => {
    if (!isLeaving) return;
    setWantsNext(false);
    open(playHref({ ...media, ...episode }));
  };

  return { isLeaving, goToNext, cancelNext };
}
