import { useTranslations } from "next-intl";
import { useId, type RefObject } from "react";
import { Button } from "@/components/ui/button";
import { Link } from "@/i18n/navigation";
import { EndPanel, EndPanelActions, StartIcon } from "./end-panel";

type StillWatchingProps = {
  /** The one that would start, such as "S1:E2 • Title". */
  episode: string;
  closeHref: string;
  continueRef: RefObject<HTMLButtonElement | null>;
  /** Already asked for, and still loading. */
  isStarting: boolean;
  onContinue: () => void;
};

/** In place of the countdown, when several episodes have started by themselves. */
export function StillWatching({ episode, closeHref, continueRef, isStarting, onContinue }: StillWatchingProps) {
  const t = useTranslations("player");
  const titleId = useId();
  return (
    <EndPanel aria-labelledby={titleId}>
      <h2 id={titleId} className="font-display text-lg font-extrabold @min-[20rem]:text-xl font-stretch-[110%]">
        {t("stillWatching")}
      </h2>
      <p className="mt-1 truncate text-muted-foreground">{`${t("nextEpisode")}: ${episode}`}</p>
      <EndPanelActions className="mt-3">
        <Button ref={continueRef} variant="play" onClick={onContinue}>
          <StartIcon isStarting={isStarting} />
          {t("continue")}
        </Button>
        <Button asChild variant="outline">
          <Link href={closeHref}>{t("stop")}</Link>
        </Button>
      </EndPanelActions>
    </EndPanel>
  );
}
