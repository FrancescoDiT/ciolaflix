import { cn } from "cn";
import { MaximizeIcon, MinimizeIcon, PauseIcon, PlayIcon, Volume2Icon, VolumeXIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import type { ReactNode } from "react";
import { formatClock } from "@/lib/time";
import { Slider } from "./slider";

type PlayerControlsProps = {
  isPlaying: boolean;
  onTogglePlay: () => void;
  position: number;
  duration: number;
  onSeek: (seconds: number) => void;
  /** False when the video can only be played from the start. */
  canSeek: boolean;
  /** From 0 to 1. */
  volume: number;
  isMuted: boolean;
  onVolumeChange: (volume: number) => void;
  onToggleMute: () => void;
  fullscreen: { isSupported: boolean; isFullscreen: boolean; toggle: () => void };
  isHidden: boolean;
};

function ControlButton({ label, onClick, children }: { label: string; onClick: () => void; children: ReactNode }) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      onClick={onClick}
      className="grid size-11 shrink-0 place-items-center rounded-md transition-colors -outline-offset-3 hover:bg-foreground hover:text-background [&_svg]:size-5"
    >
      {children}
    </button>
  );
}

/**
 * Over the video, where they can be hidden. In a frame narrower than 30rem they are below it, and always there: the title page
 * makes the frame taller at the same width.
 */
export function PlayerControls({
  isPlaying,
  onTogglePlay,
  position,
  duration,
  onSeek,
  canSeek,
  volume,
  isMuted,
  onVolumeChange,
  onToggleMute,
  fullscreen,
  isHidden,
}: PlayerControlsProps) {
  const t = useTranslations("player");
  const [current, total] = [formatClock(position), formatClock(duration)];

  return (
    <div
      className={cn(
        "flex flex-wrap items-center bg-card px-2 min-[30rem]:absolute min-[30rem]:inset-x-0 min-[30rem]:bottom-0 min-[30rem]:flex-nowrap min-[30rem]:gap-1 min-[30rem]:px-3 min-[30rem]:py-2 min-[30rem]:transition-opacity min-[30rem]:has-focus-visible:opacity-100",
        isHidden && "min-[30rem]:pointer-events-none min-[30rem]:opacity-0",
      )}
    >
      <ControlButton label={t(isPlaying ? "pause" : "play")} onClick={onTogglePlay}>
        {isPlaying ? <PauseIcon aria-hidden="true" className="fill-current" /> : <PlayIcon aria-hidden="true" className="fill-current" />}
      </ControlButton>
      <Slider
        label={t("seek")}
        valueText={t("seekValue", { current, total })}
        value={Math.floor(position)}
        max={Math.max(1, Math.floor(duration))}
        step={1}
        onChange={onSeek}
        // Until the duration is known there is nowhere to go.
        isDisabled={!canSeek || !duration}
        title={canSeek ? undefined : t("onlyFromStart")}
        fill="bg-play"
        className="mx-2 -order-1 basis-full min-[30rem]:order-none min-[30rem]:flex-1 min-[30rem]:basis-0"
      />
      <span className="mx-2 text-sm font-medium tabular-nums max-[30rem]:mr-auto">{`${current} / ${total}`}</span>
      <div className="flex items-center">
        <ControlButton label={t(isMuted ? "unmute" : "mute")} onClick={onToggleMute}>
          {isMuted ? <VolumeXIcon aria-hidden="true" /> : <Volume2Icon aria-hidden="true" />}
        </ControlButton>
        <Slider
          label={t("volume")}
          value={isMuted ? 0 : Math.round(volume * 100)}
          max={100}
          step={5}
          onChange={(value) => onVolumeChange(value / 100)}
          fill="bg-paper"
          className="mr-2 hidden w-24 sm:flex"
        />
        {fullscreen.isSupported ? (
          <ControlButton label={t(fullscreen.isFullscreen ? "exitFullscreen" : "fullscreen")} onClick={fullscreen.toggle}>
            {fullscreen.isFullscreen ? <MinimizeIcon aria-hidden="true" /> : <MaximizeIcon aria-hidden="true" />}
          </ControlButton>
        ) : null}
      </div>
    </div>
  );
}
