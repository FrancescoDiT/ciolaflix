"use client";

import { cn } from "cn";
import { BookmarkIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import { PulseHeart } from "@/components/react-bits/pulse-heart";
import { buttonVariants } from "@/components/ui/button";
import { useLibraryToggle } from "@/features/library/use-library";
import type { MediaSummary } from "@/lib/api/types";
import type { SavedList } from "@/lib/query-keys";
import { cardActionClass } from "./card-frame";

const LABELS = {
  favorites: { name: "favorite", add: "addFavorite", remove: "removeFavorite" },
  watchlist: { name: "watchlist", add: "addWatchlist", remove: "removeWatchlist" },
} as const;

/** A saved title has the opposite colours: it is recognised on any poster and on the coloured fields. */
const TONES = {
  /** Over a poster, which can be any colour. */
  image: `${cardActionClass} not-touch:data-[saved=true]:bg-paper not-touch:data-[saved=true]:text-ink`,
  /** Next to the page's buttons, in the theme colours. */
  surface: `${buttonVariants({ variant: "outline", size: "icon" })} data-[saved=true]:border-foreground data-[saved=true]:bg-foreground data-[saved=true]:text-background`,
} as const;

export function LibraryButton({
  list,
  media,
  tone = "image",
  className,
}: {
  list: SavedList;
  media: Pick<MediaSummary, "mediaType" | "tmdbId" | "title">;
  tone?: keyof typeof TONES;
  className?: string;
}) {
  const t = useTranslations("media");
  const { isSaved, toggle } = useLibraryToggle(list, media);
  const { name, add, remove } = LABELS[list];
  const props = {
    onClick: () => void toggle(),
    "data-saved": isSaved,
    "aria-label": t(isSaved ? remove : add, { title: media.title }),
    title: t(name),
    className: cn(TONES[tone], className),
  };

  if (list === "favorites") return <PulseHeart liked={isSaved} {...props} />;
  return (
    <button type="button" {...props}>
      <BookmarkIcon aria-hidden="true" className={cn("size-5", isSaved && "fill-current")} />
    </button>
  );
}
