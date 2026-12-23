import { http, HttpResponse } from "msw/http";
import type {
  AdminUser,
  AppLocale,
  ChangePasswordRequest,
  DeleteAccountRequest,
  ErrorCode,
  FieldError,
  LibraryStatus,
  LoginRequest,
  MediaKey,
  MediaPage,
  MediaType,
  MovieDetail,
  PlaybackSource,
  Problem,
  Progress,
  ProgressPage,
  SaveProgressRequest,
  SeasonDetail,
  SignupRequest,
  TvShowDetail,
  UpdateProfileRequest,
  UserPage,
  UserProfile,
} from "@/lib/api/types";
import { ADMIN_EMAIL, ADMIN_PASSWORD, DEMO_EMAIL, DEMO_PASSWORD } from "./accounts";
import {
  CAST,
  findTitle,
  MOCK_USERS,
  mockEpisodes,
  mockGenres,
  type MockTitle,
  mockUserId,
  SEASONS,
  TITLES,
  toSummary,
} from "./data";

/** One per movie or episode, most recent first. */
type Position = Omit<Progress, "status">;

type Session = { id: number; accountId: string };

type Account = {
  profile: UserProfile;
  password: string;
  createdAt: string;
  favorites: MediaKey[];
  watchlist: MediaKey[];
  positions: Position[];
  /** Titles removed from "continue watching": they come back at the next save. */
  removed: MediaKey[];
};

type MockState = {
  accounts: Account[];
  access: Map<string, Session>;
  refresh: Map<string, Session>;
  counter: number;
};

const TITLES_PER_PAGE = 20;
const USERS_PER_PAGE = 20;
const TOTAL_PAGES = 3;
const FINISHED_RATIO = 0.95;
const MAX_DURATION_SECONDS = 86_400;
const API = "*/api/v1";

export function createMockState(): MockState {
  return {
    counter: 1,
    access: new Map(),
    refresh: new Map(),
    accounts: [
      {
        password: DEMO_PASSWORD,
        createdAt: "2026-12-01T10:00:00Z",
        profile: { id: mockUserId(1), email: DEMO_EMAIL, firstName: "Demo", lastName: "User", preferredLocale: "it", role: "user" },
        favorites: [{ mediaType: "movie", tmdbId: 27205 }],
        watchlist: [{ mediaType: "tv", tmdbId: 1396 }],
        removed: [],
        positions: [
          {
            mediaType: "movie", tmdbId: 27205, positionSeconds: 12, durationSeconds: 30,
            seasonNumber: null, episodeNumber: null, updatedAt: "2026-12-20T20:00:00Z",
          },
          {
            mediaType: "tv", tmdbId: 1396, positionSeconds: 9, durationSeconds: 30,
            seasonNumber: 1, episodeNumber: 2, updatedAt: "2026-12-19T20:00:00Z",
          },
        ],
      },
      {
        password: ADMIN_PASSWORD,
        createdAt: "2026-12-02T10:00:00Z",
        profile: { id: mockUserId(2), email: ADMIN_EMAIL, firstName: "Admin", lastName: "User", preferredLocale: "it", role: "admin" },
        favorites: [],
        watchlist: [],
        positions: [],
        removed: [],
      },
    ],
  };
}

const STATUS: Record<ErrorCode, number> = {
  VALIDATION_FAILED: 400,
  INVALID_EPISODE: 400,
  UNAUTHENTICATED: 401,
  BAD_CREDENTIALS: 401,
  CSRF_INVALID: 403,
  FORBIDDEN: 403,
  NOT_FOUND: 404,
  EMAIL_TAKEN: 409,
  RATE_LIMITED: 429,
  UPSTREAM_UNAVAILABLE: 502,
  INTERNAL: 500,
};

export function problem(code: ErrorCode, errors?: FieldError[], headers?: Record<string, string>) {
  const body: Problem = { title: code, status: STATUS[code], code, errors };
  return HttpResponse.json(body, {
    status: STATUS[code],
    headers: { "Content-Type": "application/problem+json", ...headers },
  });
}

function cookieOf(request: Request, name: string): string | undefined {
  return request.headers
    .get("Cookie")
    ?.split("; ")
    .find((part) => part.startsWith(`${name}=`))
    ?.slice(name.length + 1);
}

const localeOf = (url: URL): AppLocale => (url.searchParams.get("locale") === "en" ? "en" : "it");
const pageOf = (url: URL) => Number(url.searchParams.get("page") ?? 1);
const isSame = (a: MediaKey, b: MediaKey) => a.mediaType === b.mediaType && a.tmdbId === b.tmdbId;

