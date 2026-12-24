import "server-only";

import { cookies } from "next/headers";
import createClient from "openapi-fetch";
import { cache } from "react";
import { unwrap } from "./errors";
import type { paths } from "./schema";
import type { AppLocale, CollectionName, MediaType } from "./types";

/** Opens pages and API for a few minutes. Only the browser can renew it, because the refresh cookie does not reach pages. */
export const ACCESS_COOKIE = "ciolaflix_access";
const TIMEOUT_MS = 10_000;

/** Encoded, because a cookie written by hand can hold what no header accepts. A real one stays as it is. */
export const withSession = (token: string) => ({ Cookie: `${ACCESS_COOKIE}=${encodeURIComponent(token)}` });

/**
 * For every call from the server: internal address and time limit. No answer is kept, because what is meant for whoever has logged in
 * cannot go into a cache shared by everybody. For the catalogue the backend has one of its own.
 */
export const backendClient = (headers?: Record<string, string>) =>
  createClient<paths>({
    baseUrl: `${process.env.BACKEND_INTERNAL_URL ?? "http://localhost:8080"}/api/v1`,
    headers,
    fetch: (request: Request) => fetch(request, { cache: "no-store", signal: AbortSignal.timeout(TIMEOUT_MS) }),
  });

/** The catalogue, as whoever requests the page. The backend gets no other cookie of theirs. */
async function catalog() {
  const token = (await cookies()).get(ACCESS_COOKIE)?.value;
  return backendClient(token ? withSession(token) : undefined);
}

// cache() avoids repeating the same call between generateMetadata and the page.
export const getTrending = cache(async (locale: AppLocale, mediaType?: MediaType, page = 1) =>
  unwrap((await catalog()).GET("/catalog/trending", { params: { query: { locale, mediaType, page } } })),
);

export const getCollection = cache(
  async (locale: AppLocale, mediaType: MediaType, collection: CollectionName, page = 1) =>
    unwrap(
      (await catalog()).GET("/catalog/collections/{collection}", {
        params: { path: { collection }, query: { locale, mediaType, page } },
      }),
    ),
);

export const getGenres = cache(async (locale: AppLocale, mediaType: MediaType) =>
  unwrap((await catalog()).GET("/catalog/genres", { params: { query: { locale, mediaType } } })),
);

export const discover = cache(async (locale: AppLocale, mediaType: MediaType, genreId: number, page = 1) =>
  unwrap((await catalog()).GET("/catalog/discover", { params: { query: { locale, mediaType, genreId, page } } })),
);

export const searchCatalog = cache(async (locale: AppLocale, q: string, page = 1) =>
  unwrap((await catalog()).GET("/catalog/search", { params: { query: { locale, q, page } } })),
);

export const getMovie = cache(async (locale: AppLocale, tmdbId: number) =>
  unwrap((await catalog()).GET("/catalog/movies/{tmdbId}", { params: { path: { tmdbId }, query: { locale } } })),
);

export const getTvShow = cache(async (locale: AppLocale, tmdbId: number) =>
  unwrap((await catalog()).GET("/catalog/tv/{tmdbId}", { params: { path: { tmdbId }, query: { locale } } })),
);

export const getSeason = cache(async (locale: AppLocale, tmdbId: number, seasonNumber: number) =>
  unwrap(
    (await catalog()).GET("/catalog/tv/{tmdbId}/seasons/{seasonNumber}", {
      params: { path: { tmdbId, seasonNumber }, query: { locale } },
    }),
  ),
);
