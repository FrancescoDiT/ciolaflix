import { cn } from "cn";
import { LoaderCircleIcon, PlayIcon } from "lucide-react";
import type { ComponentProps } from "react";

/**
 * Panel for the end of an episode. It leaves the controls of the player free. When the player is narrow it goes below them, over
 * the heading of the page, which steps aside: the page does not move.
 */
export function EndPanel({ className, ...props }: ComponentProps<"div">) {
  return (
    <div
      role="group"
      data-slot="end-panel"
      className={cn(
        "absolute z-10 bg-card p-3 @max-[30rem]:inset-x-0 @max-[30rem]:top-full @max-[30rem]:mt-3 @max-[30rem]:rounded-xl @max-[30rem]:in-[:fullscreen]:static @max-[30rem]:in-[:fullscreen]:mt-0 @max-[30rem]:in-[:fullscreen]:rounded-none @min-[30rem]:right-0 @min-[30rem]:bottom-15 @min-[30rem]:w-[min(27rem,100%)] @min-[30rem]:animate-in @min-[30rem]:rounded-l-xl @min-[30rem]:duration-300 @min-[30rem]:ease-snap @min-[30rem]:slide-in-from-right @min-[34rem]:p-4",
        className,
      )}
      {...props}
    />
  );
}

/** The two answers, on one line even on the narrowest phones. */
export function EndPanelActions({ className, ...props }: ComponentProps<"div">) {
  return <div className={cn("flex flex-wrap gap-2.5 @max-[30rem]:*:grow @max-[20rem]:*:px-3", className)} {...props} />;
}

/** For the button that starts the next episode, which can take a while to arrive. */
export function StartIcon({ isStarting }: { isStarting: boolean }) {
  return isStarting ? (
    <LoaderCircleIcon aria-hidden="true" className="relative animate-spin" />
  ) : (
    <PlayIcon aria-hidden="true" className="relative fill-current" />
  );
}
