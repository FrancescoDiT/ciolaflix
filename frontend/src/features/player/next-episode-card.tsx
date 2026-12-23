"use client";

import { useTranslations } from "next-intl";
import { useEffect, useEffectEvent, useId, useState } from "react";
import { TmdbImage } from "@/components/media/tmdb-image";
import { PixelTransition } from "@/components/react-bits/pixel-transition";
import { Button } from "@/components/ui/button";
import { EndPanel, EndPanelActions, StartIcon } from "./end-panel";

export const COUNTDOWN_SECONDS = 8;

type NextEpisodeCardProps = {
  /** Such as "S1:E2 • Title". */
  title: string;
  stillPath: string | null;
  isCountingDown: boolean;
  /** Already asked for, and still loading. */
  isStarting: boolean;
  /** Says whether the keyboard focus is in the card. */
  onChoosing: (isChoosing: boolean) => void;
  onPlay: (isAutomatic: boolean) => void;
  onStay: () => void;
};

/** While the keyboard focus is in the card the countdown has to wait: whoever is choosing has all the time they need. */
export function NextEpisodeCard({ title, stillPath, isCountingDown, isStarting, onChoosing, onPlay, onStay }: NextEpisodeCardProps) {
  const t = useTranslations("player");
  const titleId = useId();
  const secondsLeft = useCountdown(isCountingDown, () => onPlay(true));

  // A card that goes away with the focus inside does not say that it has lost it.
  useEffect(() => () => onChoosing(false), [onChoosing]);

  return (
    <EndPanel
      aria-labelledby={titleId}
      onFocus={() => onChoosing(true)}
      // When another window comes to the front the browser says "blur", but the focus is still here.
      onBlur={({ currentTarget, relatedTarget }) => onChoosing(currentTarget.contains(relatedTarget ?? document.activeElement))}
      className="grid grid-cols-[7rem_minmax(0,1fr)] items-center gap-x-3.5 gap-y-3"
    >
      <div className="relative aspect-video overflow-hidden rounded-md bg-background">
        <PixelTransition>
          <TmdbImage path={stillPath} kind="still" sizes="112px" />
        </PixelTransition>
      </div>
      <div id={titleId}>
        <p className="text-sm text-muted-foreground">
          <span className={isCountingDown ? "sr-only" : undefined}>{t("nextEpisode")}</span>
          {isCountingDown ? <span aria-hidden="true">{t("startsIn", { seconds: secondsLeft })}</span> : null}
        </p>
        <p className="line-clamp-2 leading-snug font-semibold">{title}</p>
      </div>
      <EndPanelActions className="col-span-full">
        <Button variant="play" onClick={() => onPlay(false)} className="relative overflow-hidden">
          {isCountingDown ? (
            <span
              aria-hidden="true"
              className="absolute inset-y-0 left-0 bg-paper transition-[width] duration-1000 ease-linear motion-reduce:hidden"
              style={{ width: `${((COUNTDOWN_SECONDS - secondsLeft) / COUNTDOWN_SECONDS) * 100}%` }}
            />
          ) : null}
          <StartIcon isStarting={isStarting} />
          <span className="relative">{t("playNow")}</span>
        </Button>
        <Button variant="outline" onClick={onStay}>
          {t("stay")}
        </Button>
      </EndPanelActions>
    </EndPanel>
  );
}

/** Seconds left. It starts again from the top each time it is set going. */
function useCountdown(isRunning: boolean, onEnd: () => void): number {
  const [secondsLeft, setSecondsLeft] = useState(COUNTDOWN_SECONDS);
  const [wasRunning, setWasRunning] = useState(isRunning);
  const end = useEffectEvent(onEnd);

  if (wasRunning !== isRunning) {
    setWasRunning(isRunning);
    setSecondsLeft(COUNTDOWN_SECONDS);
  }

  useEffect(() => {
    if (!isRunning) return undefined;
    const timer = setTimeout(() => {
      if (secondsLeft > 1) setSecondsLeft(secondsLeft - 1);
      else end();
    }, 1000);
    return () => clearTimeout(timer);
  }, [isRunning, secondsLeft]);

  return secondsLeft;
}
