import { getLocale, getTranslations } from "next-intl/server";
import { cookies } from "next/headers";
import { Suspense } from "react";
import { HeroSkeleton, RowSkeleton } from "@/components/media/skeletons";
import { getOtherTrending } from "@/features/catalog/featured";
import { FeaturedHero } from "@/features/catalog/featured-hero";
import { GenreIndex } from "@/features/catalog/genre-index";
import { MediaRowSection } from "@/features/catalog/media-row-section";
import { ContinueWatchingRow } from "@/features/library/continue-watching-row";
import { PROGRESS_HINT } from "@/features/library/progress-hint";

export default async function HomePage() {
  const [t, locale, cookieStore] = await Promise.all([getTranslations("home"), getLocale(), cookies()]);
  return (
    <>
      <Suspense fallback={<HeroSkeleton />}>
        <FeaturedHero />
      </Suspense>
      <div className="space-y-12 pt-12">
        <ContinueWatchingRow isExpected={cookieStore.has(PROGRESS_HINT)} />
        <Suspense fallback={<RowSkeleton />}>
          <MediaRowSection title={t("trendingAll")} load={() => getOtherTrending(locale)} />
        </Suspense>
        <Suspense fallback={<RowSkeleton />}>
          <MediaRowSection title={t("trendingMovies")} seeAllHref="/movies" load={() => getOtherTrending(locale, "movie")} />
        </Suspense>
        <Suspense fallback={<RowSkeleton />}>
          <MediaRowSection title={t("trendingTv")} seeAllHref="/tv" load={() => getOtherTrending(locale, "tv")} />
        </Suspense>
        <Suspense>
          <GenreIndex />
        </Suspense>
      </div>
    </>
  );
}
