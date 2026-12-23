import { getLocale, getTranslations } from "next-intl/server";
import { ServerErrorState } from "@/components/feedback/error-state";
import { orNull } from "@/lib/api/errors";
import { getTrending } from "@/lib/api/server";
import { featuredOf, loadFeatured } from "./featured";
import { FeaturedStage } from "./featured-stage";

export async function FeaturedHero() {
  const [t, locale] = await Promise.all([getTranslations("home"), getLocale()]);
  const trending = await orNull(getTrending(locale));
  const items = await Promise.all(trending ? featuredOf(trending).map((media) => loadFeatured(locale, media)) : []);
  const hasScenes = items.length > 0;
  return (
    // Without the scenes the page starts below the bar at the top.
    <section aria-labelledby="featured-title" className={hasScenes ? undefined : "page-gutter pt-24"}>
      <h1 id="featured-title" className="sr-only">
        {t("featured")}
      </h1>
      {trending ? null : <ServerErrorState />}
      {/* Other titles are another stage: it starts from the first one. */}
      {hasScenes ? <FeaturedStage key={items.map(({ media: { mediaType, tmdbId } }) => `${mediaType}-${tmdbId}`).join()} items={items} /> : null}
    </section>
  );
}
