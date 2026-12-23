import { useQueryClient } from "@tanstack/react-query";
import { act, screen, waitFor, within } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { createTranslator } from "next-intl";
import { getTranslations } from "next-intl/server";
import { startTransition } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import MoviePage, { generateMetadata as movieMetadata } from "@/app/[locale]/(detail)/movies/[id]/page";
import TvShowPage, { generateMetadata } from "@/app/[locale]/(detail)/tv/[id]/page";
import type { CastMember, Episode, MovieDetail, Progress, SeasonDetail, SeasonSummary, TvShowDetail } from "@/lib/api/types";
import { queryKeys } from "@/lib/query-keys";
import { mockEpisodes, UPCOMING_SHOW } from "@/mocks/data";
import { problem } from "@/mocks/handlers";
import { mockApi } from "@/test/api";
import { navigation } from "@/test/navigation";
import { messages, renderApp } from "@/test/render";
import { DetailHeader } from "./detail-header";
import { EpisodesRow } from "./episodes-row";
import { EpisodeList } from "./episode-list";
import { firstEpisode, isOut, nextEpisode, previousEpisode, seasonHref, seasonPart } from "./seasons";
import { TitlePage } from "./title-page";
import { StartOverButton, WatchCta } from "./watch-cta";
import { WatchHeading } from "./watch-heading";

vi.mock("next-intl/server", async () => {
  const { serverIntl } = await import("@/test/server-intl");
  return { ...serverIntl, getTranslations: vi.fn(serverIntl.getTranslations) };
});

const TODAY = "2026-12-23";
const summary = (seasonNumber: number, episodeCount = 3): SeasonSummary => ({
  seasonNumber, name: `Stagione ${seasonNumber}`, episodeCount,
});
const season = (seasonNumber: number, tmdbId = 1396): SeasonDetail => ({
  seasonNumber, name: "", episodes: mockEpisodes("it", seasonNumber, tmdbId),
});
const episode = (seasonNumber: number, episodeNumber: number, airDate: string | null = "2020-01-01"): Episode => ({
  seasonNumber, episodeNumber, title: "", overview: "", stillPath: null, runtimeMinutes: null, airDate,
});
const FUTURE = "2099-01-01";
const numbers = (seasonNumber: number) => ({ seasonNumber, episodeNumbers: season(seasonNumber).episodes.map((entry) => entry.episodeNumber) });
/** A season with more episodes than a page shows. Its numbers go on from the season before. */
const LONG = 120;
const longSeason = (seasonNumber: number): SeasonDetail => ({
  seasonNumber, name: "", episodes: Array.from({ length: LONG }, (_, index) => episode(seasonNumber, 201 + index)),
});

describe("next episode", () => {
  const first = { seasonNumber: 1, name: "", episodes: [episode(1, 1), episode(1, 2)] };
  const next = (episodeNumber: number, following: Episode[] | null, detail = first) => {
    const load = vi.fn(async (seasonNumber: number) => following && { seasonNumber, name: "", episodes: following });
    return { load, result: nextEpisode([summary(1), summary(3)], detail, episodeNumber, TODAY, load) };
  };

  it("is in the same season, without asking for another one", async () => {
    const { load, result } = next(1, null);
    expect(await result).toMatchObject({ seasonNumber: 1, episodeNumber: 2 });
    expect(load).not.toHaveBeenCalled();
  });

  it("after the last one is the first of the following season, whatever its number", async () => {
    const { load, result } = next(2, [episode(3, 62), episode(3, 63)]);
    expect(await result).toMatchObject({ seasonNumber: 3, episodeNumber: 62 });
    expect(load).toHaveBeenCalledWith(3);
  });

  it.each([
    ["has not aired", [episode(3, 1, FUTURE)]],
    ["has no date yet", [episode(3, 1, null)]],
    ["cannot be loaded", null],
  ])("is not offered when it %s", async (_reason, following) => {
    expect(await next(2, following).result).toBeNull();
  });

  it("does not skip to the following season past one that has not aired", async () => {
    const { load, result } = next(1, [episode(3, 1)], { ...first, episodes: [episode(1, 1), episode(1, 2, FUTURE)] });
    expect(await result).toBeNull();
    expect(load).not.toHaveBeenCalled();
  });
});

describe("previous episode", () => {
  const second = { seasonNumber: 2, name: "", episodes: [episode(2, 11), episode(2, 13)] };
  const previous = (episodeNumber: number, before: Episode[] | null = null, seasons = [summary(1), summary(2)]) => {
    const load = vi.fn(async (seasonNumber: number) => before && { seasonNumber, name: "", episodes: before });
    return { load, result: previousEpisode(seasons, second, episodeNumber, load) };
  };

  it("is in the same season, whatever its number, without asking for another one", async () => {
    const { load, result } = previous(13);
    expect(await result).toMatchObject({ seasonNumber: 2, episodeNumber: 11 });
    expect(load).not.toHaveBeenCalled();
  });

  it("before the first one is the last of the season before", async () => {
    expect(await previous(11, [episode(1, 9), episode(1, 10)]).result).toMatchObject({ seasonNumber: 1, episodeNumber: 10 });
  });

  it("does not exist before the first season, or when the season before cannot be loaded", async () => {
    expect(await previous(11, null, [summary(2)]).result).toBeNull();
    expect(await previous(11, null).result).toBeNull();
  });
});

