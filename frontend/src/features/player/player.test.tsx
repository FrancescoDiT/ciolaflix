import { onlineManager } from "@tanstack/react-query";
import { act, fireEvent, screen, waitFor } from "@testing-library/react";
import { delay, http, HttpResponse } from "msw";
import { Fragment, use, useEffect, useState } from "react";
import { describe, expect, it, vi } from "vitest";
import { useProgress, useProgressList } from "@/features/library/use-progress";
import type { PlaybackSource } from "@/lib/api/types";
import { problem } from "@/mocks/handlers";
import { mockApi } from "@/test/api";
import { goTo as openAddress, navigation } from "@/test/navigation";
import { goOffline } from "@/test/offline";
import { renderApp } from "@/test/render";
import { Player, type PlayerProps } from "./player";
import type { PlayerEvent } from "./player-message";

const FILE: PlaybackSource = { kind: "mp4", url: "/media/film.mp4" };
const NONE: PlaybackSource = { kind: "none", url: null };

type Target = { mediaType: "movie" | "tv"; tmdbId: number; episode: { seasonNumber: number; episodeNumber: number } | null };

const MOVIE: Target = { mediaType: "movie", tmdbId: 603, episode: null };
const EPISODE: Target = { mediaType: "tv", tmdbId: 1396, episode: { seasonNumber: 1, episodeNumber: 1 } };
/** The sample account has watched 12 seconds of 30 of the movie, and 9 of 30 of the episode. */
const STARTED_MOVIE: Target = { ...MOVIE, tmdbId: 27205 };
const STARTED_EPISODE: Target = { ...EPISODE, episode: { seasonNumber: 1, episodeNumber: 2 } };

const TARGETS: [string, Target, object][] = [
  ["a movie", MOVIE, {}],
  ["an episode", EPISODE, EPISODE.episode as object],
];

/** Shows the data that a save has to refresh. */
function Lists({ mediaType, tmdbId }: Target) {
  useProgress({ mediaType, tmdbId });
  useProgressList(1);
  return null;
}

let waitForPage: (page: Promise<void>) => void;

/** Keeps a navigation under way until its page arrives, as the Next.js router does. */
function Route() {
  const [page, setPage] = useState<Promise<void> | null>(null);
  useEffect(() => {
    waitForPage = setPage;
  }, []);
  if (page) use(page);
  return null;
}

const NEXT = { seasonNumber: 1, episodeNumber: 3, title: "Terzo", stillPath: null };

type Options = Partial<Pick<PlayerProps, "source" | "next">> & { locale?: "it" | "en" };

function show(target: Target, { source = FILE, next = target.episode && NEXT, locale = "it" }: Options = {}) {
  const { mediaType, tmdbId, episode } = target;
  const page = (current: Target["episode"], key = "first") => (
    <Fragment key={key}>
      <Player
        media={{ mediaType, tmdbId }}
        title="Sample"
        episode={current}
        source={source}
        backdropPath={null}
        closeHref="/movies/603"
        next={next}
      />
      <Lists {...target} />
      <Route />
    </Fragment>
  );
  const view = renderApp(page(episode), { locale });
  const frame = () => screen.getByTitle<HTMLIFrameElement>("Video: Sample");
  /** What the player page in the frame says. */
  const say = (event: PlayerEvent["event"], currentTime: number, duration = 100) =>
    act(() => {
      const data = { type: "PLAYER_EVENT", data: { event, currentTime, duration, video_id: tmdbId } };
      const { origin } = window.location;
      window.dispatchEvent(new MessageEvent("message", { data, origin, source: frame().contentWindow }));
    });
  /** What the server answers when the address changes. */
  const goTo = (episodeNumber: number) => view.rerender(page({ seasonNumber: 1, episodeNumber }));
  /** What a new language does: another tree in place of this one, with the same data. */
  const remount = () => view.rerender(page(episode, "second"));
  return { ...view, frame, say, goTo, remount };
}

/** Time under control, from when the frame is there. */
async function start(target: Target, answer?: "Riprendi" | "Dall'inizio", options?: Options) {
  const view = show(target, options);
  if (answer) await view.user.click(await screen.findByRole("button", { name: answer }));
  await screen.findByTitle("Video: Sample");
  vi.useFakeTimers();
  /** Second by second: in a single step a countdown would only go down by one. */
  const wait = async (milliseconds: number) => {
    let left = milliseconds;
    do {
      const step = Math.min(left, 1000);
      await act(() => vi.advanceTimersByTimeAsync(step));
      left -= step;
    } while (left > 0);
  };
  /** Plays for some seconds, with the event that comes every second. */
  const watch = async (from: number, seconds: number) => {
    for (let second = 1; second <= seconds; second += 1) {
      await wait(1000);
      view.say("timeupdate", from + second);
    }
  };
  return { ...view, wait, watch };
}

function savesOf(server: ReturnType<typeof mockApi>, { mediaType, tmdbId }: Target) {
  return server.sentTo("PUT", `/me/progress/${mediaType}/${tmdbId}`).map(({ body }) => JSON.parse(body));
}

