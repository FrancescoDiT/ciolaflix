// @vitest-environment node
import { NextRequest } from "next/server";
import { describe, expect, it } from "vitest";
import proxy from "./proxy";

function visit(path: string, headers: Record<string, string>) {
  const response = proxy(new NextRequest(`http://localhost:3000${path}`, { headers }));
  const location = response.headers.get("location");
  return { response, path: location && new URL(location).pathname + new URL(location).search };
}

describe("lingua automatica", () => {
  it.each([
    ["en-US,en;q=0.9", "/en"],
    ["it-IT,it;q=0.9,en;q=0.8", "/it"],
    ["fr-FR,fr;q=0.9", "/it"],
  ])("con Accept-Language %s porta a %s", (language, expected) => {
    expect(visit("/", { "accept-language": language }).path).toBe(expected);
  });

  it("il cookie prevale sulla lingua del browser", () => {
    expect(visit("/", { "accept-language": "en-US", cookie: "NEXT_LOCALE=it" }).path).toBe("/it");
  });

  it("conserva percorso e parametri", () => {
    expect(visit("/search?q=matrix", { "accept-language": "en" }).path).toBe("/en/search?q=matrix");
  });

  it("non sposta chi ha già una lingua nell'indirizzo", () => {
    expect(visit("/it/movies", { "accept-language": "en" }).path).toBeNull();
  });
});

it("ogni risposta ha una policy con un nonce diverso", () => {
  const policy = () => visit("/it", {}).response.headers.get("Content-Security-Policy") ?? "";
  const first = policy();
  expect(first).toMatch(/script-src 'self' 'nonce-[^']+' 'strict-dynamic'/);
  expect(first).toContain("frame-src https://www.youtube-nocookie.com;");
  expect(first).not.toBe(policy());
});
