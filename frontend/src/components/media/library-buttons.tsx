"use client";

import { cn } from "cn";
import { BookmarkIcon, HeartIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import { useLibraryToggle } from "@/features/library/use-library";
import type { MediaSummary } from "@/lib/api/types";
import type { SavedList } from "@/lib/query-keys";

const LISTS = {
  favorites: { icon: HeartIcon, add: "addFavorite", remove: "removeFavorite", active: "fill-pink-600 text-pink-600 dark:fill-pink-400 dark:text-pink-400", activeOnImage: "fill-pink-400 text-pink-400" },
  watchlist: { icon: BookmarkIcon, add: "addWatchlist", remove: "removeWatchlist", active: "fill-cyan-700 text-cyan-700 dark:fill-cyan-400 dark:text-cyan-400", activeOnImage: "fill-cyan-400 text-cyan-400" },
} as const;

const TONES = {
  /** Sopra una locandina, che può avere qualsiasi colore. */
  image: "size-10 bg-neutral-950/75 text-white hover:bg-neutral-950",
  /** Accanto ai pulsanti della pagina, con i colori del tema. */
  surface: "size-11 border border-input bg-background/60 text-foreground hover:bg-accent",
} as const;

export function LibraryButton({
  list,
  media,
  tone = "image",
}: {
  list: SavedList;
  media: Pick<MediaSummary, "mediaType" | "tmdbId" | "title">;
  tone?: keyof typeof TONES;
}) {
  const t = useTranslations("media");
  const { isSaved, toggle } = useLibraryToggle(list, media);
  const { icon: Icon, add, remove, active, activeOnImage } = LISTS[list];

  return (
    <button
      type="button"
      onClick={() => void toggle()}
      data-saved={isSaved}
      aria-label={t(isSaved ? remove : add, { title: media.title })}
      title={t(list === "favorites" ? "favorite" : "watchlist")}
      className={cn(
        "grid shrink-0 place-items-center rounded-full transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring",
        TONES[tone],
      )}
    >
      <Icon aria-hidden="true" className={cn("size-5 transition", isSaved && (tone === "image" ? activeOnImage : active))} />
    </button>
  );
}