describe("the frame", () => {
  it("shows this site's player page, at once for a guest", async () => {
    mockApi();
    show(MOVIE);
    const frame = await screen.findByTitle<HTMLIFrameElement>("Video: Sample");
    expect(frame).toHaveAttribute("src", "/embed/movie/603?lang=it");
    expect(frame).toHaveAttribute("allow", "autoplay; fullscreen; picture-in-picture");
    expect(new URL(frame.src).origin).toBe(window.location.origin);
  });

  it("follows the language and the episode", async () => {
    mockApi();
    show(EPISODE, { locale: "en" });
    expect(await screen.findByTitle("Video: Sample")).toHaveAttribute("src", "/embed/tv/1396/1/1?lang=en");
  });

  it.each([NONE, { kind: "youtube_trailer", url: null } as unknown as PlaybackSource, { kind: "mp4", url: null } as const])(
    "is not there without a file: %o",
    async (source) => {
      const server = mockApi({ signedIn: true });
      show(STARTED_MOVIE, { source });
      expect(screen.getByRole("heading", { name: "Non ancora disponibile" })).toBeInTheDocument();
      await waitFor(() => expect(server.sentTo("GET", "/me/progress/movie/27205")).not.toHaveLength(0));
      expect(document.querySelector("iframe")).toBeNull();
      expect(screen.queryByRole("button", { name: "Riprendi" })).toBeNull();
    },
  );

  it("takes the focus once loaded, unless the user is elsewhere", async () => {
    mockApi();
    const { frame } = show(MOVIE);
    await screen.findByTitle("Video: Sample");
    expect(screen.getByRole("region", { name: "Player: Sample" })).toHaveFocus();
    fireEvent.load(frame());
    expect(frame()).toHaveFocus();
    screen.getByRole("link", { name: "Chiudi il player" }).focus();
    fireEvent.load(frame());
    expect(screen.getByRole("link", { name: "Chiudi il player" })).toHaveFocus();
  });

  it("can be reloaded if it stays silent for 12 seconds", async () => {
    mockApi();
    const { frame, wait } = await start(MOVIE);
    const first = frame();
    await wait(20_000);
    expect(screen.queryByRole("button", { name: "Ricarica il video" })).toBeNull();
    fireEvent.load(first);
    await wait(11_900);
    expect(screen.queryByRole("button", { name: "Ricarica il video" })).toBeNull();
    await wait(200);
    fireEvent.click(screen.getByRole("button", { name: "Ricarica il video" }));
    expect(frame()).not.toBe(first);
    expect(screen.queryByRole("button", { name: "Ricarica il video" })).toBeNull();
  });

  it("is left alone when it speaks, even late", async () => {
    mockApi();
    const { frame, wait, say } = await start(MOVIE);
    fireEvent.load(frame());
    await wait(12_100);
    expect(screen.getByRole("button", { name: "Ricarica il video" })).toBeInTheDocument();
    say("play", 0);
    // The frame may speak before it has loaded completely.
    fireEvent.load(frame());
    await wait(60_000);
    expect(screen.queryByRole("button", { name: "Ricarica il video" })).toBeNull();
  });
});

