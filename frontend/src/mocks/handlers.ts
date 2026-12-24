import { http, HttpResponse } from "msw/http";
import type {
  AdminUser,
  AppLocale,
  ChangePasswordRequest,
  CreateUserRequest,
  DeleteAccountRequest,
  ErrorCode,
  FieldError,
  LibraryStatus,
  LoginRequest,
  MediaKey,
  MediaPage,
  MediaType,
  MovieDetail,
  Problem,
  Progress,
  ProgressPage,
  SaveProgressRequest,
  SeasonDetail,
  SetPasswordRequest,
  TvShowDetail,
  UpdateProfileRequest,
  UpdateUserRequest,
  UserPage,
  UserProfile,
} from "@/lib/api/types";
import { canManage, isAdmin } from "@/lib/roles";
import { ADMIN_EMAIL, ADMIN_PASSWORD, DEMO_EMAIL, DEMO_PASSWORD, SUPERADMIN_EMAIL, SUPERADMIN_PASSWORD } from "./accounts";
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

const newAccount = ({ createdAt, ...profile }: AdminUser, password: string): Account => ({
  profile,
  password,
  createdAt,
  favorites: [],
  watchlist: [],
  positions: [],
  removed: [],
});

const toAdminUser = ({ profile, createdAt }: Account): AdminUser => ({ ...profile, createdAt });

