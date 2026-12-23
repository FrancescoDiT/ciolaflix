import { useQueryClient, type QueryClient } from "@tanstack/react-query";
import { act, fireEvent, screen, waitFor, within } from "@testing-library/react";
import { http, HttpResponse } from "msw/http";
import { useEffect } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { useLogout } from "@/features/session/use-session";
import { queryKeys } from "@/lib/query-keys";
import { mockApi } from "@/test/api";
import { renderApp } from "@/test/render";
import { ContinueWatchingRow } from "./continue-watching-row";
import { cancelRemoval } from "./removed-progress";

vi.mock("@/lib/hard-navigate", () => ({ hardNavigate: vi.fn() }));

let server: ReturnType<typeof mockApi>;
let client: QueryClient;
beforeEach(() => {
  server = mockApi({ signedIn: true });
});
// A removal still waiting would send its request during another test.
afterEach(() => {
  cancelRemoval(client, { mediaType: "movie", tmdbId: 27205 });
  cancelRemoval(client, { mediaType: "tv", tmdbId: 1396 });
});

function Client() {
  const current = useQueryClient();
  useEffect(() => {
    client = current;
  }, [current]);
  return null;
}

function LogoutButton() {
  const logout = useLogout();
  return <button onClick={() => logout.mutate()}>Logout</button>;
}

function setPositions(...positions: { tmdbId: number; positionSeconds: number; durationSeconds: number; episodeNumber?: number }[]) {
  const account = server.state.accounts[0];
  if (!account) throw new Error("The mock has no accounts");
  account.positions = positions.map(({ episodeNumber = null, ...position }) => ({
    ...position,
    mediaType: episodeNumber === null ? "movie" : "tv",
    seasonNumber: episodeNumber === null ? null : 1,
    episodeNumber,
    updatedAt: "2026-12-20T20:00:00Z",
  }));
}

const renderRow = (isExpected = false) =>
  renderApp(
    <main tabIndex={-1}>
      <Client />
      <ContinueWatchingRow isExpected={isExpected} />
      <LogoutButton />
    </main>,
  );
const cardOf = async (title: string) => within((await screen.findByRole("link", { name: title })).closest("article") as HTMLElement);

it("says how much is left of a movie and of an episode", async () => {
  setPositions(
    { tmdbId: 27205, positionSeconds: 3800, durationSeconds: 8880 },
    { tmdbId: 1396, positionSeconds: 600, durationSeconds: 3000, episodeNumber: 2 },
  );
  renderRow();
  const movie = await cardOf("Inception");
  expect(movie.getByText("Ancora 1h 25m")).toBeInTheDocument();
  expect(movie.getByRole("progressbar", { name: "Visto al 43%" })).toBeInTheDocument();
  expect(movie.getByRole("link")).toHaveAttribute("href", "/it/movies/27205?play=1&from=saved");
  const show = await cardOf("Breaking Bad");
  expect(show.getByText("S1:E2, ancora 40m")).toBeInTheDocument();
  expect(show.getByRole("link")).toHaveAttribute("href", "/it/tv/1396?season=1&episode=2&from=saved");
  // What was left halfway has a video.
  expect(server.sent.filter(({ path }) => path.startsWith("/playback"))).toHaveLength(0);
});

it("after a finished episode it offers the next one, without a bar", async () => {
  setPositions({ tmdbId: 1396, positionSeconds: 2990, durationSeconds: 3000, episodeNumber: 2 });
  renderRow();
  const show = await cardOf("Breaking Bad");
  expect(show.getByText("Prossimo episodio, S1:E3")).toBeInTheDocument();
  expect(show.queryByRole("progressbar")).not.toBeInTheDocument();
  expect(show.getByRole("link")).toHaveAttribute("href", "/it/tv/1396?season=1&episode=3&from=saved");
});