describe("resuming", () => {
  it("a position that arrives after the video has been given its start is not lost", async () => {
    const server = mockApi({ signedIn: true });
    const goOnline = goOffline();
    onlineManager.setOnline(false);
    const { frame, say, wait } = await start(STARTED_MOVIE);
    expect(frame()).not.toHaveAttribute("src", expect.stringContaining("startAt"));
    goOnline();
    await wait(1000);
    expect(server.sentTo("GET", "/me/progress/movie/27205")).not.toHaveLength(0);
    say("play", 0);
    say("pause", 6);
    await wait(100);
    expect(savesOf(server, STARTED_MOVIE)).toEqual([]);
  });

  it("a video that has not started asks where to start from, if the position has arrived in the meantime", async () => {
    mockApi({ signedIn: true });
    const goOnline = goOffline();
    onlineManager.setOnline(false);
    const { frame, wait } = await start(STARTED_MOVIE);
    fireEvent.load(frame());
    goOnline();
    await wait(12_100);
    fireEvent.click(screen.getByRole("button", { name: "Ricarica il video" }));
    expect(screen.getByRole("group", { name: "Riprendi da 0:12?" })).toBeInTheDocument();
  });

  it.each([
    ["a movie", STARTED_MOVIE, "Riprendi da 0:12?", "/embed/movie/27205?lang=it", 12],
    ["an episode", STARTED_EPISODE, "Riprendi da 0:09?", "/embed/tv/1396/1/2?lang=it", 9],
  ])("asks for %s, then loads the frame", async (_name, target, question, address, startAt) => {
    mockApi({ signedIn: true });
    const { user, frame, unmount } = show(target);
    expect(await screen.findByRole("group", { name: question })).toBeInTheDocument();
    expect(document.querySelector("iframe")).toBeNull();
    expect(screen.getByRole("button", { name: "Riprendi" })).toHaveFocus();
    await user.keyboard("{Enter}");
    expect(frame()).toHaveAttribute("src", `${address}&startAt=${startAt}`);
    unmount();

    show(target);
    await user.click(await screen.findByRole("button", { name: "Dall'inizio" }));
    expect(frame()).toHaveAttribute("src", address);
    expect(screen.queryByRole("group", { name: question })).toBeNull();
  });

  it.each([
    ["another episode", EPISODE, null],
    ["less than 5 seconds", STARTED_MOVIE, 4],
    ["95%", STARTED_MOVIE, 95],
  ])("does not ask for %s", async (_name, target, positionSeconds) => {
    const server = mockApi({ signedIn: true });
    const saved = server.state.accounts[0]?.positions[0];
    if (positionSeconds !== null && saved) Object.assign(saved, { positionSeconds, durationSeconds: 100 });
    show(target);
    expect(await screen.findByTitle("Video: Sample")).not.toHaveAttribute("src", expect.stringContaining("startAt"));
  });

  it("neither asks nor plays while the saved position is loading", async () => {
    const server = mockApi({ signedIn: true });
    server.override(
      http.get("*/api/v1/me/progress/movie/27205", async () => {
        await delay(150);
        return HttpResponse.json({ mediaType: "movie", tmdbId: 27205, status: "watching", positionSeconds: 1860, durationSeconds: 7200, seasonNumber: null, episodeNumber: null, updatedAt: "2026-12-20T20:00:00Z" });
      }),
    );
    show(STARTED_MOVIE);
    await waitFor(() => expect(server.sentTo("GET", "/me/progress/movie/27205")).toHaveLength(1));
    expect(screen.queryByRole("group")).toBeNull();
    expect(document.querySelector("iframe")).toBeNull();
    expect(await screen.findByRole("group", { name: "Riprendi da 31:00?" })).toBeInTheDocument();
  });

  it.each([
    ["a movie", MOVIE],
    ["an episode", EPISODE],
  ])("goes on from the position just saved when a new language mounts %s again", async (_name, target) => {
    const server = mockApi({ signedIn: true });
    const { frame, say, remount } = show(target);
    await waitFor(frame);
    say("play", 0);
    say("timeupdate", 12);
    remount();
    expect(await screen.findByRole("group", { name: "Riprendi da 0:12?" })).toBeInTheDocument();
    expect(savesOf(server, target)).toHaveLength(1);
  });

  it.each([
    ["a movie", STARTED_MOVIE, "/me/progress/movie/27205", 12],
    ["an episode", STARTED_EPISODE, "/me/progress/tv/1396/episodes", 9],
  ])("from the position of %s in memory, if it cannot be read again, saves only after a minute", async (_name, target, path, startAt) => {
    const server = mockApi({ signedIn: true });
    const { user, say, remount } = show(target);
    await screen.findByRole("button", { name: "Riprendi" });
    server.override(http.get(`*/api/v1${path}`, () => problem("RATE_LIMITED")));
    remount();
    await user.click(await screen.findByRole("button", { name: "Riprendi" }));
    say("play", startAt);
    say("pause", startAt + 5);
    say("play", startAt + 5);
    say("timeupdate", startAt + 60);
    say("pause", startAt + 61);
    await waitFor(() => expect(savesOf(server, target).map(({ positionSeconds }) => positionSeconds)).toEqual([startAt + 61]));
  });

  it("does not ask again when a save changes the position", async () => {
    const server = mockApi({ signedIn: true });
    const { frame, say, wait } = await start(MOVIE);
    const first = frame();
    say("play", 0);
    say("pause", 30);
    await wait(100);
    expect(savesOf(server, MOVIE)).toHaveLength(1);
    expect(server.sentTo("GET", "/me/progress/movie/603").length).toBeGreaterThan(1);
    expect(frame()).toBe(first);
    expect(screen.queryByRole("group")).toBeNull();
  });
});