export function createMockState(): MockState {
  const shared = { lastName: "User", preferredLocale: "it" } as const;
  return {
    counter: 1,
    access: new Map(),
    refresh: new Map(),
    accounts: [
      {
        ...newAccount(
          { ...shared, id: mockUserId(1), email: DEMO_EMAIL, firstName: "Demo", role: "user", createdAt: "2026-12-01T10:00:00Z" },
          DEMO_PASSWORD,
        ),
        favorites: [{ mediaType: "movie", tmdbId: 27205 }],
        watchlist: [{ mediaType: "tv", tmdbId: 1396 }],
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
      newAccount(
        { ...shared, id: mockUserId(2), email: ADMIN_EMAIL, firstName: "Admin", role: "admin", createdAt: "2026-12-02T10:00:00Z" },
        ADMIN_PASSWORD,
      ),
      newAccount(
        { ...shared, id: mockUserId(3), email: SUPERADMIN_EMAIL, firstName: "Super", role: "superadmin", createdAt: "2026-12-03T10:00:00Z" },
        SUPERADMIN_PASSWORD,
      ),
      // Nobody logs in with these.
      ...MOCK_USERS.map((user) => newAccount(user, crypto.randomUUID())),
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

  const forAdmin = (run: Parameters<typeof forUser>[0]) =>
    forUser((account, info, url) => (isAdmin(account.profile.role) ? run(account, info, url) : problem("FORBIDDEN")));

  /** The routes on one account, which `run` receives in place of whoever is asking. */
  const forManaged = (run: (account: Account, info: Info) => Response | Promise<Response>) =>
    forAdmin((admin, info) => {
      const account = state.accounts.find(({ profile }) => profile.id === info.params.userId);
      if (!account) return problem("NOT_FOUND");
      return canManage(admin.profile.role, account.profile.role) ? run(account, info) : problem("FORBIDDEN");
    });

  const removeAccount = (account: Account) => {
    closeSessions(account.profile.id);
    state.accounts = state.accounts.filter((other) => other !== account);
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
        if (isAdmin(account.profile.role)) return problem("FORBIDDEN");
        const body = (await request.json()) as DeleteAccountRequest;
        if (body.password !== account.password) return problem("BAD_CREDENTIALS");
        removeAccount(account);
        return noContent(expiredHeaders());
      }),
    ),

    // The catalogue too is only for whoever has logged in.
    http.get(
      `${API}/catalog/trending`,
      forUser((_account, _info, url) => {
        return HttpResponse.json(mediaPage(byType(url.searchParams.get("mediaType")), url));
      }),
    ),
    http.get(
      `${API}/catalog/collections/:collection`,
      forUser((_account, { params }, url) => {
        const offset = { popular: 0, "top-rated": 2, latest: 4 }[params.collection as string] ?? 0;
        return HttpResponse.json(mediaPage(byType(url.searchParams.get("mediaType")), url, offset));
      }),
    ),
    http.get(
      `${API}/catalog/genres`,
      forUser((_account, _info, url) => {
        return HttpResponse.json(mockGenres(localeOf(url), url.searchParams.get("mediaType") as MediaType));
      }),
    ),
    http.get(
      `${API}/catalog/discover`,
      forUser((_account, _info, url) => {
        const genreId = Number(url.searchParams.get("genreId"));
        const entries = byType(url.searchParams.get("mediaType")).filter((entry) => entry.genreIds.includes(genreId));
        return HttpResponse.json(mediaPage(entries, url));
      }),
    ),
    http.get(
      `${API}/catalog/search`,
      forUser((_account, _info, url) => {
        const query = (url.searchParams.get("q") ?? "").toLowerCase();
        if (query === "error502") return problem("UPSTREAM_UNAVAILABLE");
        const entries = TITLES.filter((entry) =>
          Object.values(entry.title).some((title) => title.toLowerCase().includes(query)),
        );
        return HttpResponse.json(mediaPage(entries, url, 0, 1));
      }),
    ),
    http.get(
      `${API}/catalog/movies/:tmdbId`,
      forUser((_account, { params }, url) => {
        const locale = localeOf(url);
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
    ),
    http.get(
      `${API}/catalog/tv/:tmdbId`,
      forUser((_account, { params }, url) => {
        const locale = localeOf(url);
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
    ),
    http.get(
      `${API}/catalog/tv/:tmdbId/seasons/:seasonNumber`,
      forUser((_account, { params }, url) => {
        const locale = localeOf(url);
        const season = SEASONS[locale].find((entry) => entry.seasonNumber === Number(params.seasonNumber));
        if (!season || !findTitle("tv", Number(params.tmdbId))) return problem("NOT_FOUND");
        const body: SeasonDetail = {
          seasonNumber: season.seasonNumber,
          name: season.name,
          episodes: mockEpisodes(locale, season.seasonNumber, Number(params.tmdbId)),
        };
        return HttpResponse.json(body);
      }),
    ),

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
      forAdmin((_admin, _info, url) => {
        const query = (url.searchParams.get("q") ?? "").toLowerCase();
        const found = state.accounts
          .map(toAdminUser)
          .filter((entry) => [entry.email, entry.firstName, entry.lastName].some((text) => text.toLowerCase().includes(query)))
          .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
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
    http.post(
      `${API}/admin/users`,
      forAdmin(async (admin, { request }) => {
        const { password, role = "user", preferredLocale = "it", ...body } = (await request.json()) as CreateUserRequest;
        if (!canManage(admin.profile.role, role)) return problem("FORBIDDEN");
        const email = body.email.toLowerCase();
        if (state.accounts.some(({ profile }) => profile.email === email)) return problem("EMAIL_TAKEN");
        const account = newAccount(
          { ...body, id: crypto.randomUUID(), email, role, preferredLocale, createdAt: new Date().toISOString() },
          password,
        );
        state.accounts.push(account);
        return HttpResponse.json(toAdminUser(account), { status: 201 });
      }),
    ),
    http.patch(
      `${API}/admin/users/:userId`,
      forManaged(async (account, { request }) => {
        Object.assign(account.profile, (await request.json()) as UpdateUserRequest);
        return HttpResponse.json(toAdminUser(account));
      }),
    ),
    http.put(
      `${API}/admin/users/:userId/password`,
      forManaged(async (account, { request }) => {
        account.password = ((await request.json()) as SetPasswordRequest).password;
        closeSessions(account.profile.id);
        return noContent();
      }),
    ),
    http.delete(
      `${API}/admin/users/:userId`,
      forManaged((account) => {
        removeAccount(account);
        return noContent();
      }),
    ),
  ];
}
