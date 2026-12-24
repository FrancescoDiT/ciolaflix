// @vitest-environment node
import { unstable_doesMiddlewareMatch, unstable_getResponseFromNextConfig } from "next/experimental/testing/server";
import { NextRequest } from "next/server";
import { readdirSync } from "node:fs";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { http } from "msw/http";
import nextConfig from "../next.config";
import { mockUserId } from "./mocks/data";
import { problem } from "./mocks/handlers";
import proxy, { config } from "./proxy";
import { mockApi } from "./test/api";

const SESSION = "ciolaflix_access=access-test";

let server: ReturnType<typeof mockApi>;
beforeEach(() => {
  server = mockApi();
  server.state.access.set("access-test", { id: 0, accountId: mockUserId(1) });
});

async function visit(path: string, headers: Record<string, string> = {}) {
  const response = await proxy(new NextRequest(`http://localhost:3000${path}`, { headers }));
  const location = response.headers.get("location");
  return { response, path: location && new URL(location).pathname + new URL(location).search };
}

async function configHeaders(path: string) {
  return (await unstable_getResponseFromNextConfig({ url: `http://localhost:3000${path}`, nextConfig })).headers;
}

describe("automatic language", () => {
  it.each([
    ["en-US,en;q=0.9", "/en"],
    ["it-IT,it;q=0.9,en;q=0.8", "/it"],
    ["fr-FR,fr;q=0.9", "/it"],
  ])("with Accept-Language %s leads to %s", async (language, expected) => {
    expect((await visit("/", { "accept-language": language })).path).toBe(expected);
  });

  it("the cookie takes precedence over the browser language", async () => {
    expect((await visit("/", { "accept-language": "en-US", cookie: "NEXT_LOCALE=it" })).path).toBe("/it");
  });

  it("keeps path and parameters", async () => {
    expect((await visit("/search?q=matrix", { "accept-language": "en" })).path).toBe("/en/search?q=matrix");
  });

  it("does not move anyone who already has a language in the address", async () => {
    expect((await visit("/it/movies", { "accept-language": "en", cookie: SESSION })).path).toBeNull();
  });
});

describe("whoever has not logged in", () => {
  it.each([
    ["/it", "/it/login"],
    ["/en/movies", "/en/login?next=%2Fmovies"],
    ["/it/movies/603?play=1", "/it/login?next=%2Fmovies%2F603%3Fplay%3D1"],
    ["/it/admin/users?q=ada&page=2", "/it/login?next=%2Fadmin%2Fusers%3Fq%3Dada%26page%3D2"],
    ["/it/signup", "/it/login?next=%2Fsignup"],
    ["/it/x.y", "/it/login?next=%2Fx.y"],
    ["/it/login/more", "/it/login?next=%2Flogin%2Fmore"],
    ["/it//evil.example.com", "/it/login"],
  ])("from %s goes to %s", async (path, expected) => {
    const { response, path: location } = await visit(path);
    expect(response.status).toBe(307);
    expect(location).toBe(expected);
    expect(response.headers.get("Content-Security-Policy")).toContain("frame-ancestors 'none'");
    expect(server.sent).toEqual([]);
  });

  it.each(["/it/login", "/en/login?next=%2Fmovies"])("opens %s, without the server being asked", async (path) => {
    expect((await visit(path)).path).toBeNull();
    expect(server.sent).toEqual([]);
  });

  it.each(["invented", "", "access-test%0d%0aX-Other:%201", "è"])("does not get in with an invented cookie (%j)", async (value) => {
    const cookie = `ciolaflix_access=${encodeURIComponent(value)}`;
    expect((await visit("/it/movies", { cookie })).path).toBe("/it/login?next=%2Fmovies");
  });

  it("does not get in with a cookie that the server finds wrong for another reason", async () => {
    server.override(http.get("*/api/v1/me", () => problem("VALIDATION_FAILED")));
    expect((await visit("/it", { cookie: SESSION })).path).toBe("/it/login");
  });
});

describe("whoever has logged in", () => {
  it.each(["/it", "/en/movies/603?play=1", "/it/does-not-exist", "/it/login"])("opens %s", async (path) => {
    expect((await visit(path, { cookie: SESSION })).path).toBeNull();
  });

  it("is known by the access cookie alone, which is all that the server gets", async () => {
    await visit("/it", { cookie: `NEXT_LOCALE=it; ${SESSION}; XSRF-TOKEN=secret` });
    expect(server.sent.map(({ path, headers }) => [path, headers.get("Cookie")])).toEqual([["/me", SESSION]]);
  });

  it.each([
    ["answers with an error", () => server.override(http.get("*/api/v1/me", () => problem("INTERNAL")))],
    ["does not answer", () => vi.stubGlobal("fetch", () => Promise.reject(new TypeError("fetch failed")))],
  ])("is not sent to the login page when the server %s", async (_case, fail) => {
    fail();
    expect((await visit("/it/movies", { cookie: SESSION })).path).toBeNull();
  });
});

it("only the API and the files are left out, and a dot in the address does not make a file", () => {
  const isGuarded = (url: string) => unstable_doesMiddlewareMatch({ config, nextConfig, url });
  for (const file of readdirSync("public")) expect(isGuarded(`/${file}`), file).toBe(false);
  for (const path of ["/api/v1/me", "/_next/static/chunks/main.js", "/_next/image"]) expect(isGuarded(path), path).toBe(false);
  for (const path of ["/", "/it", "/it/x.y", "/it/movies/603.png", "/it/favicon-16x16.png", "/favicon-16x16.png/movies", "/apis"]) {
    expect(isGuarded(path), path).toBe(true);
  }
});

it("every response has a policy with a different nonce", async () => {
  const policy = async () => (await visit("/it", { cookie: SESSION })).response.headers.get("Content-Security-Policy") ?? "";
  const first = await policy();
  expect(first).toMatch(/script-src 'self' 'nonce-[^']+' 'strict-dynamic'/);
  expect(first).not.toBe(await policy());
});

it("allows the configured external streaming domain in frame-src", async () => {
  const previous = process.env.NEXT_PUBLIC_STREAMING_DOMAIN;
  process.env.NEXT_PUBLIC_STREAMING_DOMAIN = "player.example.org";
  try {
    const { response } = await visit("/it/movies/27205?play=1", { cookie: SESSION });
    expect(response.headers.get("Content-Security-Policy")).toContain("frame-src https://player.example.org;");
  } finally {
    if (previous === undefined) delete process.env.NEXT_PUBLIC_STREAMING_DOMAIN;
    else process.env.NEXT_PUBLIC_STREAMING_DOMAIN = previous;
  }
});

it.each(["/it", "/en/movies/27205?play=1"])("%s cannot be put in a frame", async (path) => {
  expect((await visit(path, { cookie: SESSION })).response.headers.get("Content-Security-Policy")).toContain("frame-ancestors 'none'");
  expect((await configHeaders(path)).get("X-Frame-Options")).toBe("DENY");
});