describe.each(TARGETS)("saving %s", (_name, target, episode) => {
  const at = (positionSeconds: number, durationSeconds = 100) => ({ positionSeconds, durationSeconds, ...episode });

  it("every 15 seconds of playing", async () => {
    const server = mockApi({ signedIn: true });
    const { say, watch, wait } = await start(target);
    say("play", 0);
    await watch(0, 14);
    expect(savesOf(server, target)).toEqual([]);
    await watch(14, 17);
    await wait(0);
    expect(savesOf(server, target)).toEqual([at(15), at(30)]);
  });

  it("on pause, and not again until the position changes", async () => {
    const server = mockApi({ signedIn: true });
    const { say, wait } = await start(target);
    say("play", 0);
    say("pause", 20.7);
    say("play", 20.7);
    say("pause", 20.9);
    window.dispatchEvent(new Event("pagehide"));
    await wait(60_000);
    expect(savesOf(server, target)).toEqual([at(20)]);
  });

  it("2 seconds after the last jump", async () => {
    const server = mockApi({ signedIn: true });
    const { say, wait } = await start(target);
    say("play", 0);
    say("seeked", 40);
    await wait(1500);
    say("seeked", 50);
    await wait(1900);
    expect(savesOf(server, target)).toEqual([]);
    await wait(200);
    expect(savesOf(server, target)).toEqual([at(50)]);
  });

  it("at the end, with the whole duration", async () => {
    const server = mockApi({ signedIn: true });
    const { say, wait } = await start(target);
    say("play", 90);
    say("ended", 97.2, 99.8);
    await wait(100);
    expect(savesOf(server, target)).toEqual([at(99, 99)]);
  });

  it("when the page is hidden or closed, with a request that outlives it", async () => {
    const server = mockApi({ signedIn: true });
    const { say, wait } = await start(target);
    say("play", 0);
    say("timeupdate", 7);
    const visibility = vi.spyOn(document, "visibilityState", "get").mockReturnValue("hidden");
    document.dispatchEvent(new Event("visibilitychange"));
    visibility.mockRestore();
    say("timeupdate", 9);
    document.dispatchEvent(new Event("visibilitychange"));
    window.dispatchEvent(new Event("pagehide"));
    await wait(100);
    expect(savesOf(server, target)).toEqual([at(7), at(9)]);
    expect(server.sent.filter(({ method }) => method === "PUT").every(({ keepalive }) => keepalive)).toBe(true);
  });

  it("when the player closes", async () => {
    const server = mockApi({ signedIn: true });
    const { say, wait, unmount } = await start(target);
    say("play", 0);
    say("timeupdate", 30);
    unmount();
    await wait(100);
    expect(savesOf(server, target)).toEqual([at(30)]);
  });

  it("never before playing, and never as zero", async () => {
    const server = mockApi({ signedIn: true });
    const { say, wait, unmount } = await start(target);
    say("pause", 25);
    say("seeked", 30);
    await wait(3000);
    window.dispatchEvent(new Event("pagehide"));
    say("play", 0);
    say("pause", 0.9);
    unmount();
    await wait(100);
    expect(savesOf(server, target)).toEqual([]);
  });

  it("never for a guest", async () => {
    const server = mockApi();
    const { say, watch, wait, unmount } = await start(target);
    say("play", 0);
    await watch(0, 16);
    say("seeked", 40);
    await wait(3000);
    say("pause", 42);
    say("ended", 100);
    window.dispatchEvent(new Event("pagehide"));
    unmount();
    await wait(100);
    expect(server.sent.filter(({ path }) => path.startsWith("/me/progress"))).toEqual([]);
  });

  it("then refreshes what depends on it", async () => {
    const server = mockApi({ signedIn: true });
    const { say, wait } = await start(target);
    const paths = [`/me/progress/${target.mediaType}/${target.tmdbId}`, "/me/progress"];
    if (target.episode) paths.push("/me/progress/tv/1396/episodes");
    await wait(100);
    const before = paths.map((path) => server.sentTo("GET", path).length);
    say("play", 0);
    say("pause", 20);
    await wait(100);
    expect(paths.map((path) => server.sentTo("GET", path).length)).toEqual(before.map((count) => count + 1));
  });

  it("goes on after a failure, without a word to the user", async () => {
    const server = mockApi({ signedIn: true });
    server.override(http.put("*/api/v1/me/progress/*", () => HttpResponse.error(), { once: true }));
    const { say, wait, frame } = await start(target);
    const first = frame();
    say("play", 0);
    say("pause", 20);
    await wait(100);
    expect(frame()).toBe(first);
    expect(screen.queryByRole("alert")).toBeNull();
    say("play", 20);
    say("pause", 20.5);
    await wait(100);
    expect(savesOf(server, target)).toEqual([at(20), at(20)]);
  });
});