describe("episodes that are out", () => {
  it("without a date an episode is out, unless an earlier one is not", () => {
    const old = episode(1, 1, null);
    const announced = [episode(1, 1, FUTURE), episode(1, 2, null)];
    expect(isOut(old, [old], TODAY)).toBe(true);
    expect(announced.map((entry) => isOut(entry, announced, TODAY))).toEqual([false, false]);
    expect(isOut(episode(1, 1, TODAY), [], TODAY)).toBe(true);
  });

  it("a show starts from its first episode, if that is out", () => {
    const announced = { seasonNumber: 1, name: "", episodes: [episode(1, 1, FUTURE), episode(1, 2, null)] };
    expect(firstEpisode([summary(1)], announced, TODAY)).toBeNull();
    expect(firstEpisode([summary(1), summary(2)], season(2), TODAY)).toEqual({ seasonNumber: 1, episodeNumber: 1 });
    expect(firstEpisode([], null, TODAY)).toBeNull();
  });
});

describe("part of a season on show", () => {
  const { episodes } = longSeason(2);
  const shown = (near?: number, all = episodes) => {
    const part = seasonPart({ seasonNumber: 2, name: "", episodes: all }, TODAY, near);
    return { ...part, episodes: part.episodes.map(({ episodeNumber }) => episodeNumber) };
  };

  it("is all of it, up to a hundred episodes", () => {
    expect(shown(250, episodes.slice(0, 100))).toMatchObject({ groups: [], group: 0, episodes: { length: 100 } });
    expect(shown(undefined, [])).toMatchObject({ groups: [], group: 0, episodes: [] });
  });

  it.each([
    ["the first group", undefined, 0, 201, 250],
    ["the group with the episode asked for", 251, 1, 251, 300],
    ["the last group, which can be shorter", 320, 2, 301, 320],
    ["the first group when there is no such episode", 999, 0, 201, 250],
  ])("is %s in a longer one", (_case, near, group, first, last) => {
    const part = shown(near);
    expect(part.groups).toEqual([[201, 250], [251, 300], [301, 320]]);
    expect(part.group).toBe(group);
    expect([part.episodes[0], part.episodes.at(-1)]).toEqual([first, last]);
  });

  it("an episode without a date is not out if an earlier one is not, even in another group", () => {
    const announced = episodes.map((entry, index) => (index < 40 ? entry : { ...entry, airDate: index === 40 ? FUTURE : null }));
    expect(seasonPart({ seasonNumber: 2, name: "", episodes: announced }, TODAY, 260).episodes.some((entry) => entry.isOut)).toBe(false);
  });

  it("has an address that names one of its episodes, whatever happens to the groups", () => {
    expect(seasonHref(1396, 2, 251)).toBe("/tv/1396?season=2&near=251");
    expect(seasonHref(1396, 2)).toBe("/tv/1396?season=2");
  });
});

const progress = (more: Partial<Progress>): Progress => ({
  mediaType: "tv", tmdbId: 1396, status: "watching", positionSeconds: 1500, durationSeconds: 2800, seasonNumber: 1, episodeNumber: 1,
  updatedAt: "2026-12-20T20:00:00Z", ...more,
});

