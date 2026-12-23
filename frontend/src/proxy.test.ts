// @vitest-environment node
import { unstable_getResponseFromNextConfig } from "next/experimental/testing/server";
import { NextRequest } from "next/server";
import { describe, expect, it } from "vitest";
import nextConfig from "../next.config";
import proxy from "./proxy";

function visit(path: string, headers: Record<string, string>) {
  const response = proxy(new NextRequest(`http://localhost:3000${path}`, { headers }));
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
  ])("with Accept-Language %s leads to %s", (language, expected) => {
    expect(visit("/", { "accept-language": language }).path).toBe(expected);
  });

  it("the cookie takes precedence over the browser language", () => {
    expect(visit("/", { "accept-language": "en-US", cookie: "NEXT_LOCALE=it" }).path).toBe("/it");
  });

  it("keeps path and parameters", () => {
    expect(visit("/search?q=matrix", { "accept-language": "en" }).path).toBe("/en/search?q=matrix");
  });

  it("does not move anyone who already has a language in the address", () => {
    expect(visit("/it/movies", { "accept-language": "en" }).path).toBeNull();
  });
});

it("every response has a policy with a different nonce", () => {
  const policy = () => visit("/it", {}).response.headers.get("Content-Security-Policy") ?? "";
  const first = policy();
  expect(first).toMatch(/script-src 'self' 'nonce-[^']+' 'strict-dynamic'/);
  expect(first).not.toBe(policy());
});

it("allows the configured external streaming domain in frame-src", () => {
  const previous = process.env.NEXT_PUBLIC_STREAMING_DOMAIN;
  process.env.NEXT_PUBLIC_STREAMING_DOMAIN = "player.example.org";
  try {
    expect(visit("/it/movies/27205?play=1", {}).response.headers.get("Content-Security-Policy")).toContain(
      "frame-src 'self' https://player.example.org;",
    );
  } finally {
    if (previous === undefined) delete process.env.NEXT_PUBLIC_STREAMING_DOMAIN;
    else process.env.NEXT_PUBLIC_STREAMING_DOMAIN = previous;
  }
});

describe("player pages", () => {
  const PLAYER_PAGES = ["/embed/movie/27205?lang=en", "/embed/tv/1396/1/2?lang=it&startAt=60"];
  const OTHER_PAGES = ["/it", "/en/movies/27205?play=1", "/it/embed/movie/27205", "/it/embedded"];
  const policy = (path: string) => visit(path, {}).response.headers.get("Content-Security-Policy");

  it.each([...PLAYER_PAGES, "/embed"])("%s is not moved to a language", (path) => {
    const { response, path: location } = visit(path, { "accept-language": "en" });
    expect(location).toBeNull();
    expect(response.headers.get("x-middleware-rewrite")).toBeNull();
  });

  it("a path that only looks like one is moved", () => {
    expect(visit("/embedded", { "accept-language": "en" }).path).toBe("/en/embedded");
  });

  it.each(PLAYER_PAGES)("%s can be put in a frame by this site only", async (path) => {
    expect(policy(path)).toContain("frame-ancestors 'self'");
    expect((await configHeaders(path)).get("X-Frame-Options")).toBe("SAMEORIGIN");
  });

  it.each(OTHER_PAGES)("%s cannot be put in a frame", async (path) => {
    expect(policy(path)).toContain("frame-ancestors 'none'");
    expect((await configHeaders(path)).get("X-Frame-Options")).toBe("DENY");
  });

  it("they have the same script policy as the others", () => {
    expect(policy("/embed/movie/1")).toMatch(/script-src 'self' 'nonce-[^']+' 'strict-dynamic';/);
  });
});