describe("when the position can no longer be saved", () => {
  const ADDRESS = "/it/tv/1396?season=1&episode=1";
  const ended = () => screen.queryAllByText("La sessione è scaduta: la posizione non viene più salvata.");
  const failing = () => screen.queryByText("Per ora non è possibile salvare la posizione. Il sito continua a provare.");

  it("because the session was closed elsewhere, it says so once and leads back to this episode", async () => {
    const server = mockApi({ signedIn: true });
    openAddress(ADDRESS);
    const { say, watch, wait, goTo } = await start(EPISODE);
    say("play", 0);
    await watch(0, 16);
    expect(ended()).toEqual([]);
    server.state.access.clear();
    server.state.refresh.clear();
    await watch(16, 60);
    expect(ended()).toHaveLength(1);
    expect(ended()[0]?.closest("[role=status]")).not.toBeNull();
    expect(screen.getByRole("link", { name: "Accedi" })).toHaveAttribute("href", "/it/login?next=%2Ftv%2F1396%3Fseason%3D1%26episode%3D1");
    expect(savesOf(server, EPISODE)).toHaveLength(2);

    // In full screen nobody has seen it yet: it is still there with the next episode, and leads to that one.
    openAddress("/it/tv/1396?season=1&episode=2");
    goTo(2);
    say("play", 0);
    await wait(100);
    expect(ended()).toHaveLength(1);
    expect(screen.getByRole("link", { name: "Accedi" })).toHaveAttribute("href", expect.stringContaining("episode%3D2"));
  });

  it("says nothing to a guest, who has never had one", async () => {
    mockApi();
    openAddress(ADDRESS);
    const { say, watch } = await start(EPISODE);
    say("play", 0);
    await watch(0, 90);
    expect(ended()).toEqual([]);
    expect(failing()).toBeNull();
  });

  it("because the server does not answer, it says so after a minute and until the next good save", async () => {
    const server = mockApi({ signedIn: true });
    let isDown = true;
    server.override(http.put("*/api/v1/me/progress/*", () => (isDown ? HttpResponse.error() : undefined)));
    const { say, watch, wait } = await start(MOVIE);
    say("play", 0, 600);
    await watch(0, 74);
    expect(savesOf(server, MOVIE)).toHaveLength(4);
    expect(failing()).toBeNull();
    await watch(74, 3);
    expect(failing()).toBeInTheDocument();
    // Nor does it wait for the video to go on.
    say("pause", 77);
    await wait(100);
    isDown = false;
    await wait(15_100);
    expect(failing()).toBeNull();
    expect(savesOf(server, MOVIE).at(-1)).toMatchObject({ positionSeconds: 77 });
  });

  it("two failures with a night in between are not enough to say so", async () => {
    const server = mockApi({ signedIn: true });
    server.override(http.put("*/api/v1/me/progress/*", () => HttpResponse.error()));
    const { say, wait } = await start(MOVIE);
    say("play", 0);
    say("pause", 20);
    await wait(100);
    vi.setSystemTime(Date.now() + 8 * 3_600_000);
    say("play", 20);
    say("pause", 25);
    await wait(100);
    expect(savesOf(server, MOVIE)).toHaveLength(2);
    expect(failing()).toBeNull();
  });
});

describe.each([
  ["a movie", STARTED_MOVIE, 12],
  ["an episode", STARTED_EPISODE, 9],
])("resuming %s from the wrong point", (_name, target, asked) => {
  const positions = (server: ReturnType<typeof mockApi>) => savesOf(server, target).map(({ positionSeconds }) => positionSeconds);

  it("does not overwrite the saved one until a minute has been watched", async () => {
    const server = mockApi({ signedIn: true });
    const { say, watch, wait } = await start(target, "Riprendi");
    say("play", 200, 600);
    await watch(200, 59);
    say("pause", 259, 600);
    window.dispatchEvent(new Event("pagehide"));
    await wait(100);
    expect(positions(server)).toEqual([]);
    say("play", 259, 600);
    say("timeupdate", 260, 600);
    say("pause", 261, 600);
    await wait(100);
    expect(positions(server)).toEqual([261]);
  });

  it("follows the user after a jump", async () => {
    const server = mockApi({ signedIn: true });
    const { say, wait } = await start(target, "Riprendi");
    say("play", 200, 600);
    say("seeked", 210, 600);
    await wait(2100);
    expect(positions(server)).toEqual([210]);
  });

  it("saves nothing if it is paused right where it was", async () => {
    const server = mockApi({ signedIn: true });
    const { say, wait } = await start(target, "Riprendi");
    say("play", asked);
    say("pause", asked + 0.4);
    await wait(100);
    expect(positions(server)).toEqual([]);
  });

  it("does not overwrite the position reached when, after an error, the video can only start over", async () => {
    const server = mockApi({ signedIn: true });
    const { say, watch, wait } = await start(target, "Riprendi");
    say("play", asked, 600);
    say("seeked", 300, 600);
    say("pause", 300, 600);
    await wait(2100);
    say("play", 0, 600);
    await watch(0, 20);
    say("pause", 20, 600);
    await wait(100);
    expect(positions(server)).toEqual([300]);
  });

  it("watching again after the end counts from the start", async () => {
    const server = mockApi({ signedIn: true });
    const { say, wait } = await start(target, "Riprendi");
    say("play", asked, 600);
    say("ended", 600, 600);
    say("play", 0, 600);
    say("seeked", 0, 600);
    say("pause", 7, 600);
    await wait(100);
    expect(positions(server)).toEqual([600, 7]);
  });

  it("nothing is held back when it starts where asked, or from the beginning by choice", async () => {
    const server = mockApi({ signedIn: true });
    const first = await start(target, "Riprendi");
    first.say("play", asked);
    first.say("pause", asked + 2);
    await first.wait(100);
    first.unmount();
    vi.useRealTimers();
    const second = await start(target, "Dall'inizio");
    second.say("play", 0);
    second.say("pause", 3);
    await second.wait(100);
    expect(positions(server)).toEqual([asked + 2, 3]);
  });
});

