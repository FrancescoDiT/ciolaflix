import { cn } from "cn";
import { useTranslations } from "next-intl";
import { Skeleton } from "@/components/ui/skeleton";
import { cardTextClass } from "./card-frame";

/** Same measures as CardFrame: a row or a grid does not move when the titles arrive. */
export function CardSkeleton({ isWide = false }: { isWide?: boolean }) {
  return (
    <div>
      <Skeleton className={cn("rounded-art", isWide ? "aspect-video" : "aspect-2/3")} />
      <div className={cn(cardTextClass(isWide), "space-y-2")}>
        <Skeleton className="h-4 w-4/5" />
        <Skeleton className="h-4 w-1/2" />
      </div>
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

export function RowSkeleton({ isWide = false }: { isWide?: boolean }) {
  return (
    <div>
      <LoadingLabel />
      <div className="page-gutter mb-1 flex h-14 items-center sm:h-11">
        <Skeleton className="h-8 w-56" />
      </div>
      <div className={cn("media-track overflow-hidden", isWide && "media-track-wide")}>
        {Array.from({ length: 8 }, (_, index) => (
          <CardSkeleton key={index} isWide={isWide} />
        ))}
      </div>
    </div>
  );
}

/** `hasSummary`: over the titles, a line says how many they are. */
export function GridSkeleton({ isWide = false, hasSummary = false }: { isWide?: boolean; hasSummary?: boolean }) {
  return (
    <div>
      <LoadingLabel />
      {hasSummary ? <Skeleton className="mb-6 h-6 w-36" /> : null}
      <div
        className={cn(
          "grid gap-x-4 gap-y-8 [--title-room:2]",
          isWide
            ? "grid-cols-1 sm:grid-cols-[repeat(auto-fill,minmax(17rem,1fr))]"
            : "grid-cols-2 sm:grid-cols-[repeat(auto-fill,minmax(11rem,1fr))]",
        )}
      >
        {Array.from({ length: isWide ? 6 : 12 }, (_, index) => (
          <CardSkeleton key={index} isWide={isWide} />
        ))}
      </div>
    </div>
  );
}

/** Up to the bar at the bottom on phones and tablets. On a small screen the featured titles can be taller than this. */
export const HERO_HEIGHT =
  "min-h-[clamp(44rem,100svh-4.75rem,50rem)] min-[30rem]:min-h-[min(100svh-var(--bottom-bar),64rem)] split:max-lg:min-h-[clamp(29rem,100svh-var(--bottom-bar),50rem)] sideways:min-h-[calc(100svh-var(--bottom-bar))] lg:min-h-[clamp(600px,88svh,820px)]";

export function HeroSkeleton() {
  return (
    <div className={cn("grid", HERO_HEIGHT)}>
      <LoadingLabel />
      <Skeleton className="rounded-none" />
    </div>
  );
}
