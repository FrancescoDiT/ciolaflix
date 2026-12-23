import { expect, it } from "vitest";
import { loginHref, safeNext } from "./safe-next";

it.each([
  ["/movies/603?play=1", "/movies/603?play=1"],
  ["/en/settings", "/settings"],
  ["/it", "/"],
  ["https://evil.example.com", "/"],
  ["//evil.example.com", "/"],
  ["/\\evil.example.com", "/"],
  ["/it//evil.example.com", "/"],
  ["/\t/evil.example.com", "/"],
  ["javascript:alert(1)", "/"],
  ["/login?next=/login", "/"],
  [null, "/"],
])("%j porta a %s", (value, expected) => expect(safeNext(value)).toBe(expected));

it("dalla home il link di accesso resta pulito", () => {
  expect(loginHref("/")).toBe("/login");
  expect(loginHref("/tv/1396")).toEqual({ pathname: "/login", query: { next: "/tv/1396" } });
});
