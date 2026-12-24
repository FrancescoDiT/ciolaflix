import { describe, expect, it } from "vitest";
import { pageParam, positiveInt } from "./params";
import { formatClock, progressPercent } from "./time";

describe("address parameters", () => {
  it.each([
    [undefined, 1],
    ["3", 3],
    ["0", 1],
    ["-2", 1],
    ["abc", 1],
    ["1e3", 1],
    ["99999", 500],
    [["2", "7"], 2],
  ])("page %j becomes %i", (value, expected) => expect(pageParam(value)).toBe(expected));

  it("genre zero is not valid", () => {
    expect(positiveInt("0")).toBeUndefined();
  });
});

describe("times", () => {
  it.each([
    [0, "0:00"],
    [754, "12:34"],
    [3754, "1:02:34"],
    [Number.NaN, "0:00"],
  ])("%d seconds read as %s", (seconds, expected) => expect(formatClock(seconds)).toBe(expected));

  it("the percentage stays between 0 and 100", () => {
    expect(progressPercent(12, 30)).toBe(40);
    expect(progressPercent(50, 30)).toBe(100);
    expect(progressPercent(5, 0)).toBe(0);
  });
});
