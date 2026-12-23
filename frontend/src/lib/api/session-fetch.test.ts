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

describe("rinnovo della sessione", () => {
  it("dieci richieste con 401 producono un solo refresh e poi riescono", async () => {
    server.state.access.clear();
    const results = await Promise.all(Array.from({ length: 10 }, () => unwrap(api.GET("/me"))));
    expect(results.every((user) => user.email === "demo@example.com")).toBe(true);
    expect(server.sentTo("POST", "/auth/refresh")).toHaveLength(1);
    expect(server.sentTo("GET", "/me")).toHaveLength(20);
  });

  it("se il refresh è rifiutato avvisa una volta e restituisce l'errore originale", async () => {
    server.state.access.clear();
    server.state.refresh.clear();
    const lost = vi.fn();
    const stop = onSessionLost(lost);
    const results = await Promise.allSettled([unwrap(api.GET("/me")), unwrap(api.GET("/me/library/status"))]);
    stop();
    for (const result of results) expect(result).toMatchObject({ status: "rejected", reason: { code: "UNAUTHENTICATED" } });
    expect(lost).toHaveBeenCalledTimes(1);
  });

  it("un guasto durante il refresh non vale come disconnessione", async () => {
    server.state.access.clear();
    server.override(http.post("*/api/v1/auth/refresh", () => problem("INTERNAL")));
    const lost = vi.fn();
    const stop = onSessionLost(lost);
    await expect(unwrap(api.GET("/me"))).rejects.toMatchObject({ code: "INTERNAL", status: 500 });
    stop();
    expect(lost).not.toHaveBeenCalled();
  });

  it("credenziali errate non provocano un refresh", async () => {
    const login = api.POST("/auth/login", { body: { email: "x@example.com", password: "sbagliata" }, params: csrf });
    await expect(unwrap(login)).rejects.toMatchObject({ code: "BAD_CREDENTIALS" });
    expect(server.sentTo("POST", "/auth/refresh")).toHaveLength(0);
  });
});

describe("CSRF", () => {
  it("le scritture mandano l'header uguale al cookie, le letture no", async () => {
    await addFavorite();
    await unwrap(api.GET("/me"));
    const token = server.sentTo("PUT", "/me/favorites/movie/603")[0]?.headers.get("X-XSRF-TOKEN");
    expect(token).toBeTruthy();
    expect(document.cookie).toContain(`XSRF-TOKEN=${token}`);
    expect(server.sentTo("GET", "/me")[0]?.headers.has("X-XSRF-TOKEN")).toBe(false);
  });

  it("scritture contemporanee chiedono il token una volta sola", async () => {
    await Promise.all([addFavorite(), addFavorite(), addFavorite()]);
    expect(server.sentTo("GET", "/auth/csrf")).toHaveLength(1);
  });

  it("con un token rifiutato ne chiede uno nuovo e riprova una volta", async () => {
    document.cookie = "XSRF-TOKEN=vecchio; Path=/";
    let rejected = 0;
    server.override(
      http.put("*/api/v1/me/favorites/:mediaType/:tmdbId", ({ request }) => {
        if (request.headers.get("X-XSRF-TOKEN") !== "vecchio") return undefined;
        rejected += 1;
        return problem("CSRF_INVALID");
      }),
    );
    await addFavorite();
    expect(rejected).toBe(1);
  });
});

it("una rete assente diventa un errore NETWORK", async () => {
  vi.stubGlobal("fetch", () => Promise.reject(new TypeError("offline")));
  await expect(unwrap(api.GET("/me"))).rejects.toMatchObject({ code: "NETWORK" });
});