function rotate<T>(items: T[], by: number): T[] {
  const offset = items.length ? by % items.length : 0;
  return [...items.slice(offset), ...items.slice(0, offset)];
}

function mediaPage(entries: MockTitle[], url: URL, offset = 0, totalPages = TOTAL_PAGES): MediaPage {
  const page = pageOf(url);
  const pages = entries.length ? totalPages : 0;
  return {
    items: page <= pages ? rotate(entries, page - 1 + offset).slice(0, TITLES_PER_PAGE).map((entry) => toSummary(entry, localeOf(url))) : [],
    page,
    totalPages: pages,
    totalItems: entries.length * pages,
  };
}

const hasFinished = (position: Position) => position.positionSeconds >= position.durationSeconds * FINISHED_RATIO;

const withStatus = (position: Position): Progress => ({ ...position, status: hasFinished(position) ? "finished" : "watching" });

/** The first aired episode after this one, across seasons. */
function nextEpisode({ tmdbId, seasonNumber, episodeNumber }: Position) {
  const today = new Date().toISOString().slice(0, 10);
  return SEASONS.en
    .flatMap((season) => mockEpisodes("en", season.seasonNumber, tmdbId))
    .find(
      (episode) =>
        episode.airDate !== null &&
        episode.airDate <= today &&
        (episode.seasonNumber > Number(seasonNumber) ||
          (episode.seasonNumber === seasonNumber && episode.episodeNumber > Number(episodeNumber))),
    );
}

/** What to play for a title. For a TV show with a finished episode it is the next one, if it has aired. */
function toResume(positions: Position[], key: MediaKey): Progress | undefined {
  const latest = positions.find((position) => isSame(position, key));
  if (!latest) return undefined;
  const next = key.mediaType === "tv" && hasFinished(latest) ? nextEpisode(latest) : undefined;
  if (!next) return withStatus(latest);
  const { seasonNumber, episodeNumber } = next;
  return { ...latest, status: "next_up", positionSeconds: 0, durationSeconds: 0, seasonNumber, episodeNumber };
}

