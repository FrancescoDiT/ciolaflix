import { cn } from "cn";
import type { ReactNode } from "react";

type WatchLayoutProps = {
  player: ReactNode;
  heading: ReactNode;
  /** Beside the player on wide screens, and as tall as it is; elsewhere last. */
  episodes?: ReactNode;
};

/**
 * The top of the page while something plays. The whole video fits in the height of the window, with the title below it; on a phone
 * held sideways it takes all of it, and the way out is on its left.
 */
export function WatchLayout({ player, heading, episodes }: WatchLayoutProps) {
  return (
    <div
      className={cn(
        "group/watch page-gutter grid grid-cols-[minmax(0,var(--player))] justify-center gap-x-6 pt-20 [--player:max(calc((100svh-14rem)*16/9),64rem)] short:px-3 short:pt-18 short:[--player:calc((100svh-1rem)*16/9+3.25rem)]",
        episodes && "lg:grid-cols-[minmax(0,var(--player))_21.25rem]",
      )}
    >
      {player}
      <div className="@container lg:row-start-2 short:pl-13">{heading}</div>
      {episodes ? <div className="mt-6 sm:mt-8 lg:relative lg:col-start-2 lg:row-start-1 lg:mt-0 short:pl-13">{episodes}</div> : null}
    </div>
  );
}
