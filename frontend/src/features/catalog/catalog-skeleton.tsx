import { cn } from "cn";
import { RowSkeleton } from "@/components/media/skeletons";
import { Skeleton } from "@/components/ui/skeleton";
import type { MediaType } from "@/lib/api/types";

/** With the link to all of them. */
const GENRES = { movie: 20, tv: 17 } as const satisfies Record<MediaType, number>;

/** Same measures as the header of the catalogue, on the same field: the colour of the section is there from the start. */
export function CatalogSkeleton({ mediaType }: { mediaType: MediaType }) {
  return (
    <>
      <div className={cn("page-gutter pt-28 pb-8 sm:pt-32 short:pt-24", mediaType === "movie" ? "field-film" : "field-show")}>
        <div className="@container max-w-[36rem] short:max-w-[22rem]">
          <Skeleton className="h-[15.6cqi] w-3/5" />
        </div>
        {/* On phones the short text takes two lines. */}
        <Skeleton className="mt-3 h-14 max-w-md sm:h-7" />
        <div className="mt-6 flex gap-2 overflow-hidden py-1.5 lg:flex-wrap">
          {Array.from({ length: GENRES[mediaType] }, (_, index) => (
            <Skeleton key={index} className="h-11 w-28 shrink-0" />
          ))}
        </div>
      </div>
      <div className="space-y-12 pt-10">
        <RowSkeleton />
        <RowSkeleton />
      </div>
    </>
  );
}
