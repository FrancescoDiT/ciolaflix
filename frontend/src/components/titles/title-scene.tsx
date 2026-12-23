import { cn } from "cn";
import type { ComponentProps, ReactNode } from "react";
import type { MediaType } from "@/lib/api/types";

/** The image covers a box that is often taller than its own shape, so it is drawn wider than the box. */
export const SCENE_IMAGE_SIZES =
  "(min-width: 1024px) max(52vw, 62rem), (min-width: 480px) and (orientation: landscape) max(52vw, 28rem), max(96vw, 36rem)";

/** A backdrop runs off the right edge. On narrow screens it has a 16:9 shape or taller, and takes any height left. */
const BACKDROP = {
  scene: "grid-rows-[1fr_auto] split:grid-rows-1 split:grid-cols-[minmax(0,1fr)_minmax(0,1.05fr)] split:short:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)]",
  place:
    "w-full min-h-[clamp(230px,calc((100vw-var(--spacing-gutter))*9/16),34svh)] split:min-h-0 split:max-lg:aspect-4/3 split:max-lg:max-h-(--in-view) lg:h-full lg:max-h-[560px]",
  shape: "rounded-l-[30px] lg:rounded-l-[44px]",
  text: "pt-5",
};

/** A poster has the title written on it: it is shown whole, on its plates. */
const POSTER = {
  scene: "split:grid-cols-[minmax(0,1fr)_auto]",
  place:
    "plates aspect-2/3 h-[clamp(15rem,38svh,24rem)] justify-self-start [--lift:1.5] [--plate:var(--color-ink)] split:mr-gutter split:max-lg:h-(--in-view) lg:h-[560px] lg:[--lift:2]",
  shape: "rounded-art",
  text: "pt-8",
};

type TitleSceneProps = ComponentProps<"div"> & {
  mediaType: MediaType;
  /** null keeps its place, for one that comes later. Without one the title has the whole field. */
  image?: ReactNode;
  isPoster?: boolean;
};

/**
 * A title on its solid field, violet for movies and pink for TV shows: text on one side, image on the other. On narrow screens the
 * image comes first.
 */
export function TitleScene({ mediaType, image, isPoster = false, className, children, ...props }: TitleSceneProps) {
  const hasImage = image !== undefined;
  const layout = isPoster ? POSTER : BACKDROP;
  return (
    <div
      className={cn(
        "isolate grid gap-x-[clamp(1rem,3vw,3rem)] pt-(--scene-top) pl-gutter [--in-view:calc(100svh-var(--scene-top)-var(--bottom-bar)-1rem)] lg:items-center lg:[--scene-top:6rem] short:[--scene-top:5.25rem]",
        hasImage ? cn("[--scene-top:92px]", layout.scene) : "[--scene-top:7rem]",
        mediaType === "movie" ? "field-film" : "field-show",
        className,
      )}
      {...props}
    >
      {hasImage ? (
        <div
          className={cn(
            "relative split:order-last",
            // Beside a text longer than the screen it stays in view.
            "split:max-lg:sticky split:max-lg:top-(--scene-top) split:max-lg:self-start short:max-lg:top-4",
            layout.place,
          )}
        >
          <div className={cn("absolute inset-0 overflow-hidden bg-ink", layout.shape)}>{image}</div>
        </div>
      ) : null}
      <div className={cn("flex min-w-0 flex-col items-start gap-4 pr-gutter short:gap-3", hasImage && [layout.text, "split:pt-0 split:pr-0"])}>
        {children}
      </div>
    </div>
  );
}
