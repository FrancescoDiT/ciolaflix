import { render, screen, within } from "@testing-library/react";
import { createTranslator } from "next-intl";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { AppLocale } from "@/lib/api/types";
import { mockApi } from "@/test/api";
import { messages } from "@/test/render";
import MoviePlayerPage from "./movie/[id]/page";
import EpisodePlayerPage from "./tv/[id]/[season]/[episode]/page";

vi.mock("next-intl/server", () => ({
  getMessages: async ({ locale }: { locale: AppLocale }) => messages[locale],
  getTranslations: async ({ locale, namespace }: { locale: AppLocale; namespace: "player" }) =>
    createTranslator({ locale, messages: messages[locale], namespace }),
}));

const player = vi.hoisted(() => vi.fn((_props: object) => null));
vi.mock("@/features/player/video-player", () => ({ VideoPlayer: player }));

type Query = Record<string, string | string[]>;

/** Renders the page as the server does: the player page is itself an async component. */
async function open(page: Promise<React.ReactElement>) {
  const { type, props } = (await page) as React.ReactElement<object> & { type: (props: object) => Promise<React.ReactElement> };
  return render(await type(props));
}

const openMovie = (id: string, query: Query = {}) =>
  open(MoviePlayerPage({ params: Promise.resolve({ id }), searchParams: Promise.resolve(query) }));

const openEpisode = (id: string, season: string, episode: string, query: Query = {}) =>
  open(EpisodePlayerPage({ params: Promise.resolve({ id, season, episode }), searchParams: Promise.resolve(query) }));

const NOT_FOUND = expect.objectContaining({ digest: expect.stringContaining("404") });

beforeEach(() => {
  vi.stubEnv("BACKEND_INTERNAL_URL", window.location.origin);
});

describe("player pages", () => {
  it("play the file of a movie", async () => {
    mockApi();
    await openMovie("27205", { startAt: "12" });
    expect(player.mock.lastCall?.[0]).toEqual({
      source: { kind: "mp4", url: "/api/v1/mock-media/sample" }, startAt: 12, videoId: 27205,
    });
  });

  it("ask for the file of the right episode, and give the id of the show", async () => {
    const server = mockApi();
    await openEpisode("1396", "1", "2");
    expect(server.sent.map(({ path }) => path)).toEqual(["/playback/tv/1396?seasonNumber=1&episodeNumber=2"]);
    expect(player.mock.lastCall?.[0]).toMatchObject({ startAt: 0, videoId: 1396 });
  });

  it.each(["-5", "1.5", "1e3", "abc", ""])("ignore a starting point of '%s'", async (startAt) => {
    mockApi();
    await openMovie("27205", { startAt });
    expect(player.mock.lastCall?.[0]).toMatchObject({ startAt: 0 });
  });

  it("say so when there is no file, in the language asked for", async () => {
    mockApi();
    const { container, unmount } = await openMovie("603", { lang: "en" });
    expect(screen.getByRole("heading", { name: "Not available yet" })).toBeInTheDocument();
    expect(container.firstElementChild).toHaveAttribute("lang", "en");
    expect(within(screen.getByRole("main")).getByRole("heading", { level: 1, name: "Video player" })).toBeInTheDocument();
    unmount();
    await openMovie("603", { lang: "fr" });
    expect(screen.getByRole("heading", { name: "Non ancora disponibile" })).toBeInTheDocument();
  });

  it("offer to try again when the backend does not answer", async () => {
    vi.stubGlobal("fetch", () => Promise.reject(new TypeError("Connection refused")));
    await openMovie("27205");
    expect(screen.getByRole("alert")).toHaveTextContent("Il video non si carica");
    expect(screen.getByRole("button", { name: "Riprova" })).toBeInTheDocument();
  });

  it.each(["0", "-1", "abc", "1.5"])("do not exist for the movie '%s'", async (id) => {
    await expect(openMovie(id)).rejects.toEqual(NOT_FOUND);
  });

  it.each([["x", "1", "1"], ["1396", "x", "1"], ["1396", "1", "0"], ["1396", "-1", "1"]])(
    "do not exist for the episode %s/%s/%s",
    async (id, season, episode) => {
      await expect(openEpisode(id, season, episode)).rejects.toEqual(NOT_FOUND);
    },
  );
});
