import { useTranslations } from "next-intl";
import { Skeleton } from "@/components/ui/skeleton";

function CardSkeleton() {
  return (
    <div className="space-y-2.5">
      <Skeleton className="aspect-2/3 w-full rounded-lg" />
      <Skeleton className="h-4 w-4/5" />
      <Skeleton className="h-4 w-1/2" />
    </div>
  );
}

function LoadingLabel() {
  const t = useTranslations("common");
  return (
    <span role="status" className="sr-only">
      {t("loading")}
    </span>
  );
}

export function RowSkeleton() {
  return (
    <div>
      <LoadingLabel />
      <div className="page-gutter">
        <Skeleton className="mb-4 h-9 w-56" />
        <div className="flex gap-4 overflow-hidden pt-1 pb-4">
          {Array.from({ length: 8 }, (_, index) => (
            <div key={index} className="w-[42vw] max-w-52 shrink-0 sm:w-44 xl:w-52">
              <CardSkeleton />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

export function GridSkeleton() {
  return (
    <div>
      <LoadingLabel />
      <div className="grid grid-cols-2 gap-x-4 gap-y-8 sm:grid-cols-[repeat(auto-fill,minmax(11rem,1fr))]">
        {Array.from({ length: 12 }, (_, index) => (
          <CardSkeleton key={index} />
        ))}
      </div>
    </div>
  );
}

export function HeroSkeleton() {
  return (
    <div className="page-gutter flex min-h-[34rem] flex-col justify-end gap-5 pt-28 pb-12 sm:min-h-[78svh]">
      <LoadingLabel />
      <Skeleton className="h-16 w-3/4 max-w-xl" />
      <Skeleton className="h-20 w-full max-w-lg" />
      <Skeleton className="h-11 w-40 rounded-full" />
    </div>
  );
}
