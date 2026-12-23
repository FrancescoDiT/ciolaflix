import { describe, expect, it } from "vitest";
import en from "../../messages/en.json";
import italian from "../../messages/it.json";
import { fitTitle } from "./fit-title";
import { episodeLabel, formatRuntime, mainCast, orderGenres, seasonLabel, visibleSeasons } from "./media-format";

describe("how titles are described", () => {
  it.each([
    [112, "1h 52m"],
    [50, "50m"],
    [120, "2h 0m"],
    [0, null],
    [null, null],
    [undefined, null],
  ])("%s minutes read as %s", (minutes, expected) => expect(formatRuntime(minutes)).toBe(expected));

  it("an episode has a code and, if known, its title", () => {
    expect(episodeLabel({ seasonNumber: 1, episodeNumber: 2 }, "Cat")).toBe("S1:E2 • Cat");
    expect(episodeLabel({ seasonNumber: 1, episodeNumber: 2 })).toBe("S1:E2");
  });

  it("a season says how many episodes it has", () => {
    expect(seasonLabel({ name: "Season 1", episodeCount: 10 })).toBe("Season 1 (10 ep)");
  });

  it("specials and empty seasons are hidden", () => {
    const season = (seasonNumber: number, episodeCount: number) => ({ seasonNumber, episodeCount, name: "" });
    const seasons = [season(0, 4), season(2, 8), season(1, 10), season(3, 0)];
    expect(visibleSeasons(seasons).map(({ seasonNumber }) => seasonNumber)).toEqual([1, 2]);
  });

  it("the cast stops at five", () => {
    const cast = Array.from({ length: 8 }, (_, index) => ({ name: String(index), character: null, profilePath: null }));
    expect(mainCast(cast).map(({ name }) => name)).toEqual(["0", "1", "2", "3", "4"]);
  });

  it("genres keep the order of the first version, with new ones at the end", () => {
    const genres = [37, 1, 35, 28].map((id) => ({ id, name: String(id) }));
    expect(orderGenres(genres, "movie").map(({ id }) => id)).toEqual([28, 35, 37, 1]);
  });

  it.each([...Object.values(italian.genres), ...Object.values(en.genres)])("as a page title %s never breaks inside a word", (name) => {
    const { lines, scale } = fitTitle(name);
    expect(lines.map(({ text }) => text).join(" ")).toBe(name);
    // Only the smallest size lets a word break: these are all large.
    expect(scale).toBeGreaterThan(0.7);
  });
});
