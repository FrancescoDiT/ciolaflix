import { cn } from "cn";
import { RowSkeleton } from "@/components/media/skeletons";
import { Skeleton } from "@/components/ui/skeleton";

/** On narrower screens the header is as tall as its texts. */
export const HEADER_HEIGHT = "lg:min-h-[clamp(600px,84svh,760px)]";

/** As tall as the header of a title, with the first row below it. Where the height depends on the texts, this is usual. */
export function TitlePageSkeleton({ hasEpisodes = false }: { hasEpisodes?: boolean }) {
  return (
    <div className="space-y-12">
      <Skeleton className={cn("h-[55rem] rounded-none sm:h-[62rem] split:h-[38rem] lg:h-auto", HEADER_HEIGHT)} />
      <RowSkeleton isWide={hasEpisodes} />
    </div>
  );
}
