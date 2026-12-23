import { getLocale, getTranslations } from "next-intl/server";
import { ServerErrorState } from "@/components/feedback/error-state";
import { Backdrop } from "@/components/media/backdrop";
import { LibraryButton } from "@/components/media/library-buttons";
import { RatingBadge } from "@/components/media/rating-badge";
import { Button } from "@/components/ui/button";
import { Link } from "@/i18n/navigation";
import { ApiError } from "@/lib/api/errors";
import { getTrending } from "@/lib/api/server";
import { mediaHref } from "@/lib/media-href";

/** Primo titolo di tendenza che ha uno sfondo. Usa la stessa chiamata della riga delle tendenze. */
export async function FeaturedHero() {
  const [t, tMedia, locale] = await Promise.all([getTranslations("home"), getTranslations("media"), getLocale()]);
  const trending = await getTrending(locale).catch((error: unknown) => {
    if (error instanceof ApiError) return null;
    throw error;
  });
  if (!trending) return <ServerErrorState className="pt-40" />;
  const media = trending.items.find((item) => item.backdropPath) ?? trending.items[0];
  if (!media) return null;

  return (
    <section
      aria-labelledby="featured-title"
      className="page-gutter relative isolate flex min-h-[34rem] flex-col justify-end pt-28 pb-12 sm:min-h-[78svh]"
    >
      <Backdrop path={media.backdropPath} />
      <p className="font-medium">{t("featured")}</p>
      <h1
        id="featured-title"
        className="text-brand mt-2 max-w-4xl pb-1 font-display text-[clamp(3.25rem,11vw,8.5rem)] leading-[0.86] font-black tracking-tight text-balance"
      >
        {media.title}
      </h1>
      <p className="mt-4 flex flex-wrap items-center gap-x-4 font-medium">
        <span>{[tMedia(media.mediaType), media.year].filter(Boolean).join(", ")}</span>
        <RatingBadge value={media.voteAverage} className="text-base" />
      </p>
      {media.overview ? <p className="mt-3 line-clamp-3 max-w-xl text-lg text-pretty">{media.overview}</p> : null}
      <div className="mt-6 flex items-center gap-3">
        <Button asChild variant="brand" size="lg">
          <Link href={mediaHref(media)}>{t("details")}</Link>
        </Button>
        <LibraryButton list="favorites" media={media} tone="surface" />
        <LibraryButton list="watchlist" media={media} tone="surface" />
      </div>
    </section>
  );
}
