import { expect, it } from "vitest";
import { playerAddress } from "./player-address";

const episode = { seasonNumber: 2, episodeNumber: 5 };

it.each([
  [{ tmdbId: 27205, episode: null, locale: "it", startAt: null }, "/embed/movie/27205?lang=it"],
  [{ tmdbId: 27205, episode: null, locale: "en", startAt: 1860 }, "/embed/movie/27205?lang=en&startAt=1860"],
  [{ tmdbId: 1396, episode, locale: "it", startAt: null }, "/embed/tv/1396/2/5?lang=it"],
  [{ tmdbId: 1396, episode, locale: "en", startAt: 61.9 }, "/embed/tv/1396/2/5?lang=en&startAt=61"],
] as const)("%o gives %s", (target, address) => {
  expect(playerAddress(target)).toBe(address);
  expect(new URL(address, window.location.origin).origin).toBe(window.location.origin);
});