/** The same mock serves the tests and, through src/mocks/server.ts, development without a backend. */
export function createHandlers(state: MockState = createMockState()) {
  const accountOf = (request: Request): Account | undefined => {
    const session = state.access.get(cookieOf(request, "ciolaflix_access") ?? "");
    return state.accounts.find((account) => account.profile.id === session?.accountId);
  };

  const csrfRejected = (request: Request) => {
    const cookie = cookieOf(request, "XSRF-TOKEN");
    return !cookie || cookie !== request.headers.get("X-XSRF-TOKEN");
  };

  const sessionHeaders = (accountId: string, id = state.counter++) => {
    const access = `access-${state.counter++}`;
    const refresh = `refresh-${state.counter++}`;
    state.access.set(access, { id, accountId });
    state.refresh.set(refresh, { id, accountId });
    const headers = new Headers();
    headers.append("Set-Cookie", `ciolaflix_access=${access}; Path=/; HttpOnly; SameSite=Lax`);
    headers.append("Set-Cookie", `ciolaflix_refresh=${refresh}; Path=/api/v1/auth; HttpOnly; SameSite=Lax`);
    return headers;
  };

  const expiredHeaders = () => {
    const headers = new Headers();
    headers.append("Set-Cookie", "ciolaflix_access=; Path=/; Max-Age=0");
    headers.append("Set-Cookie", "ciolaflix_refresh=; Path=/api/v1/auth; Max-Age=0");
    return headers;
  };

  const closeSessions = (accountId: string, exceptId?: number) => {
    for (const tokens of [state.access, state.refresh]) {
      for (const [token, session] of tokens) {
        if (session.accountId === accountId && session.id !== exceptId) tokens.delete(token);
      }
    }
  };

  type Info = { request: Request; params: Record<string, string | readonly string[] | undefined> };

  /** Checks shared by the user routes: session, then CSRF on writes. */
  const forUser =
    (run: (account: Account, info: Info, url: URL) => Response | Promise<Response>) => (info: Info) => {
      const account = accountOf(info.request);
      if (!account) return problem("UNAUTHENTICATED");
      if (info.request.method !== "GET" && csrfRejected(info.request)) return problem("CSRF_INVALID");
      return run(account, info, new URL(info.request.url));
    };

  const keyOf = (params: Info["params"]): MediaKey => ({
    mediaType: params.mediaType as MediaType,
    tmdbId: Number(params.tmdbId),
  });
  const noContent = (headers?: Headers) => new HttpResponse(null, { status: 204, headers });
  const byType = (mediaType: string | null) =>
    mediaType ? TITLES.filter((entry) => entry.mediaType === mediaType) : TITLES;

  const savedList = (field: "favorites" | "watchlist") => [
    http.get(
      `${API}/me/${field}`,
      forUser((account, _info, url) => {
        const entries = account[field].flatMap((key) => findTitle(key.mediaType, key.tmdbId) ?? []);
        return HttpResponse.json(mediaPage(entries, url, 0, 1));
      }),
    ),
    http.put(
      `${API}/me/${field}/:mediaType/:tmdbId`,
      forUser((account, { params }) => {
        const key = keyOf(params);
        if (!findTitle(key.mediaType, key.tmdbId)) return problem("NOT_FOUND");
        account[field] = [key, ...account[field].filter((entry) => !isSame(entry, key))];
        return noContent();
      }),
    ),
    http.delete(
      `${API}/me/${field}/:mediaType/:tmdbId`,
      forUser((account, { params }) => {
        account[field] = account[field].filter((entry) => !isSame(entry, keyOf(params)));
        return noContent();
      }),
    ),
  ];

  return [
    http.get(
      `${API}/auth/csrf`,
      () =>
        new HttpResponse(null, {
          status: 204,
          headers: { "Set-Cookie": `XSRF-TOKEN=csrf-${state.counter++}; Path=/; SameSite=Lax` },
        }),
    ),
    http.post(`${API}/auth/signup`, async ({ request }) => {
      if (csrfRejected(request)) return problem("CSRF_INVALID");
      const body = (await request.json()) as SignupRequest;
      if (state.accounts.some((account) => account.profile.email === body.email.toLowerCase())) {
        return problem("EMAIL_TAKEN");
      }
      const profile: UserProfile = {
        id: mockUserId(state.accounts.length + 1),
        email: body.email.toLowerCase(),
        firstName: body.firstName,
        lastName: body.lastName,
        preferredLocale: body.preferredLocale ?? "it",
        role: "user",
      };
      state.accounts.push({
        profile,
        password: body.password,
        createdAt: new Date().toISOString(),
        favorites: [],
        watchlist: [],
        positions: [],
        removed: [],
      });
      return HttpResponse.json(profile, { status: 201, headers: sessionHeaders(profile.id) });
    }),
    http.post(`${API}/auth/login`, async ({ request }) => {
      if (csrfRejected(request)) return problem("CSRF_INVALID");
      const body = (await request.json()) as LoginRequest;
      if (body.email === "limit@example.com") return problem("RATE_LIMITED", undefined, { "Retry-After": "30" });
      const account = state.accounts.find(
        (entry) => entry.profile.email === body.email.toLowerCase() && entry.password === body.password,
      );
      if (!account) return problem("BAD_CREDENTIALS");
      return HttpResponse.json(account.profile, { headers: sessionHeaders(account.profile.id) });
    }),
    http.post(`${API}/auth/refresh`, ({ request }) => {
      if (csrfRejected(request)) return problem("CSRF_INVALID");
      const token = cookieOf(request, "ciolaflix_refresh") ?? "";
      const session = state.refresh.get(token);
      if (!session) return problem("UNAUTHENTICATED");
      state.refresh.delete(token);
      return noContent(sessionHeaders(session.accountId, session.id));
    }),
    http.post(`${API}/auth/logout`, ({ request }) => {
      if (csrfRejected(request)) return problem("CSRF_INVALID");
      state.access.delete(cookieOf(request, "ciolaflix_access") ?? "");
      state.refresh.delete(cookieOf(request, "ciolaflix_refresh") ?? "");
      return noContent(expiredHeaders());
    }),

    http.get(`${API}/me`, forUser((account) => HttpResponse.json(account.profile))),
    http.patch(
      `${API}/me`,
      forUser(async (account, { request }) => {
        Object.assign(account.profile, (await request.json()) as UpdateProfileRequest);
        return HttpResponse.json(account.profile);
      }),
    ),

    http.put(
      `${API}/me/password`,
      forUser(async (account, { request }) => {
        const body = (await request.json()) as ChangePasswordRequest;
        if (body.currentPassword !== account.password) return problem("BAD_CREDENTIALS");
        account.password = body.newPassword;
        closeSessions(account.profile.id);
        return noContent(sessionHeaders(account.profile.id));
      }),
    ),
    http.delete(
      `${API}/me/sessions/others`,
      forUser((account, { request }) => {
        closeSessions(account.profile.id, state.access.get(cookieOf(request, "ciolaflix_access") ?? "")?.id);
        return noContent();
      }),
    ),
    http.post(
      `${API}/me/deletion`,
      forUser(async (account, { request }) => {
        if (account.profile.role === "admin") return problem("FORBIDDEN");
        const body = (await request.json()) as DeleteAccountRequest;
        if (body.password !== account.password) return problem("BAD_CREDENTIALS");
        closeSessions(account.profile.id);
        state.accounts = state.accounts.filter((other) => other !== account);
        return noContent(expiredHeaders());
      }),
    ),

    http.get(`${API}/catalog/trending`, ({ request }) => {
      const url = new URL(request.url);
      return HttpResponse.json(mediaPage(byType(url.searchParams.get("mediaType")), url));
    }),
    http.get(`${API}/catalog/collections/:collection`, ({ request, params }) => {
      const url = new URL(request.url);
      const offset = { popular: 0, "top-rated": 2, latest: 4 }[params.collection as string] ?? 0;
      return HttpResponse.json(mediaPage(byType(url.searchParams.get("mediaType")), url, offset));
    }),
    http.get(`${API}/catalog/genres`, ({ request }) => {
      const url = new URL(request.url);
      return HttpResponse.json(mockGenres(localeOf(url), url.searchParams.get("mediaType") as MediaType));
    }),
    http.get(`${API}/catalog/discover`, ({ request }) => {
      const url = new URL(request.url);
      const genreId = Number(url.searchParams.get("genreId"));
      const entries = byType(url.searchParams.get("mediaType")).filter((entry) => entry.genreIds.includes(genreId));
      return HttpResponse.json(mediaPage(entries, url));
    }),
    http.get(`${API}/catalog/search`, ({ request }) => {
      const url = new URL(request.url);
      const query = (url.searchParams.get("q") ?? "").toLowerCase();
      if (query === "error502") return problem("UPSTREAM_UNAVAILABLE");
      const entries = TITLES.filter((entry) =>
        Object.values(entry.title).some((title) => title.toLowerCase().includes(query)),
      );
      return HttpResponse.json(mediaPage(entries, url, 0, 1));
    }),
    http.get(`${API}/catalog/movies/:tmdbId`, ({ request, params }) => {
      const locale = localeOf(new URL(request.url));
      const entry = findTitle("movie", Number(params.tmdbId));
      if (!entry) return problem("NOT_FOUND");
      const bare = entry.genreIds.length === 0;
      const body: MovieDetail = {
        media: toSummary(entry, locale),
        genres: mockGenres(locale, "movie").filter((genre) => entry.genreIds.includes(genre.id)),
        runtimeMinutes: entry.runtimeMinutes,
        directors: entry.people,
        cast: bare ? [] : CAST,
        similar: bare
          ? []
          : byType("movie").filter((other) => other !== entry).map((other) => toSummary(other, locale)),
      };
      return HttpResponse.json(body);
    }),
    http.get(`${API}/catalog/tv/:tmdbId`, ({ request, params }) => {
      const locale = localeOf(new URL(request.url));
      const entry = findTitle("tv", Number(params.tmdbId));
      if (!entry) return problem("NOT_FOUND");
      const body: TvShowDetail = {
        media: toSummary(entry, locale),
        genres: mockGenres(locale, "tv").filter((genre) => entry.genreIds.includes(genre.id)),
        creators: entry.people,
        cast: CAST,
        seasons: SEASONS[locale],
        numberOfSeasons: SEASONS.en.filter(({ seasonNumber }) => seasonNumber > 0).length,
        numberOfEpisodes: SEASONS.en.reduce((total, season) => total + (season.seasonNumber > 0 ? season.episodeCount : 0), 0),
        similar: byType("tv").filter((other) => other !== entry).map((other) => toSummary(other, locale)),
      };
      return HttpResponse.json(body);
    }),
    http.get(`${API}/catalog/tv/:tmdbId/seasons/:seasonNumber`, ({ request, params }) => {
      const locale = localeOf(new URL(request.url));
      const season = SEASONS[locale].find((entry) => entry.seasonNumber === Number(params.seasonNumber));
      if (!season || !findTitle("tv", Number(params.tmdbId))) return problem("NOT_FOUND");
      const body: SeasonDetail = {
        seasonNumber: season.seasonNumber,
        name: season.name,
        episodes: mockEpisodes(locale, season.seasonNumber, Number(params.tmdbId)),
      };
      return HttpResponse.json(body);
    }),

    http.get(
      `${API}/me/library/status`,
      forUser(({ favorites, watchlist }) => HttpResponse.json({ favorites, watchlist } satisfies LibraryStatus)),
    ),
    ...savedList("favorites"),
    ...savedList("watchlist"),
    http.get(
      `${API}/me/progress`,
      forUser((account, _info, url) => {
        const items = TITLES.flatMap((entry) => {
          const progress = toResume(account.positions, entry);
          const isListed = progress && progress.status !== "finished" && !account.removed.some((key) => isSame(key, entry));
          return isListed ? [{ media: toSummary(entry, localeOf(url)), progress }] : [];
        }).sort((a, b) => b.progress.updatedAt.localeCompare(a.progress.updatedAt));
        const page: ProgressPage = {
          items: pageOf(url) === 1 ? items : [],
          page: pageOf(url),
          totalPages: items.length ? 1 : 0,
          totalItems: items.length,
        };
        return HttpResponse.json(page);
      }),
    ),
    http.get(
      `${API}/me/progress/tv/:tmdbId/episodes`,
      forUser((account, { params }) => {
        const episodes = account.positions
          .filter((position) => isSame(position, { mediaType: "tv", tmdbId: Number(params.tmdbId) }))
          .sort(
            (a, b) =>
              Number(a.seasonNumber) - Number(b.seasonNumber) || Number(a.episodeNumber) - Number(b.episodeNumber),
          );
        return HttpResponse.json(episodes.map(withStatus));
      }),
    ),
    http.get(
      `${API}/me/progress/:mediaType/:tmdbId`,
      forUser((account, { params }) => {
        const progress = toResume(account.positions, keyOf(params));
        return progress ? HttpResponse.json(progress) : problem("NOT_FOUND");
      }),
    ),
    http.put(
      `${API}/me/progress/:mediaType/:tmdbId`,
      forUser(async (account, { request, params }) => {
        const key = keyOf(params);
        const body = (await request.json()) as SaveProgressRequest;
        const hasEpisode = body.seasonNumber !== undefined && body.episodeNumber !== undefined;
        if (hasEpisode !== (key.mediaType === "tv")) return problem("INVALID_EPISODE");
        if (body.durationSeconds > MAX_DURATION_SECONDS) return problem("VALIDATION_FAILED");
        const exists =
          findTitle(key.mediaType, key.tmdbId) &&
          (!hasEpisode ||
            mockEpisodes("en", body.seasonNumber ?? 0, key.tmdbId).some(({ episodeNumber }) => episodeNumber === body.episodeNumber));
        if (!exists) return problem("NOT_FOUND");
        const position: Position = {
          ...key,
          positionSeconds: Math.min(body.positionSeconds, body.durationSeconds),
          durationSeconds: body.durationSeconds,
          seasonNumber: body.seasonNumber ?? null,
          episodeNumber: body.episodeNumber ?? null,
          updatedAt: new Date().toISOString(),
        };
        account.positions = [
          position,
          ...account.positions.filter(
            (entry) =>
              !isSame(entry, key) ||
              entry.seasonNumber !== position.seasonNumber ||
              entry.episodeNumber !== position.episodeNumber,
          ),
        ];
        account.removed = account.removed.filter((entry) => !isSame(entry, key));
        return noContent();
      }),
    ),
    http.delete(
      `${API}/me/progress/:mediaType/:tmdbId`,
      forUser((account, { params }) => {
        account.removed = [...account.removed, keyOf(params)];
        return noContent();
      }),
    ),

    http.get(
      `${API}/admin/users`,
      forUser((account, _info, url) => {
        if (account.profile.role !== "admin") return problem("FORBIDDEN");
        const query = (url.searchParams.get("q") ?? "").toLowerCase();
        const registered: AdminUser[] = state.accounts.map(({ profile, createdAt }) => ({ ...profile, createdAt }));
        const found = [...registered.reverse(), ...MOCK_USERS].filter((entry) =>
          [entry.email, entry.firstName, entry.lastName].some((text) => text.toLowerCase().includes(query)),
        );
        const page = pageOf(url);
        const body: UserPage = {
          items: found.slice((page - 1) * USERS_PER_PAGE, page * USERS_PER_PAGE),
          page,
          totalPages: Math.ceil(found.length / USERS_PER_PAGE),
          totalItems: found.length,
        };
        return HttpResponse.json(body);
      }),
    ),

    http.get(`${API}/playback/:mediaType/:tmdbId`, ({ request, params }) => {
      const url = new URL(request.url);
      const id = Number(params.tmdbId);
      // One movie, a show with only its first season, and one with all of them.
      const hasFile = id === 27205 || id === 1399 || (id === 1396 && url.searchParams.get("seasonNumber") === "1");
      const body: PlaybackSource = hasFile
        ? { kind: "mp4", url: "/api/v1/mock-media/sample" }
        : { kind: "none", url: null };
      return HttpResponse.json(body);
    }),
  ];
}
