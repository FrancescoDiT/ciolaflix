import { cn } from "cn";
import { PlayIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import { useId, type RefObject } from "react";
import { Button } from "@/components/ui/button";
import type { MediaType } from "@/lib/api/types";
import { formatClock } from "@/lib/time";

type ResumeQuestionProps = {
  mediaType: MediaType;
  position: number;
  resumeRef: RefObject<HTMLButtonElement | null>;
  onResume: () => void;
  onRestart: () => void;
};

export function ResumeQuestion({ mediaType, position, resumeRef, onResume, onRestart }: ResumeQuestionProps) {
  const t = useTranslations("player");
  const titleId = useId();

  return (
    <div
      role="group"
      aria-labelledby={titleId}
      className={cn(
        "absolute bottom-0 left-0 grid max-w-full animate-in justify-items-start gap-3.5 rounded-tr-xl p-[clamp(14px,2.4vw,28px)] duration-300 ease-snap slide-in-from-left",
        mediaType === "movie" ? "field-film" : "field-show",
      )}
    >
      <h2 id={titleId} className="heading-section">
        {t("resumeTitle", { time: formatClock(position) })}
      </h2>
      <div className="flex flex-wrap gap-3">
        <Button ref={resumeRef} variant="play" onClick={onResume}>
          <PlayIcon aria-hidden="true" className="fill-current" />
          {t("resume")}
        </Button>
        <Button variant="outline" onClick={onRestart}>
          {t("restart")}
        </Button>
      </div>
    </div>
  );
}
