import { screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import type { SeasonDetail, SeasonSummary } from "@/lib/api/types";
import { mockEpisodes } from "@/mocks/data";
import { mockApi } from "@/test/api";
import { renderApp } from "@/test/render";
import { EpisodeList } from "./episode-list";
import { nextEpisode, orderSeasons } from "./seasons";
import { WatchCta } from "./watch-cta";

const summary = (seasonNumber: number, episodeCount = 3): SeasonSummary => ({
  seasonNumber, name: `Stagione ${seasonNumber}`, episodeCount,
});
const season = (seasonNumber: number): SeasonDetail => ({
  seasonNumber, name: "", episodes: mockEpisodes("it", seasonNumber),
});
const lastOf = (detail: SeasonDetail) => detail.episodes.at(-1)?.episodeNumber ?? 0;

describe("stagioni", () => {
  it("gli speciali stanno in fondo", () => {
    expect(orderSeasons([summary(0), summary(2), summary(1)]).map((item) => item.seasonNumber)).toEqual([1, 2, 0]);
  });

  it("dopo l'ultimo episodio viene la prima stagione non vuota che segue", () => {
    const seasons = [summary(0), summary(1), summary(2, 0), summary(3)];
    expect(nextEpisode(seasons, season(1), 1)).toEqual({ seasonNumber: 1, episodeNumber: 2 });
    expect(nextEpisode(seasons, season(1), lastOf(season(1)))).toEqual({ seasonNumber: 3, episodeNumber: 1 });
    expect(nextEpisode(seasons, season(0), lastOf(season(0)))).toBeNull();
  });
});

describe("azione principale", () => {
  const tv = { mediaType: "tv", tmdbId: 1396 } as const;
  const first = { seasonNumber: 1, episodeNumber: 1 };

  it("un ospite parte dal primo episodio", async () => {
    mockApi();
    renderApp(<WatchCta media={tv} kind="mp4" firstEpisode={first} />);
    expect(screen.getByRole("link", { name: "Guarda S1 E1" })).toHaveAttribute("href", "/it/tv/1396?season=1&episode=1");
  });

  it("chi ha iniziato riprende il suo episodio", async () => {
    mockApi({ signedIn: true });
    renderApp(<WatchCta media={tv} kind="mp4" firstEpisode={first} />);
    expect(await screen.findByRole("link", { name: "Riprendi S1 E2 da 0:09" })).toHaveAttribute(
      "href",
      "/it/tv/1396?season=1&episode=2",
    );
  });

  it("il trailer si chiama trailer e ciò che manca è disattivato", () => {
    mockApi();
    renderApp(
      <>
        <WatchCta media={tv} kind="youtube_trailer" firstEpisode={first} />
        <WatchCta media={tv} kind="none" firstEpisode={first} />
      </>,
    );
    expect(screen.getByRole("link", { name: "Guarda il trailer" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Non disponibile" })).toBeDisabled();
  });
});

it("l'elenco segna l'episodio in riproduzione", () => {
  renderApp(<EpisodeList tmdbId={1396} episodes={mockEpisodes("it", 1)} playing={2} />);
  const current = screen.getAllByRole("link").filter((link) => link.hasAttribute("aria-current"));
  expect(current).toHaveLength(1);
  expect(current[0]).toHaveAttribute("href", "/it/tv/1396?season=1&episode=2");
});
