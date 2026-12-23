import { afterEach, expect, it, vi } from "vitest";
import { playerAddress } from "./player-address";

const episode = { seasonNumber: 2, episodeNumber: 5 };

afterEach(() => vi.unstubAllEnvs());

it.each([
  [{ tmdbId: 27205, episode: null, locale: "it", startAt: null }, "/embed/movie/27205?lang=it"],
  [{ tmdbId: 27205, episode: null, locale: "en", startAt: 1860 }, "/embed/movie/27205?lang=en&startAt=1860"],
  [{ tmdbId: 1396, episode, locale: "it", startAt: null }, "/embed/tv/1396/2/5?lang=it"],
  [{ tmdbId: 1396, episode, locale: "en", startAt: 61.9 }, "/embed/tv/1396/2/5?lang=en&startAt=61"],
] as const)("%o gives %s", (target, address) => {
  vi.stubEnv("NEXT_PUBLIC_STREAMING_DOMAIN", "");
  expect(playerAddress(target)).toBe(address);
  expect(new URL(address, window.location.origin).origin).toBe(window.location.origin);
});

it.each([
  [{ tmdbId: 27205, episode: null, locale: "it", startAt: null }, "https://player.example.org/movie/27205?lang=it"],
  [{ tmdbId: 27205, episode: null, locale: "en", startAt: 1860 }, "https://player.example.org/movie/27205?lang=en&startAt=1860"],
  [{ tmdbId: 1396, episode, locale: "it", startAt: null }, "https://player.example.org/tv/1396/2/5?lang=it"],
  [{ tmdbId: 1396, episode, locale: "en", startAt: 61.9 }, "https://player.example.org/tv/1396/2/5?lang=en&startAt=61"],
] as const)("with an external domain, %o gives %s", (target, address) => {
  vi.stubEnv("NEXT_PUBLIC_STREAMING_DOMAIN", "player.example.org");
  expect(playerAddress(target)).toBe(address);
  expect(new URL(address).origin).toBe("https://player.example.org");
});
