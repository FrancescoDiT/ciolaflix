import { cn } from "cn";
import type { ComponentProps } from "react";
import { Progress } from "@/components/ui/progress";

/** How much has been watched, on the lower edge of an image: nothing moves when it arrives. Its colours are those over a video. */
export function ImageProgress({ className, ...props }: ComponentProps<typeof Progress>) {
  return <Progress className={cn("dark absolute inset-x-2.5 bottom-2.5 w-auto bg-ink", className)} {...props} />;
}
