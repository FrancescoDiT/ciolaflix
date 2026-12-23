import { act, fireEvent, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { renderApp } from "@/test/render";
import type { PlayableSource } from "./playable-source";
import { VideoPlayer } from "./video-player";

const hls = vi.hoisted(() => ({ loadSource: vi.fn(), attachMedia: vi.fn(), destroy: vi.fn(), on: vi.fn() }));
vi.mock("hls.js", () => ({
  default: class {
    static isSupported = () => true;
    static Events = { ERROR: "hlsError" };
    loadSource = hls.loadSource;
    attachMedia = hls.attachMedia;
    destroy = hls.destroy;
    on = hls.on;
  },
}));

const FILE: PlayableSource = { kind: "mp4", url: "/media/film.mp4" };
const HLS: PlayableSource = { kind: "hls", url: "https://media.example.com/a.m3u8" };

let isBlocked = false;
/** Last second that the browser can jump to. */
let seekableEnd = 100;

/** jsdom does not play video: position, duration and events are enough here. */
beforeEach(() => {
  isBlocked = false;
  seekableEnd = 100;
  vi.stubGlobal("fetch", vi.fn(() => Promise.reject(new Error("No requests from the player page"))));
  const media = HTMLMediaElement.prototype;
  const playing = new WeakSet<HTMLMediaElement>();
  Object.defineProperty(media, "duration", { configurable: true, get: () => 100 });
  Object.defineProperty(media, "seekable", { configurable: true, get: () => ({ length: 1, start: () => 0, end: () => seekableEnd }) });
  Object.defineProperty(media, "paused", {
    configurable: true,
    get(this: HTMLMediaElement) {
      return !playing.has(this);
    },
  });
  vi.spyOn(media, "load").mockImplementation(() => {});
  vi.spyOn(media, "canPlayType").mockReturnValue("");
  vi.spyOn(media, "play").mockImplementation(async function (this: HTMLMediaElement) {
    if (isBlocked) throw new DOMException("Blocked", "NotAllowedError");
    playing.add(this);
    fireEvent.play(this);
  });
  vi.spyOn(media, "pause").mockImplementation(function (this: HTMLMediaElement) {
    if (playing.delete(this)) fireEvent.pause(this);
  });
});

/** Puts the page in a frame, as the title pages do. */
function inFrame() {
  const postMessage = vi.fn();
  vi.spyOn(window, "parent", "get").mockReturnValue({ postMessage } as unknown as Window);
  return {
    postMessage,
    events: () => postMessage.mock.calls.map(([message]) => message.data.event),
    last: () => postMessage.mock.lastCall,
  };
}

function show(source = FILE, startAt = 0) {
  const view = renderApp(<VideoPlayer source={source} startAt={startAt} videoId={603} />);
  const video = view.container.querySelector("video") as HTMLVideoElement;
  const load = () => act(async () => void fireEvent.loadedMetadata(video));
  const watchTo = (seconds: number) => {
    video.currentTime = seconds;
    fireEvent.timeUpdate(video);
  };
  /** At the end the browser moves to the last second, even if the file stops before it. */
  const end = (lastSecond = 99.8) => {
    watchTo(lastSecond);
    Object.defineProperty(video, "ended", { configurable: true, value: true });
    watchTo(100);
    video.pause();
    fireEvent.ended(video);
  };
  return { ...view, video, load, watchTo, end };
}

describe("sources", () => {
  it("a file starts by itself, from the point asked for", async () => {
    const { video, load } = show(FILE, 42);
    expect(video).toHaveAttribute("src", FILE.url);
    await load();
    expect(video.currentTime).toBe(42);
    expect(screen.getByRole("button", { name: "Pausa" })).toBeInTheDocument();
  });

  it("a starting point after the end is ignored", async () => {
    const { video, load } = show(FILE, 4000);
    await load();
    expect(video.currentTime).toBe(0);
  });

  it("HLS uses hls.js where the browser cannot read it, and closes it on exit", async () => {
    const { unmount } = show(HLS);
    await waitFor(() => expect(hls.loadSource).toHaveBeenCalledWith(HLS.url));
    unmount();
    expect(hls.destroy).toHaveBeenCalled();
  });

  it("HLS is left to the browser only in Safari", async () => {
    vi.spyOn(HTMLMediaElement.prototype, "canPlayType").mockReturnValue("maybe");
    const chromium = show(HLS);
    await waitFor(() => expect(hls.loadSource).toHaveBeenCalledWith(HLS.url));
    chromium.unmount();
    hls.loadSource.mockClear();
    Object.assign(HTMLVideoElement.prototype, { webkitShowPlaybackTargetPicker: () => {} });
    expect(show(HLS).video).toHaveAttribute("src", HLS.url);
    expect(hls.loadSource).not.toHaveBeenCalled();
    Reflect.deleteProperty(HTMLVideoElement.prototype, "webkitShowPlaybackTargetPicker");
  });

  it("where the storage cannot jump, it starts from the beginning and does not move", async () => {
    seekableEnd = 0;
    const { events } = inFrame();
    const { user, video, load, watchTo } = show(FILE, 42);
    await load();
    expect(video.currentTime).toBe(0);
    watchTo(30);
    await user.keyboard("{ArrowRight}");
    expect(video.currentTime).toBe(30);
    const bar = screen.getByRole("slider", { name: "Posizione" });
    expect(bar).toBeDisabled();
    expect(bar).toHaveAccessibleDescription("Questo video si può guardare solo dall'inizio.");
    expect(events()).toEqual(["play", "timeupdate"]);
  });

  it("a file that stops before its end is not a finished video", async () => {
    const { events } = inFrame();
    const { user, video, load, end } = show();
    await load();
    end(30);
    expect(events()).toEqual(["play", "timeupdate"]);
    expect(screen.getByRole("alert")).toHaveTextContent("il problema è nel video");
    await user.click(screen.getByRole("button", { name: "Riprova" }));
    await load();
    expect(video.currentTime).toBe(30);
  });

  it("jumping to the end is a way to finish it", async () => {
    const { events } = inFrame();
    const { video, load } = show();
    await load();
    video.currentTime = 100;
    Object.defineProperty(video, "ended", { configurable: true, value: true });
    fireEvent.seeking(video);
    fireEvent.ended(video);
    expect(events().at(-1)).toBe("ended");
    expect(screen.getByRole("button", { name: "Rivedi" })).toBeInTheDocument();
  });

  it("a video that does not load can be tried again, from where it was", async () => {
    const { user, video, load, watchTo } = show();
    await load();
    watchTo(30);
    fireEvent.error(video);
    expect(screen.getByRole("alert")).toHaveTextContent("Il video non si carica");
    expect(video.paused).toBe(true);
    video.currentTime = 0;
    await user.click(screen.getByRole("button", { name: "Riprova" }));
    await load();
    expect(screen.queryByRole("alert")).toBeNull();
    expect(video.currentTime).toBe(30);
  });
});

it("the bar waits for the duration", async () => {
  const { load } = show();
  const bar = screen.getByRole("slider", { name: "Posizione" });
  expect(bar).toBeDisabled();
  expect(bar).not.toHaveAttribute("title");
  await load();
  expect(bar).toBeEnabled();
});

describe("events for the page around", () => {
  it("have the agreed form, and go to this site only", async () => {
    const { postMessage } = inFrame();
    const { load } = show(FILE, 42);
    await load();
    expect(postMessage).toHaveBeenCalledExactlyOnceWith(
      { type: "PLAYER_EVENT", data: { event: "play", currentTime: 42, duration: 100, video_id: 603 } },
      window.location.origin,
    );
  });

  it("follow playing, pausing, jumping and the end", async () => {
    const { events, last } = inFrame();
    const { user, video, load, end } = show();
    await load();
    await user.click(screen.getByRole("button", { name: "Pausa" }));
    fireEvent.seeked(video);
    await user.click(screen.getByRole("button", { name: "Riproduci" }));
    expect(events()).toEqual(["play", "pause", "seeked", "play"]);
    end();
    // The pause that the browser makes at the end is not one of the user's.
    expect(events()).toEqual(["play", "pause", "seeked", "play", "timeupdate", "ended"]);
    expect(last()?.[0].data).toMatchObject({ currentTime: 100, duration: 100 });
  });

  it("tell the time at most once a second, and only while playing", async () => {
    const { postMessage } = inFrame();
    const { user, load, watchTo } = show();
    await load();
    const clock = vi.spyOn(performance, "now");
    const at = (now: number, seconds: number) => {
      clock.mockReturnValue(now);
      watchTo(seconds);
    };
    at(10_000, 1);
    at(10_250, 1.25);
    at(10_999, 1.99);
    at(11_000, 2);
    at(11_500, 2.5);
    await user.click(screen.getByRole("button", { name: "Pausa" }));
    at(20_000, 50);
    const sent = postMessage.mock.calls.map(([{ data }]) => [data.event, data.currentTime]);
    expect(sent).toEqual([["play", 0], ["timeupdate", 1], ["timeupdate", 2], ["pause", 2.5]]);
  });

  it("do not count reaching the starting point as a jump", async () => {
    const { events } = inFrame();
    const { video, load } = show(FILE, 42);
    await load();
    fireEvent.seeked(video);
    expect(events()).toEqual(["play"]);
    fireEvent.seeked(video);
    expect(events()).toEqual(["play", "seeked"]);
  });

  it("count a jump made before the starting point is reached", async () => {
    const { events } = inFrame();
    const { user, video, load } = show(FILE, 42);
    await load();
    await user.keyboard("{ArrowRight}");
    fireEvent.seeked(video);
    expect(events()).toEqual(["play", "seeked"]);
  });

  it.each([NaN, Infinity])("are not sent with a duration of %s", async (duration) => {
    Object.defineProperty(HTMLMediaElement.prototype, "duration", { configurable: true, get: () => duration });
    const { postMessage } = inFrame();
    const { video, load, watchTo } = show();
    await load();
    watchTo(5);
    fireEvent.seeked(video);
    expect(postMessage).not.toHaveBeenCalled();
  });

  it("are not sent outside a frame", async () => {
    const postMessage = vi.spyOn(window, "postMessage");
    const { load, watchTo } = show();
    await load();
    watchTo(5);
    expect(postMessage).not.toHaveBeenCalled();
  });
});

it("where the browser blocks playback there is a button to start it", async () => {
  isBlocked = true;
  const { events } = inFrame();
  const { user, video, load } = show();
  await load();
  expect(events()).toEqual(["pause"]);
  isBlocked = false;
  await user.click(screen.getAllByRole("button", { name: "Riproduci" })[0] as HTMLElement);
  expect(video.paused).toBe(false);
  expect(screen.getAllByRole("button", { name: "Pausa" })).toHaveLength(1);
});

it("keys control the player, wherever the focus is", async () => {
  const { user, video, load, watchTo } = show();
  await load();
  watchTo(50);
  await user.keyboard("{ArrowRight}");
  expect(video.currentTime).toBe(60);
  await user.keyboard("{ArrowLeft}{ArrowLeft}");
  expect(video.currentTime).toBe(40);
  await user.keyboard("{ArrowDown}{ArrowDown}");
  expect(video.volume).toBeCloseTo(0.8);
  await user.keyboard("m");
  expect(video.muted).toBe(true);
  await user.keyboard(" ");
  expect(screen.getByRole("button", { name: "Riproduci" })).toBeInTheDocument();
});

it("the focused control keeps its own keys", async () => {
  const { user, video, load, watchTo } = show();
  await load();
  watchTo(50);
  screen.getByRole("button", { name: "Disattiva l'audio" }).focus();
  await user.keyboard(" ");
  expect(video.muted).toBe(true);
  expect(video.paused).toBe(false);
  fireEvent.keyDown(screen.getByRole("slider", { name: "Posizione" }), { key: "ArrowLeft" });
  expect(video.currentTime).toBe(50);
});

it("keys do nothing while there is an error", async () => {
  const { user, video, load } = show();
  await load();
  fireEvent.error(video);
  await user.keyboard("k");
  expect(video.paused).toBe(true);
});

it("a key held down switches only once", async () => {
  const { video, load } = show();
  await load();
  fireEvent.keyDown(document.body, { key: "k" });
  fireEvent.keyDown(document.body, { key: "k", repeat: true });
  expect(video.paused).toBe(true);
  fireEvent.keyDown(document.body, { key: "ArrowRight", repeat: true });
  expect(video.currentTime).toBe(10);
});

it("a touch brings the controls back only once it is over, so that it does not press them", async () => {
  vi.useFakeTimers();
  const { load, video } = show();
  await load();
  const bar = screen.getByRole("button", { name: "Pausa" }).parentElement;
  const HIDDEN = "min-[30rem]:pointer-events-none";
  act(() => vi.advanceTimersByTime(3000));
  expect(bar).toHaveClass(HIDDEN);
  fireEvent.pointerDown(video, { pointerType: "touch" });
  fireEvent.pointerMove(video, { pointerType: "touch" });
  expect(bar).toHaveClass(HIDDEN);
  fireEvent(video, new PointerEvent("click", { bubbles: true, pointerType: "touch" }));
  expect(video.paused).toBe(false);
  expect(bar).not.toHaveClass(HIDDEN);
  act(() => vi.advanceTimersByTime(3000));
  fireEvent.pointerMove(video, { pointerType: "mouse" });
  expect(bar).not.toHaveClass(HIDDEN);
});

it("focus stays in the player when the pressed button disappears", async () => {
  const { user, video, load, end } = show();
  await load();
  end();
  await user.click(screen.getByRole("button", { name: "Rivedi" }));
  expect(video.closest("[tabindex]")).toHaveFocus();
  fireEvent.error(video);
  await user.click(screen.getByRole("button", { name: "Riprova" }));
  expect(video.closest("[tabindex]")).toHaveFocus();
});

it("at the end it can be watched again", async () => {
  const { user, video, load, end } = show();
  await load();
  end();
  await user.click(screen.getByRole("button", { name: "Rivedi" }));
  expect(video.paused).toBe(false);
  expect(screen.queryByRole("button", { name: "Rivedi" })).toBeNull();
});

describe("full screen", () => {
  type Screen = { fullscreenEnabled?: boolean; fullscreenElement?: Element | null; exitFullscreen?: () => Promise<void> };
  const setScreen = (screenState: Screen) => {
    for (const [name, value] of Object.entries(screenState)) {
      Object.defineProperty(document, name, { configurable: true, value });
    }
  };

  afterEach(() => {
    for (const name of ["fullscreenEnabled", "fullscreenElement", "exitFullscreen"]) Reflect.deleteProperty(document, name);
    Reflect.deleteProperty(HTMLVideoElement.prototype, "webkitEnterFullscreen");
  });

  it("opens the element that holds the frame, and follows its state", async () => {
    const holder = document.body.appendChild(document.createElement("div"));
    holder.dataset.playerScreen = "";
    const frame = holder.appendChild(document.createElement("div")).appendChild(document.createElement("iframe"));
    vi.spyOn(window, "frameElement", "get").mockReturnValue(frame);
    holder.requestFullscreen = vi.fn(async () => {
      setScreen({ fullscreenElement: holder });
      fireEvent(document, new Event("fullscreenchange"));
    });
    const exitFullscreen = vi.fn(async () => {
      setScreen({ fullscreenElement: null });
      fireEvent(document, new Event("fullscreenchange"));
    });
    setScreen({ fullscreenEnabled: true, fullscreenElement: null, exitFullscreen });

    const { user } = show();
    await user.click(screen.getByRole("button", { name: "Schermo intero" }));
    expect(holder.requestFullscreen).toHaveBeenCalledOnce();
    await user.click(screen.getByRole("button", { name: "Esci da schermo intero" }));
    expect(exitFullscreen).toHaveBeenCalledOnce();
    expect(screen.getByRole("button", { name: "Schermo intero" })).toBeInTheDocument();
    holder.remove();
  });

  it("leaves nothing in the page around once the frame is taken away", () => {
    const page = document.implementation.createHTMLDocument();
    const holder = page.body.appendChild(page.createElement("div"));
    holder.dataset.playerScreen = "";
    vi.spyOn(window, "frameElement", "get").mockReturnValue(holder.appendChild(page.createElement("iframe")));
    Object.defineProperty(page, "fullscreenEnabled", { value: true });
    const listeners = new Set<unknown>();
    vi.spyOn(page, "addEventListener").mockImplementation((_, listener) => void listeners.add(listener));
    vi.spyOn(page, "removeEventListener").mockImplementation((_, listener) => void listeners.delete(listener));

    show();
    expect(listeners.size).toBe(1);
    // The browser keeps the page to come back to it.
    fireEvent(window, new PageTransitionEvent("pagehide", { persisted: true }));
    expect(listeners.size).toBe(1);
    fireEvent(window, new PageTransitionEvent("pagehide", { persisted: false }));
    expect(listeners.size).toBe(0);
  });

  it("outside a frame opens the page itself", async () => {
    setScreen({ fullscreenEnabled: true, fullscreenElement: null });
    const requestFullscreen = vi.fn(async () => {});
    document.documentElement.requestFullscreen = requestFullscreen;
    const { user } = show();
    await user.click(screen.getByRole("button", { name: "Schermo intero" }));
    expect(requestFullscreen).toHaveBeenCalledOnce();
    Reflect.deleteProperty(document.documentElement, "requestFullscreen");
  });

  it("on iPhone opens the video", async () => {
    const webkitEnterFullscreen = vi.fn();
    Object.assign(HTMLVideoElement.prototype, { webkitEnterFullscreen });
    const { user } = show();
    await user.click(screen.getByRole("button", { name: "Schermo intero" }));
    expect(webkitEnterFullscreen).toHaveBeenCalledOnce();
  });

  it("has no button where it does not exist", () => {
    show();
    expect(screen.queryByRole("button", { name: "Schermo intero" })).toBeNull();
  });
});

it("remembers the volume for the next episode", async () => {
  const video = () => document.querySelector("video") as HTMLVideoElement;
  const { unmount } = show();
  video().volume = 0.3;
  video().muted = true;
  fireEvent.volumeChange(video());
  unmount();
  show();
  expect([video().volume, video().muted]).toEqual([0.3, true]);
});