it.each([["a movie", STARTED_MOVIE], ["an episode", STARTED_EPISODE]])(
  "when the position of %s cannot be loaded, it is not overwritten until a minute has been watched",
  async (_name, target) => {
    const server = mockApi({ signedIn: true });
    // Refused at once: other failures are tried again for a few seconds first.
    const unavailable = () => HttpResponse.json({ code: "RATE_LIMITED" }, { status: 429 });
    server.override(
      http.get("*/api/v1/me/progress/movie/27205", unavailable),
      http.get("*/api/v1/me/progress/tv/1396/episodes", unavailable),
    );
    const { frame, say, watch, wait } = await start(target);
    expect(frame().src).not.toContain("startAt");
    say("play", 0, 600);
    await watch(0, 59);
    say("pause", 59, 600);
    await wait(100);
    expect(savesOf(server, target)).toEqual([]);
    say("pause", 60, 600);
    await wait(100);
    expect(savesOf(server, target)).toMatchObject([{ positionSeconds: 60 }]);
  },
);

describe("when the link already says where to start", () => {
  it.each([
    ["saved", "/embed/movie/27205?lang=it&startAt=12"],
    ["beginning", "/embed/movie/27205?lang=it"],
  ] as const)("%s: it does not ask", async (from, src) => {
    mockApi({ signedIn: true });
    const address = `/it/movies/27205?play=1&from=${from}`;
    openAddress(address);
    window.history.replaceState(null, "", address);
    show(STARTED_MOVIE);
    expect(await screen.findByTitle("Video: Sample")).toHaveAttribute("src", src);
    expect(screen.queryByRole("group")).toBeNull();
    // After a reload it asks again: starting over a second time would lose the new position.
    expect(window.location.search).toBe("?play=1");
  });

  it("starts from the beginning without a saved position", async () => {
    mockApi({ signedIn: true });
    openAddress("/it/tv/1396?season=1&episode=1&from=saved");
    show(EPISODE);
    expect(await screen.findByTitle("Video: Sample")).toHaveAttribute("src", "/embed/tv/1396/1/1?lang=it");
  });

  it("asks when the player is opened again without the choice in the address, or with one that does not exist", async () => {
    mockApi({ signedIn: true });
    openAddress("/it/movies/27205?play=1&from=end");
    show(STARTED_MOVIE);
    expect(await screen.findByRole("group", { name: "Riprendi da 0:12?" })).toBeInTheDocument();
  });
});

describe("place on the page", () => {
  it("comes into view when it opens and with each episode, but not in full screen", async () => {
    mockApi();
    const scrollIntoView = vi.spyOn(Element.prototype, "scrollIntoView");
    const { goTo } = show(EPISODE);
    expect(scrollIntoView).toHaveBeenLastCalledWith({ block: "start", behavior: "instant" });
    goTo(2);
    expect(scrollIntoView).toHaveBeenLastCalledWith({ block: "start", behavior: "smooth" });
    scrollIntoView.mockClear();
    Object.defineProperty(document, "fullscreenElement", { value: document.body, configurable: true });
    goTo(3);
    expect(scrollIntoView).not.toHaveBeenCalled();
    Reflect.deleteProperty(document, "fullscreenElement");
    scrollIntoView.mockRestore();
  });

  it("says that it is loading until the player page is there, also while the saved position is on its way", async () => {
    const server = mockApi({ signedIn: true });
    server.override(http.get("*/me/progress/movie/603", () => delay("infinite")));
    const waiting = show(MOVIE);
    expect(await screen.findByText("Caricamento in corso")).toBeInTheDocument();
    expect(screen.queryByTitle("Video: Sample")).not.toBeInTheDocument();
    waiting.unmount();

    mockApi();
    show(MOVIE);
    const frame = await screen.findByTitle("Video: Sample");
    expect(screen.getByText("Caricamento in corso")).toBeInTheDocument();
    fireEvent.load(frame);
    expect(screen.queryByText("Caricamento in corso")).not.toBeInTheDocument();
  });
});

