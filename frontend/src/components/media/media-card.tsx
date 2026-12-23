import { useTranslations } from "next-intl";
import type { MediaSummary } from "@/lib/api/types";
import { mediaHref } from "@/lib/media-href";
import type { SavedList } from "@/lib/query-keys";
import { CardFrame } from "./card-frame";
import { LibraryButton } from "./library-buttons";
import { RatingBadge } from "./rating-badge";
import { TmdbImage } from "./tmdb-image";

/** With 45vw or more next/image would leave out the 256 px file, the right one for most desktop screens. */
const POSTER_SIZES = "(min-width: 640px) 212px, 40vw";

type MediaCardProps = {
  media: MediaSummary;
  isEager?: boolean;
  /** The list that stays at hand on touch screens, where there is room for one button. */
  touchList?: SavedList;
};

export function MediaCard({ media, isEager, touchList = "favorites" }: MediaCardProps) {
  const t = useTranslations("media");
  return (
    <CardFrame
      media={media}
      href={mediaHref(media)}
      image={<TmdbImage path={media.posterPath} kind="poster" sizes={POSTER_SIZES} isEager={isEager} />}
      details={
        <>
          <span>{[t(media.mediaType), media.year].filter(Boolean).join(", ")}</span>
          <RatingBadge value={media.voteAverage} className="text-foreground max-[22.5rem]:text-[0.8125rem]" />
        </>
      }
      actions={
        <>
          {(["favorites", "watchlist"] as const).map((list) => (
            <LibraryButton key={list} list={list} media={media} className={list === touchList ? undefined : "touch:hidden"} />
          ))}
        </>
      }
    />
  );
}
