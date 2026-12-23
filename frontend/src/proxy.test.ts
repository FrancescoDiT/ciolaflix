// @vitest-environment node
import { NextRequest } from "next/server";
import { describe, expect, it } from "vitest";
import proxy from "./proxy";

function visit(path: string, headers: Record<string, string>) {
  const response = proxy(new NextRequest(`http://localhost:3000${path}`, { headers }));
  const location = response.headers.get("location");
  return { response, path: location && new URL(location).pathname + new URL(location).search };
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
  expect(first).toContain("frame-src https://www.youtube-nocookie.com;");
  expect(first).not.toBe(policy());
});