describe("next episode", () => {
  const NEXT_ADDRESS = "/it/tv/1396?season=1&episode=3&from=saved";
  const card = () => screen.queryByRole("group", { name: /^Prossimo episodio/ });
  const press = (name: string) => fireEvent.click(screen.getByRole("button", { name }));

  it("is offered 30 seconds before the end, and starts only at the end", async () => {
    mockApi();
    const { say, wait } = await start(EPISODE);
    say("timeupdate", 569, 600);
    expect(card()).toBeNull();
    say("timeupdate", 570, 600);
    expect(card()).toHaveTextContent("S1:E3 • Terzo");
    expect(screen.getByText("Prossimo episodio: S1:E3 • Terzo")).toHaveAttribute("role", "status");
    await wait(20_000);
    expect(navigation.router.replace).not.toHaveBeenCalled();
    say("seeked", 100, 600);
    expect(card()).toBeNull();
  });

  it("is offered later in a short video", async () => {
    mockApi();
    const { say } = await start(EPISODE);
    say("timeupdate", 26, 30);
    expect(card()).toBeNull();
    say("timeupdate", 27, 30);
    expect(card()).not.toBeNull();
  });

  it("starts 8 seconds after the end, in place of this one", async () => {
    mockApi();
    const { say, wait } = await start(EPISODE);
    say("ended", 100);
    expect(screen.getByText("Il prossimo episodio parte tra 8 secondi.")).toHaveAttribute("role", "status");
    expect(card()).toHaveTextContent("Prossimo tra 8 s");
    await wait(1000);
    expect(card()).toHaveTextContent("Prossimo tra 7 s");
    // Announced once, not at every second.
    expect(screen.getByText("Il prossimo episodio parte tra 8 secondi.")).toBeInTheDocument();
    await wait(6000);
    expect(navigation.router.replace).not.toHaveBeenCalled();
    await wait(1000);
    expect(navigation.router.replace).toHaveBeenCalledExactlyOnceWith(NEXT_ADDRESS, { scroll: false });
    expect(navigation.router.push).not.toHaveBeenCalled();
  });

  it("starts at once on request, even before the end", async () => {
    mockApi();
    const { say } = await start(EPISODE);
    say("timeupdate", 95);
    press("Guarda ora");
    expect(navigation.router.replace).toHaveBeenCalledExactlyOnceWith(NEXT_ADDRESS, { scroll: false });
  });

  it("does not start if the user stays, or goes back in the video", async () => {
    mockApi();
    const { frame, say, wait } = await start(EPISODE);
    say("ended", 100);
    await wait(5000);
    say("play", 0);
    await wait(10_000);
    say("ended", 100);
    expect(card()).toHaveTextContent("Prossimo tra 8 s");
    press("Resta qui");
    expect(card()).toBeNull();
    expect(frame()).toHaveFocus();
    await wait(10_000);
    say("ended", 100);
    await wait(10_000);
    expect(navigation.router.replace).not.toHaveBeenCalled();
  });

  it("waits while the keyboard is on its buttons", async () => {
    mockApi();
    const { frame, say, wait } = await start(EPISODE);
    say("ended", 100);
    await wait(3000);
    act(() => screen.getByRole("button", { name: "Resta qui" }).focus());
    expect(card()).not.toHaveTextContent("Prossimo tra");
    await wait(30_000);
    expect(navigation.router.replace).not.toHaveBeenCalled();
    act(() => frame().focus());
    expect(card()).toHaveTextContent("Prossimo tra 8 s");
  });

  it("waits while another window is in front of its buttons", async () => {
    mockApi();
    const { say, wait } = await start(EPISODE);
    say("ended", 100);
    const button = screen.getByRole("button", { name: "Resta qui" });
    act(() => button.focus());
    // The browser says "blur", but the button still has the focus.
    fireEvent.blur(button);
    await wait(10_000);
    expect(button).toHaveFocus();
    expect(navigation.router.replace).not.toHaveBeenCalled();
  });

  it("announces the countdown only when it is running", async () => {
    mockApi();
    const { frame, say } = await start(EPISODE);
    const status = () => screen.getByText(/^(Prossimo episodio: S1:E3|Il prossimo episodio parte)/, { selector: "[role=status]" });
    say("timeupdate", 95);
    act(() => screen.getByRole("button", { name: "Resta qui" }).focus());
    say("ended", 100);
    expect(status()).toHaveTextContent("Prossimo episodio: S1:E3 • Terzo");
    act(() => frame().focus());
    expect(status()).toHaveTextContent("Il prossimo episodio parte tra 8 secondi.");
  });

  describe("while it is still loading", () => {
    const HERE = "/it/tv/1396?season=1&episode=1";
    const leave = async () => {
      mockApi();
      const view = await start(EPISODE);
      navigation.router.replace.mockImplementation(() => waitForPage(new Promise(() => {})));
      view.say("ended", 100);
      await view.wait(8000);
      expect(navigation.router.replace).toHaveBeenCalledExactlyOnceWith(NEXT_ADDRESS, { scroll: false });
      return view;
    };

    it("nothing is counted or asked for again", async () => {
      const { wait } = await leave();
      press("Guarda ora");
      await wait(20_000);
      expect(card()).not.toHaveTextContent("Prossimo tra");
      expect(navigation.router.replace).toHaveBeenCalledOnce();
    });

    it("the user can still stay", async () => {
      await leave();
      press("Resta qui");
      expect(card()).toBeNull();
      expect(navigation.router.replace).toHaveBeenLastCalledWith(HERE, { scroll: false });
    });

    it("playing this one again means staying", async () => {
      const { say } = await leave();
      say("play", 0);
      say("seeked", 0);
      expect(card()).toBeNull();
      expect(navigation.router.replace).toHaveBeenCalledTimes(2);
      expect(navigation.router.replace).toHaveBeenLastCalledWith(HERE, { scroll: false });
    });
  });

  it("is not there for a movie or for the last episode", async () => {
    mockApi();
    const { say, wait, unmount } = await start(MOVIE);
    say("ended", 100);
    expect(card()).toBeNull();
    unmount();
    vi.useRealTimers();
    const last = await start(EPISODE, undefined, { next: null });
    last.say("ended", 100);
    await wait(10_000);
    expect(card()).toBeNull();
    expect(navigation.router.replace).not.toHaveBeenCalled();
  });

  it("keeps the same screen, so full screen goes on", async () => {
    mockApi();
    const { frame, goTo } = await start(EPISODE);
    const [first, holder] = [frame(), frame().closest("[data-player-screen]")];
    act(() => first.focus());
    goTo(3);
    expect(frame()).not.toBe(first);
    expect(frame()).toHaveAttribute("src", "/embed/tv/1396/1/3?lang=it");
    expect(frame().closest("[data-player-screen]")).toBe(holder);
    // The frame with the focus is gone: the keyboard stays in the player.
    expect(screen.getByRole("region", { name: "Player: Sample" })).toHaveFocus();
  });
});

