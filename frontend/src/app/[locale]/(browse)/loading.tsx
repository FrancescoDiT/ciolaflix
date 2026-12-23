import { GridSkeleton } from "@/components/media/skeletons";
import { Skeleton } from "@/components/ui/skeleton";

export default function Loading() {
  return (
    <div className="page-gutter pt-28 sm:pt-32">
      <Skeleton className="mb-10 h-16 w-72" />
      <GridSkeleton />
    </div>
  );
}
