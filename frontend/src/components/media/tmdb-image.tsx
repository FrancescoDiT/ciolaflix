"use client";

import { cn } from "cn";
import { ClapperboardIcon } from "lucide-react";
import Image from "next/image";
import { useState } from "react";

/** Il file di origine più piccolo che basta per ogni uso: next/image ne ricava poi le misure per lo schermo. */
const SOURCE_SIZE = { poster: "w500", backdrop: "w1280", still: "w300", profile: "w185" } as const;

type TmdbImageProps = {
  path: string | null;
  kind: keyof typeof SOURCE_SIZE;
  sizes: string;
  /** Vuoto quando il titolo è già scritto accanto all'immagine. */
  alt?: string;
  /** Solo per l'immagine principale della pagina. */
  preload?: boolean;
  className?: string;
};

/** Riempie il contenitore, che deve avere una posizione e una misura proprie. */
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