describe("external player", () => {
  it("loads the external URL even without a local file, validates origin and video_id, and saves progress", async () => {
    vi.stubEnv("NEXT_PUBLIC_STREAMING_DOMAIN", "player.example.org");
    try {
      const server = mockApi({ signedIn: true });
      const { frame } = show(MOVIE, { source: NONE, locale: "en" });
      const el = await screen.findByTitle<HTMLIFrameElement>("Video: Sample");
      expect(el).toHaveAttribute("src", "https://player.example.org/movie/603?lang=en");
      const readDoc = vi.spyOn(el, "contentDocument", "get");
      fireEvent.load(el);
      expect(readDoc).not.toHaveBeenCalled();

      const post = (origin: string, event: PlayerEvent["event"], currentTime: number, video_id = MOVIE.tmdbId) =>
        act(() => {
          const data = { type: "PLAYER_EVENT", data: { event, currentTime, duration: 100, video_id } };
          window.dispatchEvent(new MessageEvent("message", { data, origin, source: frame().contentWindow }));
        });

      post(window.location.origin, "play", 0);
      post("https://player.example.org", "play", 0, 999);
      post("https://player.example.org", "pause", 25, 999);
      await waitFor(() => expect(savesOf(server, MOVIE)).toEqual([]));

      post("https://player.example.org", "play", 0);
      post("https://player.example.org", "pause", 25);
      await waitFor(() => expect(savesOf(server, MOVIE)).toEqual([{ positionSeconds: 25, durationSeconds: 100 }]));
    } finally {
      vi.unstubAllEnvs();
    }
  });
});

describe("after three episodes started by themselves", () => {
  async function watchThree() {
    mockApi();
    const view = await start(EPISODE);
    for (const episodeNumber of [2, 3, 4]) {
      view.say("ended", 100);
      await view.wait(8000);
      view.goTo(episodeNumber);
      view.say("play", 0);
    }
    expect(navigation.router.replace).toHaveBeenCalledTimes(3);
    return view;
  }
  const question = () => screen.queryByRole("group", { name: "Stai ancora guardando?" });

  it("asks whether anyone is watching, and waits", async () => {
    const { frame, say, wait } = await watchThree();
    act(() => frame().focus());
    say("ended", 100);
    expect(question()).toHaveTextContent("Prossimo episodio: S1:E3 • Terzo");
    expect(screen.getByRole("link", { name: "Basta così" })).toHaveAttribute("href", "/it/movies/603");
    expect(screen.getByRole("button", { name: "Continua" })).toHaveFocus();
    await wait(60_000);
    expect(navigation.router.replace).toHaveBeenCalledTimes(3);
    fireEvent.click(screen.getByRole("button", { name: "Continua" }));
    expect(navigation.router.replace).toHaveBeenCalledTimes(4);
  });

  // The press comes before the click, and says already that somebody is there.
  it.each([
    ["pointerDown", "button", "Continua"],
    ["keyDown", "button", "Continua"],
    ["pointerDown", "link", "Basta così"],
    ["keyDown", "link", "Basta così"],
  ] as const)("does not take the question away at the %s on the %s", async (press, role, name) => {
    const { say, wait } = await watchThree();
    say("ended", 100);
    const answer = screen.getByRole(role, { name });
    fireEvent[press](answer);
    await wait(10_000);
    expect(answer).toBeInTheDocument();
    expect(navigation.router.replace).toHaveBeenCalledTimes(3);
  });

  type View = Awaited<ReturnType<typeof watchThree>>;
  it.each<[string, (view: View) => void]>([
    ["a pause", ({ say }) => say("pause", 50)],
    ["a jump", ({ say }) => say("seeked", 50)],
    ["a click beside the player", () => fireEvent.pointerDown(document.body)],
    ["a key beside the player", () => fireEvent.keyDown(document.body, { key: "Tab" })],
    ["a click in the frame", ({ frame }) => fireEvent.pointerDown(frame().contentDocument as Document)],
    ["a key in the frame", ({ frame }) => fireEvent.keyDown(frame().contentDocument as Document, { key: "m" })],
  ])("does not ask anyone who has just been there: %s", async (_name, act) => {
    const view = await watchThree();
    const { say, wait, frame } = view;
    fireEvent.load(frame());
    act(view);
    say("ended", 100);
    expect(question()).toBeNull();
    await wait(8000);
    expect(navigation.router.replace).toHaveBeenCalledTimes(4);
  });
});