/** Season 1 of the sample show has files, season 2 has none. */
describe("a show whose next episode has no video", () => {
  const FINISHED = { positionSeconds: 2990, durationSeconds: 3000, episodeNumber: 3 };

  it("is left out, and comes back with the video", async () => {
    setPositions({ tmdbId: 27205, positionSeconds: 3800, durationSeconds: 8880 }, { tmdbId: 1396, ...FINISHED });
    renderRow();
    await screen.findByRole("link", { name: "Inception" });
    expect(screen.queryByRole("link", { name: "Breaking Bad" })).not.toBeInTheDocument();
    expect(server.sent.filter(({ path }) => path.startsWith("/playback"))).toHaveLength(1);

    server.override(http.get("*/playback/tv/1396", () => HttpResponse.json({ kind: "mp4", url: "/sample" })));
    await act(() => client.invalidateQueries({ queryKey: queryKeys.progressLists }));
    expect((await cardOf("Breaking Bad")).getByText("Prossimo episodio, S2:E1")).toBeInTheDocument();
  });

  it("stays when the server cannot say", async () => {
    setPositions({ tmdbId: 1396, ...FINISHED });
    server.override(http.get("*/playback/tv/1396", () => HttpResponse.json({ code: "RATE_LIMITED" }, { status: 429 })));
    renderRow();
    expect(await screen.findByRole("link", { name: "Breaking Bad" })).toBeInTheDocument();
  });

  it("does not keep the row alone", async () => {
    setPositions({ tmdbId: 1396, ...FINISHED });
    renderRow(true);
    await waitFor(() => expect(screen.queryByRole("status")).not.toBeInTheDocument());
    expect(screen.queryByRole("region", { name: "Continua a guardare" })).not.toBeInTheDocument();
  });
});

it("removing a card moves the keyboard focus to the one beside it, and then to the page", async () => {
  const { user } = renderRow();
  (await screen.findByRole("button", { name: "Togli Inception da Continua a guardare" })).focus();
  await user.keyboard("{Enter}");
  await expect.poll(() => document.activeElement).toBe(screen.getByRole("link", { name: "Breaking Bad" }));
  expect(screen.queryByRole("link", { name: "Inception" })).not.toBeInTheDocument();

  screen.getByRole("button", { name: "Togli Breaking Bad da Continua a guardare" }).focus();
  await user.keyboard("{Enter}");
  await expect.poll(() => document.activeElement).toBe(screen.getByRole("main"));
  expect(screen.queryByRole("region", { name: "Continua a guardare" })).not.toBeInTheDocument();
});