describe("header", () => {
  const media = {
    mediaType: "movie", tmdbId: 603, title: "Matrix", overview: "", posterPath: null, backdropPath: null, year: null, voteAverage: 0, genreIds: [],
  } as const;
  const actor = (name: string): CastMember => ({ name, character: null, profilePath: null });
  const show = (props: Partial<Parameters<typeof DetailHeader>[0]>) =>
    renderApp(
      <DetailHeader
        media={{ ...media, genreIds: [] }} length={null} authors={{ label: "Regia", names: [] }} genres={[]} cast={[]} action={null} startOver={null}
        {...props}
      />,
    );

  beforeEach(() => {
    mockApi();
  });

  it("without a backdrop the poster takes its place, and without either there is no empty box", () => {
    const { container, unmount } = show({ media: { ...media, genreIds: [], backdropPath: "/b.jpg", posterPath: "/p.jpg" } });
    expect(container.querySelector("img")?.src).toContain("b.jpg");
    unmount();
    const poster = show({ media: { ...media, genreIds: [], posterPath: "/p.jpg" } });
    expect(poster.container.querySelector("img")?.src).toContain("p.jpg");
    poster.unmount();
    show({});
    expect(screen.queryByTestId("image-placeholder")).not.toBeInTheDocument();
  });

  it("missing data is not shown, not even its label", () => {
    show({});
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent("Matrix");
    for (const label of ["Regia", "Cast", "Generi"]) expect(screen.queryByText(label)).not.toBeInTheDocument();
    expect(screen.queryByText(/su 10/)).not.toBeInTheDocument();
  });

  it("shows the first five actors and the genres as links", () => {
    show({ cast: ["A", "B", "C", "D", "E", "F"].map(actor), genres: [{ id: 28, name: "Azione" }] });
    expect(screen.getByText("A, B, C, D, E")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Azione" })).toHaveAttribute("href", "/it/movies?genre=28");
  });

  it("names up to three authors", () => {
    const names = ["Lana Wachowski", "Lilly Wachowski"];
    const { unmount } = show({ authors: { label: "Regia", names } });
    expect(screen.getByText("Lana Wachowski, Lilly Wachowski")).toBeInTheDocument();
    unmount();
    show({ authors: { label: "Creata da", names: ["A", "B", "C", "D"] } });
    expect(screen.getByText("A, B, C")).toBeInTheDocument();
  });

  it("only a long story can be opened and closed, and it is all in the page", async () => {
    const story = "Una giovane cartografa parte per una spedizione. ".repeat(10).trim();
    const { user, unmount } = show({ media: { ...media, genreIds: [], overview: story } });
    expect(screen.getByText(story)).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Leggi tutto" }));
    await user.click(screen.getByRole("button", { name: "Mostra meno" }));
    expect(screen.getByRole("button", { name: "Leggi tutto" })).toBeInTheDocument();
    unmount();
    show({ media: { ...media, genreIds: [], overview: "Una giovane cartografa parte per una spedizione." } });
    expect(screen.queryByRole("button", { name: "Leggi tutto" })).not.toBeInTheDocument();
  });
});

describe("main action", () => {
  const tv = { mediaType: "tv", tmdbId: 1396 } as const;
  const show = { firstEpisode: { seasonNumber: 1, episodeNumber: 1 }, seasons: [summary(1), summary(2, 2)], season: numbers(1) };

  it("a guest starts from the first episode", () => {
    mockApi();
    renderApp(<WatchCta media={tv} kind="mp4" show={show} />);
    expect(screen.getByRole("link", { name: "Guarda S1:E1" })).toHaveAttribute("href", "/it/tv/1396?season=1&episode=1");
  });

  it.each(["mp4", "none"] as const)("anyone who has started resumes their episode, even if the first one is %s", async (kind) => {
    mockApi({ signedIn: true });
    renderApp(<WatchCta media={tv} kind={kind} show={show} />);
    expect(await screen.findByRole("link", { name: "Riprendi S1:E2 da 0:09" })).toHaveAttribute(
      "href",
      // The link already says where it starts from: the player does not ask again.
      "/it/tv/1396?season=1&episode=2&from=saved",
    );
  });

  describe("when the episode to resume is not the first", () => {
    const S2E1 = { status: "next_up", positionSeconds: 0, durationSeconds: 0, seasonNumber: 2, episodeNumber: 1 } as const;
    const PLAYBACK = "/playback/tv/1396";
    const signIn = (saved: Partial<Progress>) => {
      const server = mockApi({ signedIn: true });
      server.override(http.get("*/me/progress/tv/1396", () => HttpResponse.json(progress(saved))));
      return server;
    };

    /** Season 1 of the sample show has files, season 2 has none. */
    it("and has no video, it is named and there is nothing to press", async () => {
      signIn(S2E1);
      renderApp(
        <>
          <WatchCta media={tv} kind="mp4" show={show} />
          <StartOverButton media={tv} kind="mp4" show={show} />
        </>,
      );
      expect(await screen.findByText("S2:E1 non ancora disponibile")).toBeInTheDocument();
      expect(screen.queryByRole("link")).not.toBeInTheDocument();
    });

    it("the button stays as it was until the server says whether it can be played", async () => {
      const server = signIn(S2E1);
      let answer = () => {};
      const asked = new Promise<void>((resolve) => {
        answer = resolve;
      });
      server.override(http.get("*/playback/tv/1396", () => asked.then(() => undefined)));
      renderApp(<WatchCta media={tv} kind="mp4" show={show} />);
      await waitFor(() => expect(server.sentTo("GET", PLAYBACK)).toHaveLength(1));
      expect(screen.getByRole("link")).toHaveAccessibleName("Guarda S1:E1");
      answer();
      expect(await screen.findByText("S2:E1 non ancora disponibile")).toBeInTheDocument();
      expect(server.sentTo("GET", PLAYBACK).map(({ path }) => path)).toEqual([`${PLAYBACK}?seasonNumber=2&episodeNumber=1`]);
    });

    it.each(["RATE_LIMITED", "INTERNAL"] as const)("it can be tried anyway when the server answers %s", async (code) => {
      signIn(S2E1).override(http.get("*/playback/tv/1396", () => problem(code)));
      renderApp(<WatchCta media={tv} kind="mp4" show={show} />);
      expect(await screen.findByRole("link", { name: "Guarda S2:E1" })).toHaveAttribute("href", "/it/tv/1396?season=2&episode=1");
    });

    it("moving on to the next one, the button does not go back to the first", async () => {
      const server = signIn({ episodeNumber: 2 });
      const Client = () => {
        const client = useQueryClient();
        return <button onClick={() => client.invalidateQueries({ queryKey: queryKeys.progress(tv) })}>Refresh</button>;
      };
      const { user } = renderApp(
        <>
          <WatchCta media={tv} kind="mp4" show={show} />
          <Client />
        </>,
      );
      const labels = new Set<string>();
      await screen.findByRole("link", { name: "Riprendi S1:E2 da 25:00" });
      const observer = new MutationObserver(() => labels.add(screen.queryByRole("link")?.textContent ?? "none"));
      observer.observe(document.body, { subtree: true, childList: true, characterData: true });
      server.override(http.get("*/me/progress/tv/1396", () => HttpResponse.json(progress(S2E1))));
      await user.click(screen.getByRole("button", { name: "Refresh" }));
      await screen.findByText("S2:E1 non ancora disponibile");
      observer.disconnect();
      expect([...labels]).toEqual(["none"]);
    });

    it.each([
      ["the first one, which the page already knows", {}, "Riprendi S1:E1 da 25:00"],
      ["one left halfway, which has a video", { episodeNumber: 2 }, "Riprendi S1:E2 da 25:00"],
    ])("nothing more is asked about %s", async (_case, saved, name) => {
      const server = signIn(saved);
      renderApp(<WatchCta media={tv} kind="mp4" show={show} />);
      await screen.findByRole("link", { name });
      expect(server.sentTo("GET", PLAYBACK)).toHaveLength(0);
    });
  });

  it.each([
    ["season", { seasonNumber: 9, episodeNumber: 1 }],
    ["special", { seasonNumber: 0, episodeNumber: 1 }],
    ["episode", { seasonNumber: 1, episodeNumber: 77 }],
  ])("a saved %s that the page cannot open is not offered", async (_kind, saved) => {
    const server = mockApi({ signedIn: true });
    server.override(http.get("*/me/progress/tv/1396", () => HttpResponse.json(progress(saved))));
    renderApp(<WatchCta media={tv} kind="mp4" show={show} />);
    await waitFor(() => expect(server.sentTo("GET", "/me/progress/tv/1396")).toHaveLength(1));
    await act(() => new Promise((resolve) => setTimeout(resolve, 20)));
    expect(screen.getByRole("link", { name: "Guarda S1:E1" })).toBeInTheDocument();
  });

  it.each([
    ["without a video", "none", show],
    ["with no episode out yet", null, { ...show, firstEpisode: null }],
  ] as const)("a title %s says so, and there is nothing to press", (_case, kind, given) => {
    mockApi();
    renderApp(<WatchCta media={tv} kind={kind} show={given} />);
    expect(screen.getByText("Non ancora disponibile")).toBeInTheDocument();
    expect(screen.queryByRole("link")).not.toBeInTheDocument();
  });
});

describe("start over", () => {
  const tv = { mediaType: "tv", tmdbId: 1396 } as const;
  const show = { firstEpisode: { seasonNumber: 1, episodeNumber: 1 }, seasons: [summary(1), summary(2, 2)], season: numbers(1) };
  const startOver = async (saved: Partial<Progress>) => {
    const server = mockApi({ signedIn: true });
    server.override(http.get("*/me/progress/tv/1396", () => HttpResponse.json(progress(saved))));
    renderApp(<StartOverButton media={tv} kind="mp4" show={show} />);
    await waitFor(() => expect(server.sentTo("GET", "/me/progress/tv/1396")).toHaveLength(1));
    await act(() => new Promise((resolve) => setTimeout(resolve, 20)));
    return screen.queryByRole("link", { name: "Guarda S1:E1 dall'inizio" });
  };

  it("is offered for an episode left halfway, and the player does not ask again", async () => {
    expect(await startOver({})).toHaveAttribute("href", "/it/tv/1396?season=1&episode=1&from=beginning");
  });

  it("is not offered when watching starts from the beginning anyway", async () => {
    expect(await startOver({ status: "next_up", positionSeconds: 0 })).not.toBeInTheDocument();
  });
});

describe("beside and under the player", () => {
  type ListProps = Parameters<typeof EpisodeList>[0];
  const list = (props: Partial<ListProps> = {}) => (
    <EpisodeList
      tmdbId={1396} seasons={[summary(1), summary(2, 2)]} part={seasonPart(season(1), TODAY)} playing={2} hasVideo today={TODAY}
      {...props}
    />
  );
  const rows = () => within(screen.getByRole("region", { name: "Episodi" })).getAllByRole("listitem");
  const links = () => rows().map((row) => within(row).getByRole("link").getAttribute("href"));
  const menu = () => screen.getByRole("combobox", { name: "Stagione" });
  const FIRST_SEASON = [1, 2, 3].map((number) => `/it/tv/1396?season=1&episode=${number}`);
  const SECOND_SEASON = [1, 2].map((number) => `/it/tv/1396?season=2&episode=${number}`);
  const chooseSecondSeason = async (user: ReturnType<typeof renderApp>["user"]) => {
    act(() => menu().focus());
    await user.keyboard("{Enter}{ArrowDown}{Enter}");
  };

  it("the list marks the episode being played and says how much was watched", async () => {
    mockApi({ signedIn: true });
    renderApp(list());
    expect(rows().map((row) => within(row).getByRole("link").getAttribute("aria-current"))).toEqual([null, "true", null]);
    expect(rows()[1]).toHaveTextContent("Stai guardando questo");
    expect(links()).toEqual(FIRST_SEASON);
    await waitFor(() => expect(within(rows()[1]!).getByRole("progressbar", { hidden: true })).toBeInTheDocument());
  });

  it("without a video the episode is only the one chosen", () => {
    mockApi();
    renderApp(list({ hasVideo: false }));
    expect(rows()[1]).toHaveTextContent("Episodio scelto");
    expect(within(rows()[1]!).getByRole("link")).toHaveAttribute("aria-current", "true");
    expect(screen.queryByText("Stai guardando questo")).not.toBeInTheDocument();
  });

  it("an episode that has not aired cannot be opened from the list", () => {
    mockApi();
    const episodes = [episode(1, 1), episode(1, 2), episode(1, 3, FUTURE)];
    renderApp(list({ part: seasonPart({ ...season(1), episodes }, TODAY) }));
    expect(rows()[2]).toHaveTextContent("Dal 1 gennaio 2099");
    expect(within(rows()[2]!).queryByRole("link")).not.toBeInTheDocument();
  });

  it("the list opens on the episode being played, with part of the one before, and the page does not move", () => {
    mockApi();
    const scrollIntoView = vi.spyOn(Element.prototype, "scrollIntoView");
    vi.spyOn(HTMLElement.prototype, "offsetTop", "get").mockReturnValue(80);
    vi.spyOn(HTMLElement.prototype, "offsetHeight", "get").mockReturnValue(72);
    renderApp(list());
    expect(screen.getByRole("list").scrollTop).toBe(44);
    expect(scrollIntoView).not.toHaveBeenCalled();
    vi.restoreAllMocks();
  });

  it("the episodes of another season are asked for once, and the page stays on the one being played", async () => {
    const server = mockApi();
    const { user } = renderApp(list());
    await chooseSecondSeason(user);
    expect(menu()).toHaveTextContent("Stagione 2 (2 ep)");
    await waitFor(() => expect(links()).toEqual(SECOND_SEASON));
    expect(screen.queryByText("Stai guardando questo")).not.toBeInTheDocument();
    expect(navigation.router.push).not.toHaveBeenCalled();

    await user.keyboard("{Enter}{ArrowUp}{Enter}");
    expect(links()).toEqual(FIRST_SEASON);
    await chooseSecondSeason(user);
    expect(links()).toEqual(SECOND_SEASON);
    expect(server.sentTo("GET", "/catalog/tv/1396/seasons/2")).toHaveLength(1);
    expect(server.sentTo("GET", "/catalog/tv/1396/seasons/1")).toHaveLength(0);
  });

  it("when the video goes on to another season, the list follows it", async () => {
    mockApi();
    const { user, rerender } = renderApp(list({ playing: 3 }));
    await chooseSecondSeason(user);
    rerender(list({ part: seasonPart(season(2), TODAY), playing: 1 }));
    expect(rows()[0]).toHaveTextContent("Stai guardando questo");
    await user.keyboard("{Enter}{ArrowUp}{Enter}");
    await waitFor(() => expect(links()).toEqual(FIRST_SEASON));
  });

  it("a season that does not load can be tried again", async () => {
    const server = mockApi();
    let isDown = true;
    server.override(http.get("*/catalog/tv/1396/seasons/2", () => (isDown ? problem("RATE_LIMITED") : undefined)));
    const { user } = renderApp(list());
    await chooseSecondSeason(user);
    const retry = await screen.findByRole("button", { name: "Riprova" });
    isDown = false;
    await user.click(retry);
    expect(screen.getByRole("region", { name: "Episodi" })).toHaveFocus();
    await waitFor(() => expect(links()).toEqual(SECOND_SEASON));
  });

  it("with a single season there is nothing to choose", () => {
    mockApi();
    renderApp(list({ seasons: [summary(1)] }));
    expect(screen.getByRole("region", { name: "Stagione 1 (3 ep)" })).toBeInTheDocument();
    expect(screen.queryByRole("combobox")).not.toBeInTheDocument();
  });

  describe("a long season", () => {
    const groups = () => screen.getByRole("combobox", { name: "Gruppo di episodi" });
    const long = (playing: number) => list({ seasons: [summary(1), summary(2, LONG)], part: seasonPart(longSeason(2), TODAY, playing), playing });
    const span = () => [links()[0], links().at(-1)].map((href) => href?.split("episode=")[1]);
    const mockLong = () => {
      const server = mockApi();
      server.override(http.get("*/catalog/tv/1396/seasons/2", () => HttpResponse.json(longSeason(2))));
      return server;
    };

    it("opens on the group being watched, and the menu brings the others without touching the video", async () => {
      const server = mockLong();
      const { user } = renderApp(long(251));
      expect(groups()).toHaveTextContent("Ep 251–300");
      expect(span()).toEqual(["251", "300"]);
      expect(server.sent.filter(({ path }) => path.includes("/seasons/"))).toHaveLength(0);

      act(() => groups().focus());
      await user.keyboard("{Enter}{ArrowDown}{Enter}");
      expect(groups()).toHaveTextContent("Ep 301–320");
      await waitFor(() => expect(span()).toEqual(["301", "320"]));
      expect(screen.queryByText("Stai guardando questo")).not.toBeInTheDocument();
      expect(groups()).toHaveFocus();
      expect(navigation.router.push).not.toHaveBeenCalled();

      await user.keyboard("{Enter}{ArrowUp}{Enter}");
      expect(span()).toEqual(["251", "300"]);
      expect(rows()[0]).toHaveTextContent("Stai guardando questo");
      expect(server.sentTo("GET", "/catalog/tv/1396/seasons/2")).toHaveLength(1);
    });

    it("beside the menu of the groups there is only the name of the season", () => {
      mockLong();
      const { unmount } = renderApp(long(251));
      expect(menu()).toHaveTextContent(/^Stagione 2$/);
      unmount();
      renderApp(list({ seasons: [summary(2, LONG)], part: seasonPart(longSeason(2), TODAY), playing: 201 }));
      expect(screen.getByRole("region", { name: "Stagione 2" })).toBeInTheDocument();
    });

    it("the list follows the video to another group", async () => {
      mockLong();
      const { user, rerender } = renderApp(long(250));
      act(() => groups().focus());
      await user.keyboard("{Enter}{End}{Enter}");
      await waitFor(() => expect(span()).toEqual(["301", "320"]));
      rerender(long(251));
      expect(span()).toEqual(["251", "300"]);
      expect(rows()[0]).toHaveTextContent("Stai guardando questo");
    });

    it("chosen from the menu, it opens on its first group", async () => {
      mockLong();
      const { user } = renderApp(list({ seasons: [summary(1), summary(2, LONG)] }));
      expect(screen.queryByRole("combobox", { name: "Gruppo di episodi" })).not.toBeInTheDocument();
      await chooseSecondSeason(user);
      expect(within(screen.getByRole("list")).getAllByRole("listitem", { hidden: true })).toHaveLength(50);
      await waitFor(() => expect(span()).toEqual(["201", "250"]));
      expect(groups()).toHaveTextContent("Ep 201–250");
    });
  });

  it("the buttons lead to the episodes before and after, if there are any", () => {
    const heading = (previous: Episode | null, next: Episode | null) => (
      <WatchHeading media={{ mediaType: "tv", tmdbId: 1396 }} title="Breaking Bad" episode={{ label: "S2:E1", previous, next }} />
    );
    const { rerender } = renderApp(heading(episode(1, 3), episode(2, 2)));
    expect(screen.getByRole("link", { name: "Episodio precedente, S1:E3" })).toHaveAttribute("href", "/it/tv/1396?season=1&episode=3");
    expect(screen.getByRole("link", { name: "Episodio successivo, S2:E2" })).toHaveAttribute("href", "/it/tv/1396?season=2&episode=2");
    rerender(heading(null, null));
    expect(screen.queryByRole("navigation")).not.toBeInTheDocument();
  });
});

describe("episodes", () => {
  type RowProps = Parameters<typeof EpisodesRow>[0];
  const row = (props: Partial<RowProps> = {}) => {
    const seasonNumber = props.seasonNumber ?? 1;
    return (
      <EpisodesRow
        tmdbId={1396} seasons={[summary(1), summary(2, 2)]} seasonNumber={seasonNumber} part={seasonPart(season(seasonNumber), TODAY)}
        isChosen={false}
        {...props}
      />
    );
  };
  const show = (props?: Partial<RowProps>) => renderApp(row(props));
  const episodes = () => within(screen.getByRole("region", { name: "Episodi" })).getAllByRole("article");
  const menu = () => screen.getByRole("combobox", { name: "Stagione" });

  it("each one says how much is left to watch", async () => {
    mockApi({ signedIn: true });
    show();
    await waitFor(() => expect(episodes()[1]).toHaveTextContent("Ancora 1m"));
    expect(episodes()[0]).toHaveTextContent("47m");
  });

  it("one that has not aired has its date, if there is one, and cannot be opened", () => {
    mockApi();
    show({ part: seasonPart({ ...season(1), episodes: [episode(1, 1), episode(1, 2, FUTURE), episode(1, 3, null)] }, TODAY) });
    const [aired, dated, undated] = episodes() as [HTMLElement, HTMLElement, HTMLElement];
    expect(within(aired).getByRole("link")).toBeInTheDocument();
    expect(dated).toHaveTextContent("Dal 1 gennaio 2099");
    expect(undated).toHaveTextContent("Non ancora disponibile");
    for (const card of [dated, undated]) expect(within(card).queryByRole("link")).not.toBeInTheDocument();
  });

  it.each([
    ["without episodes", seasonPart({ ...season(1), episodes: [] }, TODAY), () => screen.getByText("Non ci sono ancora episodi per questa stagione.")],
    ["that does not load", null, () => screen.getByRole("button", { name: "Riprova" })],
  ])("a season %s says so, and another one can still be chosen", (_case, none, message) => {
    mockApi();
    show({ part: none });
    expect(message()).toBeInTheDocument();
    expect(menu()).toBeInTheDocument();
  });

  it("changing season from the keyboard leaves the focus on the menu", async () => {
    mockApi();
    const { user, rerender } = show();
    act(() => menu().focus());
    await user.keyboard("{Enter}{ArrowDown}{Enter}");
    expect(navigation.router.push).toHaveBeenCalledWith("/it/tv/1396?season=2", { scroll: false });
    rerender(row({ seasonNumber: 2, isChosen: true }));
    expect(menu()).toHaveTextContent("Stagione 2 (2 ep)");
    expect(menu()).toHaveFocus();
  });

  describe("the season to resume", () => {
    const resumed = ["/it/tv/1396?season=1", { scroll: false }];

    it("opens by itself, unless the address already has one", async () => {
      mockApi({ signedIn: true });
      const { unmount } = show({ seasonNumber: 2 });
      await waitFor(() => expect(navigation.router.replace).toHaveBeenCalledWith(...resumed));
      unmount();
      navigation.router.replace.mockClear();
      const server = mockApi({ signedIn: true });
      show({ seasonNumber: 2, isChosen: true });
      await waitFor(() => expect(server.sentTo("GET", "/me/progress/tv/1396")).toHaveLength(1));
      await act(() => new Promise((resolve) => setTimeout(resolve, 20)));
      expect(navigation.router.replace).not.toHaveBeenCalled();
    });

    it.each(["link", "menu"])("does not when it arrives after the user has pressed a %s", async (pressed) => {
      const server = mockApi({ signedIn: true });
      let answer = () => {};
      const asked = new Promise<void>((resolve) => {
        answer = resolve;
      });
      server.override(
        http.get("*/me/progress/tv/1396", async () => {
          await asked;
          return HttpResponse.json(progress({}));
        }),
      );
      const { user } = show({ seasonNumber: 2 });
      await waitFor(() => expect(server.sentTo("GET", "/me/progress/tv/1396")).toHaveLength(1));
      if (pressed === "link") {
        // jsdom cannot open pages.
        document.addEventListener("click", (event) => event.preventDefault(), { once: true });
        await user.click(within(episodes()[0] as HTMLElement).getByRole("link"));
      } else {
        act(() => menu().focus());
        await user.keyboard("{Enter}{Escape}");
      }
      answer();
      await act(() => new Promise((resolve) => setTimeout(resolve, 20)));
      expect(navigation.router.replace).not.toHaveBeenCalled();
    });
  });
});

describe("a long season in the row", () => {
  const seasons = [summary(1), summary(2, LONG)];
  const row = (near?: number, isChosen = true, shown = near) => (
    <EpisodesRow tmdbId={1396} seasons={seasons} seasonNumber={2} part={seasonPart(longSeason(2), TODAY, shown)} isChosen={isChosen} near={near} />
  );
  const groups = () => screen.getByRole("combobox", { name: "Gruppo di episodi" });
  const resume = (saved: Partial<Progress>) => {
    const server = mockApi({ signedIn: true });
    server.override(http.get("*/me/progress/tv/1396", () => HttpResponse.json(progress(saved))));
    return async () => {
      await waitFor(() => expect(server.sentTo("GET", "/me/progress/tv/1396")).toHaveLength(1));
      await act(() => new Promise((resolve) => setTimeout(resolve, 20)));
    };
  };

  it("has a menu of groups, whose choice is in the address and keeps the focus", async () => {
    mockApi();
    const { user, rerender } = renderApp(row());
    expect(within(screen.getByRole("region", { name: "Episodi" })).getAllByRole("article")).toHaveLength(50);
    expect(groups()).toHaveTextContent("Ep 201–250");
    act(() => groups().focus());
    await user.keyboard("{Enter}{End}{Enter}");
    expect(navigation.router.push).toHaveBeenCalledWith("/it/tv/1396?season=2&near=301", { scroll: false });
    rerender(row(301));
    expect(groups()).toHaveTextContent("Ep 301–320");
    expect(groups()).toHaveFocus();
    expect(within(screen.getByRole("region", { name: "Episodi" })).getAllByRole("article")).toHaveLength(20);
  });

  it("starts from the episode in the address, which can be anywhere in its group", () => {
    // In cards: each one is a pixel after the one before.
    vi.spyOn(HTMLElement.prototype, "offsetLeft", "get").mockImplementation(function (this: HTMLElement) {
      return [...(this.parentElement?.children ?? [])].indexOf(this);
    });
    mockApi();
    renderApp(row(249));
    expect(within(screen.getByRole("region", { name: "Episodi" })).getByRole("list").scrollLeft).toBe(48);
  });

  it("the menu of the groups keeps its place while another season loads", async () => {
    mockApi();
    let arrive = () => {};
    const page = new Promise<void>((resolve) => (arrive = resolve));
    navigation.router.push.mockImplementation(() => startTransition(() => page));
    const { user } = renderApp(row());
    act(() => screen.getByRole("combobox", { name: "Stagione" }).focus());
    await user.keyboard("{Enter}{Home}{Enter}");
    expect(groups()).toHaveClass("invisible");
    await act(async () => arrive());
    expect(groups()).not.toHaveClass("invisible");
  });

  it("does not move when the position arrives after the user has opened the menu of the groups", async () => {
    const server = mockApi({ signedIn: true });
    let answer = () => {};
    const asked = new Promise<void>((resolve) => (answer = resolve));
    server.override(http.get("*/me/progress/tv/1396", () => asked.then(() => HttpResponse.json(progress({ seasonNumber: 2, episodeNumber: 260 })))));
    const { user } = renderApp(row());
    act(() => groups().focus());
    await user.keyboard("{Enter}{Escape}");
    answer();
    await act(() => new Promise((resolve) => setTimeout(resolve, 20)));
    expect(server.sentTo("GET", "/me/progress/tv/1396")).toHaveLength(1);
    expect(navigation.router.replace).not.toHaveBeenCalled();
  });

  it.each([
    ["nothing", false],
    ["only the season", true],
  ])("opens on the group to resume when the address has %s", async (_case, isChosen) => {
    const settled = resume({ seasonNumber: 2, episodeNumber: 260 });
    renderApp(row(undefined, isChosen));
    await settled();
    expect(navigation.router.replace).toHaveBeenCalledWith("/it/tv/1396?season=2&near=260", { scroll: false });
  });

  it.each([
    ["the group is in the address", 201, 201, { seasonNumber: 2, episodeNumber: 260 }],
    ["it is already on show", undefined, 260, { seasonNumber: 2, episodeNumber: 260 }],
    ["the season in the address is another one", undefined, 201, { seasonNumber: 1, episodeNumber: 1 }],
  ])("does not move when %s", async (_case, near, shown, saved) => {
    const settled = resume(saved);
    renderApp(row(near, true, shown));
    await settled();
    expect(navigation.router.replace).not.toHaveBeenCalled();
  });

  it("chosen from the menu of the seasons, opens on the episode to resume", async () => {
    const settled = resume({ seasonNumber: 2, episodeNumber: 260 });
    const { user } = renderApp(
      <EpisodesRow tmdbId={1396} seasons={seasons} seasonNumber={1} part={seasonPart(season(1), TODAY)} isChosen />,
    );
    await settled();
    act(() => screen.getByRole("combobox", { name: "Stagione" }).focus());
    await user.keyboard("{Enter}{ArrowDown}{Enter}");
    expect(navigation.router.push).toHaveBeenCalledWith("/it/tv/1396?season=2&near=260", { scroll: false });
  });
});

describe("page of a movie", () => {
  it.each([
    [["Christopher Nolan"], "Director"],
    [["Lana Wachowski", "Lilly Wachowski"], "Directors"],
  ])("directed by %j, it says %s", async (directors, label) => {
    const server = mockApi();
    const sample = (await (await fetch("http://localhost/api/v1/catalog/movies/27205?locale=en")).json()) as MovieDetail;
    server.override(http.get("*/catalog/movies/27205", () => HttpResponse.json({ ...sample, directors })));
    // Italian has one word for both.
    vi.mocked(getTranslations).mockResolvedValueOnce(createTranslator({ locale: "en", messages: messages.en, namespace: "detail" }) as never);
    renderApp(await MoviePage({ params: Promise.resolve({ locale: "en", id: "27205" }), searchParams: Promise.resolve({}) }), { locale: "en" });
    expect(screen.getByText(label)).toBeInTheDocument();
    expect(screen.getByText(directors.join(", "))).toBeInTheDocument();
  });
});

describe("page of a show", () => {
  const props = (query: Record<string, string>, id = "1396") => ({
    params: Promise.resolve({ locale: "it", id }),
    searchParams: Promise.resolve(query),
  });

  let server: ReturnType<typeof mockApi>;
  beforeEach(() => {
    server = mockApi();
  });

  /** The show as the server describes it, with something changed. */
  const describeShow = async (more: Partial<TvShowDetail>) => {
    const sample = (await (await fetch("http://localhost/api/v1/catalog/tv/1396?locale=it")).json()) as TvShowDetail;
    server.override(http.get("*/catalog/tv/1396", () => HttpResponse.json({ ...sample, ...more })));
  };

  const playEpisode = async (query: ReturnType<typeof props>) => {
    renderApp(await TvShowPage(query));
    const frame = await screen.findByTitle<HTMLIFrameElement>(/^Video: /);
    const say = (event: string) =>
      act(() => {
        const data = { type: "PLAYER_EVENT", data: { event, currentTime: 100, duration: 100, video_id: 1396 } };
        window.dispatchEvent(new MessageEvent("message", { data, origin: window.location.origin, source: frame.contentWindow }));
      });
    return { say };
  };

  it("hides the specials and writes the totals", async () => {
    renderApp(await TvShowPage(props({ season: "0" })));
    expect(screen.getByText(/^2 Stagioni • 5 Ep$/)).toBeInTheDocument();
    expect(screen.getByRole("combobox", { name: "Stagione" })).toHaveTextContent("Stagione 1 (3 ep)");
  });

  it.each([
    ["the seasons it shows, not those without episodes", [2, 0, 1], 3, "2 Stagioni • 3 Ep"],
    ["no episodes when they are fewer than the seasons", [2, 4, 1], 2, "3 Stagioni"],
    ["no episodes when their number is not known", [4], null, "1 Stagione"],
  ])("counts %s", async (_case, counts, numberOfEpisodes, text) => {
    const seasons = counts.map((episodeCount, index) => summary(index + 1, episodeCount));
    await describeShow({ seasons, numberOfSeasons: 25, numberOfEpisodes });
    renderApp(await TvShowPage(props({})));
    expect(screen.getByText(text)).toBeInTheDocument();
  });

  it("of a long season only a group reaches the browser, and the episodes before and after are those of the season", async () => {
    await describeShow({ seasons: [summary(1), summary(2, LONG)] });
    server.override(http.get("*/catalog/tv/1396/seasons/2", () => HttpResponse.json(longSeason(2))));
    const { unmount } = renderApp(await TvShowPage(props({ season: "2", near: "260" })));
    expect(within(screen.getByRole("region", { name: "Episodi" })).getAllByRole("article")).toHaveLength(50);
    expect(screen.getByRole("link", { name: "S2:E260" })).toBeInTheDocument();
    unmount();

    // The first of its group: the one before is in another.
    renderApp(await TvShowPage(props({ season: "2", episode: "251" })));
    expect(within(screen.getByRole("region", { name: "Episodi" })).getAllByRole("listitem")).toHaveLength(50);
    expect(screen.getByRole("link", { name: /^S2:E251/ })).toHaveAttribute("aria-current");
    expect(screen.getByRole("link", { name: "Episodio precedente, S2:E250" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Episodio successivo, S2:E252" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Chiudi il player" })).toHaveAttribute("href", "/it/tv/1396?season=2&near=251");
  });

  it.each([
    ["1", "Stai guardando questo"],
    ["2", "Episodio scelto"],
  ])("in season %s the list says of the episode: %s, as it has a video or not", async (number, text) => {
    renderApp(await TvShowPage(props({ season: number, episode: "1" })));
    expect(screen.getByText(text)).toBeInTheDocument();
  });

  it("while an episode plays, the name of the tab says which one", async () => {
    renderApp(await TvShowPage(props({ season: "1", episode: "2" })));
    expect(screen.getByRole("region", { name: /Breaking Bad, S1:E2 • Episodio 2/ })).toBeInTheDocument();
    expect(await generateMetadata(props({ season: "1", episode: "2" }))).toMatchObject({ title: "Breaking Bad, S1:E2 • Episodio 2" });
    expect(screen.getByRole("combobox", { name: "Stagione" })).toHaveTextContent("Stagione 1 (3 ep)");
  });

  it("a link to a title shows its image, or its poster, and says something about it", async () => {
    const { description, openGraph } = await generateMetadata(props({}));
    expect(description).toMatch(/professore di chimica/);
    expect(openGraph).toMatchObject({
      title: "Breaking Bad", description, images: [expect.stringMatching(/^https:\/\/image\.tmdb\.org\/t\/p\/w1280\/\w+\.jpg$/)],
    });
    const movie = await movieMetadata({ params: Promise.resolve({ locale: "it", id: "550" }), searchParams: Promise.resolve({}) });
    expect(movie.openGraph).toMatchObject({ images: [expect.stringContaining("/t/p/w780/")] });
    const unknown = await movieMetadata({ params: Promise.resolve({ locale: "it", id: "999001" }), searchParams: Promise.resolve({}) });
    expect(unknown).toMatchObject({ title: "Film senza locandina", description: "Film", openGraph: { images: undefined } });
  });

  /** Season 1 of the sample show has files, season 2 has none. */
  it.each([
    ["1", true],
    ["3", false],
  ])("after episode %s the player offers the next one: %s, as it has a video or not", async (number, isOffered) => {
    const { say } = await playEpisode(props({ season: "1", episode: number }));
    say("ended");
    expect(screen.queryByRole("group", { name: /^Prossimo episodio/ }) !== null).toBe(isOffered);
    // Its page can be opened anyway.
    expect(screen.getByRole("link", { name: /^Episodio successivo/ })).toBeInTheDocument();
  });

  it.each([
    ["without an episode", { play: "1" }, "1396"],
    ["with an episode that does not exist", { season: "1", episode: "99" }, "1396"],
    ["with an episode that has not aired", { season: "2", episode: "2" }, String(UPCOMING_SHOW)],
  ])("an address %s opens the page without the player", async (_case, query, id) => {
    renderApp(await TvShowPage(props(query, id)));
    expect(screen.queryByRole("link", { name: "Chiudi il player" })).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Condividi" })).toBeInTheDocument();
    const { title } = await generateMetadata(props(query, id));
    expect(title).not.toMatch(/S\d/);
  });
});

it("when the player closes with the focus inside, the keyboard goes on from the page", () => {
  const page = (isPlaying: boolean) => (
    <TitlePage title="Matrix" isPlaying={isPlaying}>
      {isPlaying ? <button>Close</button> : null}
    </TitlePage>
  );
  const { rerender } = renderApp(page(true));
  expect(document.body).toHaveFocus();
  screen.getByRole("button", { name: "Close" }).focus();
  rerender(page(false));
  expect(screen.getByRole("article", { name: "Matrix" })).toHaveFocus();
});
