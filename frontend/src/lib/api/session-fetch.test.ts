import { http } from "msw/http";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { problem } from "@/mocks/handlers";
import { mockApi } from "@/test/api";
import { api } from "./browser";
import { unwrap } from "./errors";
import { onSessionLost } from "./session-fetch";

const csrf = { header: { "X-XSRF-TOKEN": "" } };
const addFavorite = () =>
  unwrap(api.PUT("/me/favorites/{mediaType}/{tmdbId}", { params: { path: { mediaType: "movie", tmdbId: 603 }, ...csrf } }));

let server: ReturnType<typeof mockApi>;
beforeEach(() => {
  server = mockApi({ signedIn: true });
});

describe("session renewal", () => {
  it("ten requests with a 401 produce a single refresh and then succeed", async () => {
    server.state.access.clear();
    const results = await Promise.all(Array.from({ length: 10 }, () => unwrap(api.GET("/me"))));
    expect(results.every((user) => user.email === "demo@example.com")).toBe(true);
    const refreshes = server.sentTo("POST", "/auth/refresh");
    expect(refreshes).toHaveLength(1);
    // It outlives the page: the new token must reach the browser even if the page closes.
    expect(refreshes[0]?.keepalive).toBe(true);
    expect(server.sentTo("GET", "/me")).toHaveLength(20);
  });

  it("if the refresh is refused it notifies once and returns the original error", async () => {
    server.state.access.clear();
    server.state.refresh.clear();
    const lost = vi.fn();
    const stop = onSessionLost(lost);
    const results = await Promise.allSettled([unwrap(api.GET("/me")), unwrap(api.GET("/me/library/status"))]);
    stop();
    for (const result of results) expect(result).toMatchObject({ status: "rejected", reason: { code: "UNAUTHENTICATED" } });
    expect(lost).toHaveBeenCalledTimes(1);
  });

  it("a refused refresh is read to the end, or the browser would wait for it for ever", async () => {
    server.state.access.clear();
    server.state.refresh.clear();
    const answers: Response[] = [];
    const send = globalThis.fetch;
    vi.stubGlobal("fetch", async (...request: Parameters<typeof fetch>) => {
      const response = await send(...request);
      if (new Request(...request).url.endsWith("/auth/refresh")) answers.push(response);
      return response;
    });
    await expect(unwrap(api.GET("/me"))).rejects.toMatchObject({ code: "UNAUTHENTICATED" });
    expect(answers.map(({ bodyUsed }) => bodyUsed)).toEqual([true]);
  });

  it("a failure during the refresh does not count as a logout", async () => {
    server.state.access.clear();
    server.override(http.post("*/api/v1/auth/refresh", () => problem("INTERNAL")));
    const lost = vi.fn();
    const stop = onSessionLost(lost);
    await expect(unwrap(api.GET("/me"))).rejects.toMatchObject({ code: "INTERNAL", status: 500 });
    stop();
    expect(lost).not.toHaveBeenCalled();
  });

  it("wrong credentials do not trigger a refresh", async () => {
    const login = api.POST("/auth/login", { body: { email: "x@example.com", password: "wrong-password" }, params: csrf });
    await expect(unwrap(login)).rejects.toMatchObject({ code: "BAD_CREDENTIALS" });
    expect(server.sentTo("POST", "/auth/refresh")).toHaveLength(0);
  });
});

describe("CSRF", () => {
  it("writes send the header equal to the cookie, reads do not", async () => {
    await addFavorite();
    await unwrap(api.GET("/me"));
    const token = server.sentTo("PUT", "/me/favorites/movie/603")[0]?.headers.get("X-XSRF-TOKEN");
    expect(token).toBeTruthy();
    expect(document.cookie).toContain(`XSRF-TOKEN=${token}`);
    expect(server.sentTo("GET", "/me")[0]?.headers.has("X-XSRF-TOKEN")).toBe(false);
  });

  it("simultaneous writes request the token only once", async () => {
    await Promise.all([addFavorite(), addFavorite(), addFavorite()]);
    expect(server.sentTo("GET", "/auth/csrf")).toHaveLength(1);
  });

  it("with a refused token it requests a new one and tries again once", async () => {
    document.cookie = "XSRF-TOKEN=old; Path=/";
    let rejected = 0;
    server.override(
      http.put("*/api/v1/me/favorites/:mediaType/:tmdbId", ({ request }) => {
        if (request.headers.get("X-XSRF-TOKEN") !== "old") return undefined;
        rejected += 1;
        return problem("CSRF_INVALID");
      }),
    );
    await addFavorite();
    expect(rejected).toBe(1);
  });
});

it("a missing network becomes a NETWORK error", async () => {
  vi.stubGlobal("fetch", () => Promise.reject(new TypeError("offline")));
  await expect(unwrap(api.GET("/me"))).rejects.toMatchObject({ code: "NETWORK" });
});
