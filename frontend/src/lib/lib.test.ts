import { describe, expect, it } from "vitest";
import { contentSecurityPolicy } from "./csp";
import { nonNegativeInt, pageParam, positiveInt } from "./params";
import { formatClock, progressPercent } from "./time";

describe("parametri dell'indirizzo", () => {
  it.each([
    [undefined, 1],
    ["3", 3],
    ["0", 1],
    ["-2", 1],
    ["abc", 1],
    ["1e3", 1],
    ["99999", 500],
    [["2", "7"], 2],
  ])("pagina %j diventa %i", (value, expected) => expect(pageParam(value)).toBe(expected));

  it("la stagione zero è valida, il genere zero no", () => {
    expect(nonNegativeInt("0")).toBe(0);
    expect(positiveInt("0")).toBeUndefined();
  });
});

describe("tempi", () => {
  it.each([
    [0, "0:00"],
    [754, "12:34"],
    [3754, "1:02:34"],
    [Number.NaN, "0:00"],
  ])("%d secondi si leggono %s", (seconds, expected) => expect(formatClock(seconds)).toBe(expected));

  it("la percentuale resta fra 0 e 100", () => {
    expect(progressPercent(12, 30)).toBe(40);
    expect(progressPercent(50, 30)).toBe(100);
    expect(progressPercent(5, 0)).toBe(0);
  });
});

it("un'origine non valida non può aggiungere direttive alla policy", () => {
  const policy = contentSecurityPolicy({
    nonce: "n",
    mediaOrigins: "https://media.example.com *; script-src https://evil.example.com/x",
  });
  expect(policy).toContain("media-src 'self' blob: https://media.example.com;");
  expect(policy).not.toContain("evil");
});