describe("a removed title", () => {
  const DELETED = "/me/progress/movie/27205";
  const remove = async () => {
    const view = renderRow();
    await view.user.click(await screen.findByRole("button", { name: "Togli Inception da Continua a guardare" }));
    expect(screen.queryByRole("link", { name: "Inception" })).not.toBeInTheDocument();
    return view;
  };

  it("comes back with Undo, and the server never knows", async () => {
    const { user } = await remove();
    await user.click(await screen.findByRole("button", { name: "Annulla" }));
    expect(screen.getByRole("link", { name: "Inception" })).toBeInTheDocument();
    fireEvent(window, new Event("pagehide"));
    await act(() => new Promise((resolve) => setTimeout(resolve, 20)));
    expect(server.sentTo("DELETE", DELETED)).toHaveLength(0);
  });

  it("is removed for good when the message goes away", async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    await remove();
    expect(screen.getByText("Inception non è più in Continua a guardare.")).toBeInTheDocument();
    await act(() => vi.advanceTimersByTimeAsync(7000));
    expect(server.sentTo("DELETE", DELETED)).toHaveLength(0);
    await act(() => vi.advanceTimersByTimeAsync(1500));
    expect(server.sentTo("DELETE", DELETED)).toHaveLength(1);
    expect(screen.queryByRole("link", { name: "Inception" })).not.toBeInTheDocument();
  });

  it("removed again right after Undo, it has a new message", async () => {
    const { user } = await remove();
    await user.click(await screen.findByRole("button", { name: "Annulla" }));
    await user.click(screen.getByRole("button", { name: "Togli Inception da Continua a guardare" }));
    // Longer than the first message takes to leave.
    await act(() => new Promise((resolve) => setTimeout(resolve, 400)));
    expect(server.sentTo("DELETE", DELETED)).toHaveLength(0);
    await user.click(screen.getByRole("button", { name: "Annulla" }));
    expect(screen.getByRole("link", { name: "Inception" })).toBeInTheDocument();
  });

  it("does not come back when the list cannot be refreshed afterwards", async () => {
    await remove();
    server.override(http.get("*/api/v1/me/progress", () => HttpResponse.json({ code: "RATE_LIMITED" }, { status: 429 })));
    const before = server.sentTo("GET", "/me/progress").length;
    fireEvent(window, new Event("pagehide"));
    await waitFor(() => expect(server.sentTo("GET", "/me/progress").length).toBeGreaterThan(before));
    await act(() => new Promise((resolve) => setTimeout(resolve, 20)));
    expect(client.getQueryData(queryKeys.removedProgress)).toEqual([]);
    expect(screen.queryByRole("link", { name: "Inception" })).not.toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Breaking Bad" })).toBeInTheDocument();
  });

  it("is removed when the page closes, with a request that outlives it", async () => {
    await remove();
    fireEvent(window, new Event("pagehide"));
    fireEvent(window, new Event("pagehide"));
    await waitFor(() => expect(server.sentTo("DELETE", DELETED)).toMatchObject([{ keepalive: true }]));
  });

  it("is removed before the session closes", async () => {
    const { user } = await remove();
    await user.click(screen.getByRole("button", { name: "Logout" }));
    await waitFor(() => expect(server.sentTo("POST", "/auth/logout")).toHaveLength(1));
    const writes = server.sent.filter(({ method }) => method !== "GET").map(({ method, path }) => `${method} ${path}`);
    expect(writes).toEqual([`DELETE ${DELETED}`, "POST /auth/logout"]);
    expect(server.state.accounts[0]?.removed).toEqual([{ mediaType: "movie", tmdbId: 27205 }]);
  });

  it("comes back, with a message, when the server refuses", async () => {
    server.override(http.delete("*/api/v1/me/progress/:mediaType/:tmdbId", () => HttpResponse.json({ code: "INTERNAL" }, { status: 500 })));
    await remove();
    fireEvent(window, new Event("pagehide"));
    expect(await screen.findByRole("link", { name: "Inception" })).toBeInTheDocument();
    expect(await screen.findByText(/errore/)).toBeInTheDocument();
  });

  it("stays out of a list that arrives before its request leaves", async () => {
    await remove();
    await act(() => client.invalidateQueries({ queryKey: queryKeys.progressLists }));
    expect(server.sentTo("GET", "/me/progress").length).toBeGreaterThan(1);
    expect(screen.queryByRole("link", { name: "Inception" })).not.toBeInTheDocument();
    // Watching it again counts more than having removed it.
    cancelRemoval(client, { mediaType: "movie", tmdbId: 27205 });
    expect(await screen.findByRole("link", { name: "Inception" })).toBeInTheDocument();
  });
});

it("keeps its place while loading only when this browser had something to resume", async () => {
  const { unmount } = renderRow();
  expect(screen.queryByRole("status")).not.toBeInTheDocument();
  await screen.findByRole("link", { name: "Inception" });
  expect(document.cookie).toContain("ciolaflix_resumes=1");
  unmount();

  setPositions();
  renderRow(true);
  expect(screen.getByRole("status")).toBeInTheDocument();
  await waitFor(() => expect(screen.queryByRole("status")).not.toBeInTheDocument());
  expect(document.cookie).not.toContain("ciolaflix_resumes");
});
