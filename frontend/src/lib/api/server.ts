import "server-only";

import createClient from "openapi-fetch";
import { cache } from "react";
import { unwrap } from "./errors";
import type { paths } from "./schema";
import type { AppLocale, CollectionName, MediaType } from "./types";

const CATALOG_REVALIDATE_SECONDS = 600;
const TIMEOUT_MS = 10_000;

/** Indirizzo interno e tempo massimo, uguali per tutte le chiamate dal server. */
export function backendRequest(cacheOptions: RequestInit) {
  return {
    baseUrl: `${process.env.BACKEND_INTERNAL_URL ?? "http://localhost:8080"}/api/v1`,
    fetch: (request: Request) => fetch(request, { ...cacheOptions, signal: AbortSignal.timeout(TIMEOUT_MS) }),
  };
}

/**
 * Client del solo catalogo pubblico: non riceve né inoltra i cookie dell'utente, così una risposta in cache non può
 * contenere dati personali.
 */
const catalogClient = (cacheOptions: RequestInit) => createClient<paths>(backendRequest(cacheOptions));

const cached = () => catalogClient({ next: { revalidate: CATALOG_REVALIDATE_SECONDS } });
const uncached = () => catalogClient({ cache: "no-store" });

// cache() evita di ripetere la stessa chiamata fra generateMetadata e pagina.
export const getTrending = cache((locale: AppLocale, mediaType?: MediaType, page = 1) =>
  unwrap(cached().GET("/catalog/trending", { params: { query: { locale, mediaType, page } } })),
);

export const getCollection = cache(
  (locale: AppLocale, mediaType: MediaType, collection: CollectionName, page = 1) =>
    unwrap(
      cached().GET("/catalog/collections/{collection}", {
        params: { path: { collection }, query: { locale, mediaType, page } },
      }),
    ),
);

export const getGenres = cache((locale: AppLocale, mediaType: MediaType) =>
  unwrap(cached().GET("/catalog/genres", { params: { query: { locale, mediaType } } })),
);

export const discover = cache((locale: AppLocale, mediaType: MediaType, genreId: number, page = 1) =>
  unwrap(cached().GET("/catalog/discover", { params: { query: { locale, mediaType, genreId, page } } })),
);

export const searchCatalog = cache((locale: AppLocale, q: string, page = 1) =>
  unwrap(uncached().GET("/catalog/search", { params: { query: { locale, q, page } } })),
);

export const getMovie = cache((locale: AppLocale, tmdbId: number) =>
  unwrap(cached().GET("/catalog/movies/{tmdbId}", { params: { path: { tmdbId }, query: { locale } } })),
);

export const getTvShow = cache((locale: AppLocale, tmdbId: number) =>
  unwrap(cached().GET("/catalog/tv/{tmdbId}", { params: { path: { tmdbId }, query: { locale } } })),
);

export const getSeason = cache((locale: AppLocale, tmdbId: number, seasonNumber: number) =>
  unwrap(
    cached().GET("/catalog/tv/{tmdbId}/seasons/{seasonNumber}", {
      params: { path: { tmdbId, seasonNumber }, query: { locale } },
    }),
  ),
);

// Mai in cache: l'indirizzo di un file può essere temporaneo.
export const getPlayback = cache(
  (locale: AppLocale, mediaType: MediaType, tmdbId: number, seasonNumber?: number, episodeNumber?: number) =>
    unwrap(
      uncached().GET("/playback/{mediaType}/{tmdbId}", {
        params: { path: { mediaType, tmdbId }, query: { locale, seasonNumber, episodeNumber } },
      }),
    ),
);
