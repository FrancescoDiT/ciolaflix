"use client";

import { cn } from "cn";
import { ClapperboardIcon } from "lucide-react";
import Image from "next/image";
import { useState } from "react";

/** The smallest source file that suffices for each use: next/image then derives the sizes for the screen. */
const SOURCE_SIZE = { poster: "w500", backdrop: "w1280", still: "w300", profile: "w185" } as const;

type TmdbImageProps = {
  path: string | null;
  kind: keyof typeof SOURCE_SIZE;
  sizes: string;
  /** Empty when the title is already written next to the image. */
  alt?: string;
  /** Only for the main image of the page. */
  preload?: boolean;
  className?: string;
};

/** Fills its container, which must have its own position and size. */
export function TmdbImage({ path, kind, sizes, alt = "", preload = false, className }: TmdbImageProps) {
  const [failedPath, setFailedPath] = useState<string | null>(null);

  if (!path || failedPath === path) {
    return (
      <div
        data-testid="image-placeholder"
        role={alt ? "img" : undefined}
        aria-label={alt || undefined}
        aria-hidden={alt ? undefined : true}
        className={cn(
          "absolute inset-0 grid place-items-center bg-linear-to-br from-cyan-400/15 via-purple-400/15 to-pink-400/15 text-muted-foreground",
          className,
        )}
      >
        {kind === "backdrop" ? null : <ClapperboardIcon className="size-1/4 max-w-12 opacity-60" />}
      </div>
    );
  }

  return (
    <Image
      src={`https://image.tmdb.org/t/p/${SOURCE_SIZE[kind]}${path}`}
      alt={alt}
      fill
      sizes={sizes}
      preload={preload}
      fetchPriority={preload ? "high" : undefined}
      onError={() => setFailedPath(path)}
      className={cn("object-cover", className)}
    />
  );
}
