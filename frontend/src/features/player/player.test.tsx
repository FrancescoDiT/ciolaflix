import { act, fireEvent, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { PlaybackSource } from "@/lib/api/types";
import { mockApi } from "@/test/api";
import { renderApp } from "@/test/render";
import { Player } from "./player";
import type { EpisodeRef } from "./use-progress-saver";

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

const FILE: PlaybackSource = { kind: "mp4", url: "/api/v1/mock-media/sample", youtubeKey: null };
const HLS: PlaybackSource = { kind: "hls", url: "https://media.example.com/a.m3u8", youtubeKey: null };
const TRAILER: PlaybackSource = { kind: "youtube_trailer", url: null, youtubeKey: "abc123" };
const NONE: PlaybackSource = { kind: "none", url: null, youtubeKey: null };

/** jsdom non riproduce video: qui bastano posizione, durata ed eventi. */
beforeEach(() => {
  const media = HTMLMediaElement.prototype;
  Object.defineProperty(media, "duration", { configurable: true, get: () => 100 });
  const playing = new WeakSet<HTMLMediaElement>();
  Object.defineProperty(media, "paused", {
    configurable: true,
    get(this: HTMLMediaElement) {
      return !playing.has(this);
    },
  });
  Object.defineProperty(media, "readyState", { configurable: true, get: () => 1 });
  vi.spyOn(media, "load").mockImplementation(() => {});
  vi.spyOn(media, "canPlayType").mockReturnValue("");
  vi.spyOn(media, "play").mockImplementation(async function (this: HTMLMediaElement) {
    playing.add(this);
    fireEvent.play(this);
  });
  vi.spyOn(media, "pause").mockImplementation(function (this: HTMLMediaElement) {
    playing.delete(this);
    fireEvent.pause(this);
  });
});

function show(source: PlaybackSource, { tmdbId = 603, episode = null as EpisodeRef | null, tv = false } = {}) {
  const view = renderApp(
    <Player
      media={{ mediaType: tv ? "tv" : "movie", tmdbId }}
      title="Prova"
      episode={episode}
      source={source}
      backdropPath={null}
      closeHref="/movies/603"
      next={tv ? { seasonNumber: 1, episodeNumber: 3, href: "/tv/1396?season=1&episode=3" } : null}
    />,
  );
  const video = () => view.container.querySelector("video") as HTMLVideoElement;
  const watchTo = (seconds: number) => {
    video().currentTime = seconds;
    fireEvent.timeUpdate(video());
  };
  return { ...view, video, watchTo };
}

describe("sorgenti", () => {
  it("un file si riproduce con il player del sito", async () => {
    mockApi();
    const { user, video } = show(FILE);
    expect(video()).toHaveAttribute("src", FILE.url);
    await user.click(await screen.findByRole("button", { name: "Riproduci" }));
    expect(screen.getByRole("button", { name: "Pausa" })).toBeInTheDocument();
  });

  it("HLS usa hls.js dove il browser non lo legge, e lo chiude all'uscita", async () => {
    mockApi();
    const { unmount } = show(HLS);
    await waitFor(() => expect(hls.loadSource).toHaveBeenCalledWith(HLS.url));
    unmount();
    expect(hls.destroy).toHaveBeenCalled();
  });

  it("il trailer carica YouTube solo dopo il clic, senza cookie, e lo dichiara", async () => {
    const server = mockApi({ signedIn: true });
    const { user, container } = show(TRAILER);
    expect(container.querySelector("iframe")).toBeNull();
    expect(screen.getByText("Questo è il trailer ufficiale, non il titolo completo.")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Riproduci il trailer" }));
    expect(screen.getByTitle("Trailer di Prova")).toHaveAttribute(
      "src",
      expect.stringMatching(/^https:\/\/www\.youtube-nocookie\.com\/embed\/abc123\?/),
    );
    expect(server.sent.filter(({ method }) => method === "PUT")).toEqual([]);
  });

  it("senza sorgente lo dice", () => {
    mockApi();
    const { container } = show(NONE);
    expect(screen.getByText("Per questo titolo non c'è ancora un video da riprodurre.")).toBeInTheDocument();
    expect(container.querySelector("video, iframe")).toBeNull();
  });

  it("un video che non si carica si può riprovare", async () => {
    mockApi();
    const { user, video } = show(FILE);
    fireEvent.error(video());
    await user.click(screen.getByRole("button", { name: "Riprova" }));
    expect(await screen.findByRole("button", { name: "Riproduci" })).toBeInTheDocument();
  });
});

describe("avanzamento", () => {
  it("propone di riprendere dalla posizione salvata", async () => {
    mockApi({ signedIn: true });
    const { user, video } = show(FILE, { tmdbId: 27205 });
    await user.click(await screen.findByRole("button", { name: "Riprendi da 0:12" }));
    expect(video().currentTime).toBe(12);
  });

  it("di una serie riprende solo l'episodio salvato", async () => {
    mockApi({ signedIn: true });
    const { unmount } = show(FILE, { tmdbId: 1396, tv: true, episode: { seasonNumber: 1, episodeNumber: 2 } });
    expect(await screen.findByRole("button", { name: "Riprendi da 0:09" })).toBeInTheDocument();
    unmount();
    show(FILE, { tmdbId: 1396, tv: true, episode: { seasonNumber: 1, episodeNumber: 1 } });
    expect(await screen.findByRole("button", { name: "Riproduci" })).toBeInTheDocument();
  });

  const startWatching = async (view: ReturnType<typeof show>) =>
    view.user.click(await screen.findByRole("button", { name: "Riproduci" }));

  it("salva alla chiusura della pagina con una richiesta che le sopravvive", async () => {
    const server = mockApi({ signedIn: true });
    const view = show(FILE);
    await startWatching(view);
    view.watchTo(42);
    window.dispatchEvent(new Event("pagehide"));
    await waitFor(() => expect(server.sentTo("PUT", "/me/progress/movie/603")).toHaveLength(1));
    const [request] = server.sentTo("PUT", "/me/progress/movie/603");
    expect(JSON.parse(request?.body ?? "")).toEqual({ positionSeconds: 42, durationSeconds: 100 });
    expect(request?.keepalive).toBe(true);
  });

  it("salva quando si chiude il player", async () => {
    const server = mockApi({ signedIn: true });
    const view = show(FILE, { tmdbId: 1396, tv: true, episode: { seasonNumber: 1, episodeNumber: 1 } });
    await startWatching(view);
    view.watchTo(30);
    view.unmount();
    await waitFor(() => expect(server.sentTo("PUT", "/me/progress/tv/1396")).toHaveLength(1));
    expect(JSON.parse(server.sentTo("PUT", "/me/progress/tv/1396")[0]?.body ?? "")).toEqual({
      positionSeconds: 30, durationSeconds: 100, seasonNumber: 1, episodeNumber: 1,
    });
  });

  it("salva in pausa, e non ripete una posizione già salvata", async () => {
    const server = mockApi({ signedIn: true });
    const view = show(FILE);
    await startWatching(view);
    view.watchTo(20);
    await view.user.click(screen.getByRole("button", { name: "Pausa" }));
    window.dispatchEvent(new Event("pagehide"));
    await waitFor(() => expect(server.sentTo("PUT", "/me/progress/movie/603")).toHaveLength(1));
  });

  it("salva ogni 15 secondi di visione", async () => {
    const server = mockApi({ signedIn: true });
    const view = show(FILE);
    const play = await screen.findByRole("button", { name: "Riproduci" });
    vi.useFakeTimers();
    fireEvent.click(play);
    view.watchTo(15);
    await act(() => vi.advanceTimersByTimeAsync(15_100));
    expect(server.sentTo("PUT", "/me/progress/movie/603")).toHaveLength(1);
  });

  it("per un ospite non salva nulla", async () => {
    const server = mockApi();
    const view = show(FILE);
    await startWatching(view);
    view.watchTo(42);
    window.dispatchEvent(new Event("pagehide"));
    view.unmount();
    expect(server.sent.filter(({ path }) => path.startsWith("/me/progress"))).toEqual([]);
  });
});

it("i tasti comandano il player", async () => {
  mockApi();
  const { user, video, watchTo } = show(FILE);
  await user.click(await screen.findByRole("button", { name: "Riproduci" }));
  watchTo(50);
  await user.keyboard("{ArrowRight}");
  expect(video().currentTime).toBe(60);
  await user.keyboard("{ArrowLeft}{ArrowLeft}");
  expect(video().currentTime).toBe(40);
  await user.keyboard("m");
  expect(video().muted).toBe(true);
  await user.keyboard(" ");
  expect(screen.getByRole("button", { name: "Riproduci" })).toBeInTheDocument();
});

it("alla fine di un episodio propone il successivo", async () => {
  mockApi();
  const { user, video } = show(FILE, { tmdbId: 1396, tv: true, episode: { seasonNumber: 1, episodeNumber: 2 } });
  await user.click(await screen.findByRole("button", { name: "Riproduci" }));
  fireEvent.ended(video());
  expect(screen.getByRole("link", { name: "Guarda S1 E3" })).toHaveAttribute("href", "/it/tv/1396?season=1&episode=3");
});

it("non ascolta messaggi da altre finestre", async () => {
  mockApi();
  const listen = vi.spyOn(window, "addEventListener");
  const { user } = show(TRAILER);
  await user.click(screen.getByRole("button", { name: "Riproduci il trailer" }));
  expect(listen.mock.calls.map(([type]) => type)).not.toContain("message");
});
