import { GridSkeleton } from "@/components/media/skeletons";
import { Skeleton } from "@/components/ui/skeleton";

/** Same measures as the header of the results. */
export default function Loading() {
  return (
    <>
      <div className="page-gutter pt-28 pb-8 sm:pt-32 short:pt-20 short:pb-4 split:short:grid split:short:grid-cols-2 split:short:items-center split:short:gap-6">
        <Skeleton className="h-[calc(1.1*clamp(1.625rem,2.8vw,2.5rem))] max-w-md" />
        <Skeleton className="mt-5 h-14 max-w-xl split:short:mt-0" />
      </div>
      <div className="page-gutter">
        <GridSkeleton hasSummary />
      </div>
    </>
  );
}
