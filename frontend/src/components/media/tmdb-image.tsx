"use client";

import { cn } from "cn";
import { ClapperboardIcon } from "lucide-react";
import Image from "next/image";
import { useState } from "react";

/** The smallest source file that suffices for each use: next/image then derives the sizes for the screen. */
const SOURCE_SIZE = { poster: "w500", backdrop: "w1280", wide: "w780", still: "w300", profile: "w185" } as const;

type TmdbImageProps = {
  path: string | null;
  kind: keyof typeof SOURCE_SIZE;
  sizes: string;
  /** Empty when the title is already written next to the image. */
  alt?: string;
  /** Only for the main image of the page. */
  preload?: boolean;
  /** For images that are on the screen as soon as the page opens. */
  isEager?: boolean;
  className?: string;
};

/** Fills its container, which must have its own position and size. */
export function TmdbImage({ path, kind, sizes, alt = "", preload = false, isEager = false, className }: TmdbImageProps) {
  const [failedPath, setFailedPath] = useState<string | null>(null);

  if (!path || failedPath === path) {
    return (
      <div
        data-testid="image-placeholder"
        role={alt ? "img" : undefined}
        aria-label={alt || undefined}
        aria-hidden={alt ? undefined : true}
        className={cn("absolute inset-0 grid place-items-center bg-card", kind === "backdrop" ? "text-card-foreground" : "text-muted-foreground", className)}
      >
        {/* A title that has no backdrop leaves a plain background. Where one was expected, the icon says that it is missing. */}
        {kind === "backdrop" && !path ? null : <ClapperboardIcon className="size-1/4 max-w-12" />}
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
      loading={isEager ? "eager" : undefined}
      fetchPriority={preload ? "high" : undefined}
      onError={() => setFailedPath(path)}
      className={cn("object-cover", className)}
    />
  );
}
