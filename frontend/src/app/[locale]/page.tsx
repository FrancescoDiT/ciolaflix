import { getLocale, getTranslations } from "next-intl/server";
import { Suspense } from "react";
import { HeroSkeleton, RowSkeleton } from "@/components/media/skeletons";
import { AuroraVeil } from "@/features/catalog/aurora-veil";
import { FeaturedHero } from "@/features/catalog/featured-hero";
import { MediaRowSection } from "@/features/catalog/media-row-section";
import { ContinueWatchingRow } from "@/features/library/continue-watching-row";
import { getTrending } from "@/lib/api/server";

export default async function HomePage() {
  const [t, locale] = await Promise.all([getTranslations("home"), getLocale()]);
  return (
    <div className="relative isolate">
      <Suspense fallback={<HeroSkeleton />}>
        <FeaturedHero />
      </Suspense>
      <div className="relative space-y-12 pt-4">
        <AuroraVeil className="h-[56rem] rotate-180 opacity-25 dark:opacity-45" />
        <ContinueWatchingRow />
        <Suspense fallback={<RowSkeleton />}>
          <MediaRowSection title={t("trendingAll")} load={() => getTrending(locale)} />
        </Suspense>
        <Suspense fallback={<RowSkeleton />}>
          <MediaRowSection title={t("trendingMovies")} seeAllHref="/movies" load={() => getTrending(locale, "movie")} />
        </Suspense>
        <Suspense fallback={<RowSkeleton />}>
          <MediaRowSection title={t("trendingTv")} seeAllHref="/tv" load={() => getTrending(locale, "tv")} />
        </Suspense>
      </div>
    </div>
  );
}
