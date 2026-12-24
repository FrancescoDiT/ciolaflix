import { screen, within } from "@testing-library/react";
import { http, HttpResponse } from "msw/http";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import HomePage from "@/app/[locale]/page";
import { getTrending, searchCatalog } from "@/lib/api/server";
import { problem } from "@/mocks/handlers";
import { mockApi } from "@/test/api";
import { onServer } from "@/test/on-server";
import { renderApp } from "@/test/render";
import { CatalogPage, type CatalogSearchParams } from "./catalog-page";
import { featuredOf, getOtherTrending, loadFeatured } from "./featured";
import { FeaturedHero } from "./featured-hero";
import { GenreFilter } from "./genre-filter";
import { GenreIndex } from "./genre-index";
import { loadGenres } from "./load-genres";
import { MediaGridSection } from "./media-grid-section";
import { MediaRowSection } from "./media-row-section";

const cookies = new Map<string, { value: string }>();
vi.mock("next/headers", () => ({ cookies: async () => cookies }));
vi.mock("next-intl/server", async () => (await import("@/test/server-intl")).serverIntl);

let server: ReturnType<typeof mockApi>;
beforeEach(() => {
  server = mockApi({ signedIn: true });
  // No genre gets close to the screen.
  vi.stubGlobal("IntersectionObserver", class { observe() {} disconnect() {} });
});
afterEach(() => vi.unstubAllEnvs());
const catalogRequests = () => new Set(server.sent.map(({ path }) => path).filter((path) => path.startsWith("/catalog")));

it("the home page asks for the three trending lists, the genres and the featured titles, each once", async () => {
  await onServer(await HomePage());
  expect([...catalogRequests()].map((path) => path.split("?")[0]).sort()).toEqual([
    "/catalog/genres",
    "/catalog/genres",
    "/catalog/movies/157336",
    "/catalog/movies/27205",
    "/catalog/movies/603",
    "/catalog/trending",
    "/catalog/trending",
    "/catalog/trending",
    "/catalog/tv/1399",
    "/catalog/tv/66732",
  ]);
});

const titlesOf = ({ items }: { items: { title: string }[] }) => items.map(({ title }) => title);

it("a featured show has as many seasons as its page, not as many as TMDB counts", async () => {
  const show = featuredOf(await getTrending("it")).find(({ mediaType }) => mediaType === "tv")!;
  const sample = await (await fetch(`http://localhost/api/v1/catalog/tv/${show.tmdbId}?locale=it`)).json();
  server.override(http.get("*/catalog/tv/*", () => HttpResponse.json({ ...sample, numberOfSeasons: 25 })));
  const seasons = sample.seasons.filter(({ seasonNumber }: { seasonNumber: number }) => seasonNumber > 0).length;
  expect((await loadFeatured("it", show)).length).toBe(`${seasons} Stagioni`);
});

it("the rows do not repeat the featured titles, unless too few others remain", async () => {
  const trending = await getTrending("it");
  const featured = titlesOf({ items: featuredOf(trending) });
  expect(featured).toHaveLength(5);
  for (const mediaType of ["movie", "tv"] as const) {
    const all = titlesOf(await getTrending("it", mediaType));
    expect(all.some((title) => featured.includes(title))).toBe(true);
    expect(titlesOf(await getOtherTrending("it", mediaType))).toEqual(all.filter((title) => !featured.includes(title)));
  }
  expect(titlesOf(await getOtherTrending("it"))).toEqual(titlesOf(trending).filter((title) => !featured.includes(title)));

  const few = trending.items.slice(0, 12);
  server.override(http.get("*/api/v1/catalog/trending", () => HttpResponse.json({ ...trending, items: few })));
  expect((await getOtherTrending("it")).items).toHaveLength(12);
});

it("the featured titles say how long they are, and can be watched with an external player", async () => {
  vi.stubEnv("NEXT_PUBLIC_STREAMING_DOMAIN", "player.example.org");
  renderApp(await FeaturedHero());
  const scene = (title: string) => within(screen.getByRole("group", { name: title }));
  expect(scene("Interstellar").getByText("2h 49m")).toBeInTheDocument();
  expect(scene("Interstellar").getByText("Guarda")).toBeInTheDocument();
  expect(scene("Il Trono di Spade").getByText("2 Stagioni")).toBeInTheDocument();
  expect(scene("Il Trono di Spade").getByText("Guarda S1:E1")).toBeInTheDocument();
});

it("without an external player no featured title can be watched", async () => {
  vi.stubEnv("NEXT_PUBLIC_STREAMING_DOMAIN", "");
  renderApp(await FeaturedHero());
  expect(screen.getAllByText("Scopri di più")).toHaveLength(5);
  expect(screen.queryByText(/^Guarda/)).not.toBeInTheDocument();
});

it("the featured titles are there also when nothing more is known about them", async () => {
  server.override(
    http.get("*/api/v1/catalog/:section/:tmdbId", ({ params }) => (params.section === "collections" ? undefined : problem("UPSTREAM_UNAVAILABLE"))),
  );
  renderApp(await FeaturedHero());
  expect(screen.getAllByRole("heading", { level: 2 })).toHaveLength(5);
  expect(screen.getAllByText("Scopri di più")).toHaveLength(5);
  expect(screen.queryByText(/^Guarda/)).not.toBeInTheDocument();
});

it("the genres have the names of the first version, in its order, and a new one keeps its own", async () => {
  const names = async (mediaType: "movie" | "tv") => (await loadGenres("it", mediaType))?.map(({ name }) => name);
  expect(await names("movie")).toEqual([
    "Azione", "Avventura", "Animazione", "Commedia", "Crime", "Documentario", "Drammatico", "Famiglia", "Fantasy", "Storia",
    "Horror", "Musica", "Mistero", "Romance", "Fantascienza", "Film TV", "Thriller", "Guerra", "Western",
  ]);
  expect(await names("tv")).toEqual([
    "Azione & Avventura", "Animazione", "Commedia", "Crime", "Documentario", "Drammatico", "Famiglia", "Kids", "Mistero", "News",
    "Reality", "Sci-Fi & Fantasy", "Soap", "Talk", "Guerra & Politica", "Western",
  ]);
  server.override(http.get("*/api/v1/catalog/genres", () => HttpResponse.json([{ id: 5, name: "Nuovo" }, { id: 18, name: "Dramma" }])));
  expect(await names("movie")).toEqual(["Drammatico", "Nuovo"]);
});

it("the home page lists the main genres and leads to the others", async () => {
  renderApp(await GenreIndex());
  const movies = within(screen.getByRole("region", { name: "Film per genere" }));
  expect(movies.getAllByRole("listitem")).toHaveLength(8);
  expect(movies.getByRole("link", { name: "Tutti i generi dei film" })).toHaveAttribute("href", "/it/movies");
});

it("a failing section does not affect the others", async () => {
  server.override(
    http.get("*/api/v1/catalog/trending", ({ request }) =>
      new URL(request.url).searchParams.get("mediaType") === "tv" ? problem("UPSTREAM_UNAVAILABLE") : undefined,
    ),
  );
  renderApp(
    <>
      {await MediaRowSection({ title: "Movies", load: () => getTrending("it", "movie") })}
      {await MediaRowSection({ title: "TV shows", load: () => getTrending("it", "tv") })}
    </>,
  );
  expect(screen.getByRole("region", { name: "Movies" })).toBeInTheDocument();
  expect(screen.getByRole("alert")).toHaveTextContent("Questa sezione non si è caricata");
  expect(screen.getByRole("button", { name: "Riprova" })).toBeInTheDocument();
});

it("a code defect is not hidden as a section error", async () => {
  await expect(MediaRowSection({ title: "Movies", load: () => Promise.reject(new TypeError("defect")) })).rejects.toThrow("defect");
});

it("a search with no results says so", async () => {
  renderApp(
    await MediaGridSection({
      load: () => searchCatalog("it", "zzz"),
      hrefFor: (page) => `/search?q=zzz&page=${page}`,
      empty: <p>Nessun risultato</p>,
    }),
  );
  expect(screen.getByText("Nessun risultato")).toBeInTheDocument();
});

it("past the last page it offers a way back to the first", async () => {
  renderApp(
    await MediaGridSection({ load: () => getTrending("it", "movie", 400), hrefFor: (page) => `/movies?page=${page}` }),
  );
  expect(screen.getByText("Nessun titolo in questa pagina")).toBeInTheDocument();
  expect(screen.getByRole("link", { name: "Vai alla prima pagina" })).toHaveAttribute("href", "/it/movies?page=1");
});

it.each(["99999", "abc"])("the unknown genre %s shows a message and the valid genres", async (genre) => {
  renderApp(await CatalogPage({ mediaType: "movie", searchParams: { genre } }));
  expect(screen.getByText("Genere non trovato")).toBeInTheDocument();
  expect(screen.getByRole("link", { name: "Azione" })).toBeInTheDocument();
  expect([...catalogRequests()].filter((path) => path.startsWith("/catalog/discover"))).toEqual([]);
});

it("a genre without titles does not blame the page number", async () => {
  server.override(http.get("*/api/v1/catalog/discover", () => HttpResponse.json({ items: [], page: 1, totalPages: 0, totalItems: 0 })));
  renderApp(await onServer(await CatalogPage({ mediaType: "movie", searchParams: { genre: "28" } })));
  expect(screen.getByRole("heading", { level: 1, name: "Azione" })).toBeInTheDocument();
  expect(screen.getByText("Nessun titolo da mostrare")).toBeInTheDocument();
});

it("in the list of genres only the page shown is the current one", async () => {
  const current = async (searchParams: CatalogSearchParams) => {
    const { container, unmount } = renderApp(await onServer(await CatalogPage({ mediaType: "movie", searchParams })));
    const names = [...container.querySelectorAll("[aria-current]")].map((link) => link.textContent);
    unmount();
    return names;
  };
  expect(await current({})).toEqual(["Tutti"]);
  expect(await current({ genre: "28" })).toEqual(["Azione"]);
  expect(await current({ collection: "latest" })).toEqual([]);
});

it("the row of genres opens on the selected one, and slides when another one is", () => {
  const WIDTH = 100;
  const ROW_WIDTH = 300;
  vi.spyOn(HTMLElement.prototype, "offsetWidth", "get").mockReturnValue(WIDTH);
  vi.spyOn(HTMLElement.prototype, "clientWidth", "get").mockReturnValue(ROW_WIDTH);
  vi.spyOn(HTMLElement.prototype, "offsetLeft", "get").mockImplementation(function (this: HTMLElement) {
    return [...(this.parentElement?.children ?? [])].indexOf(this) * WIDTH;
  });
  const genres = Array.from({ length: 10 }, (_, index) => ({ id: index + 1, name: `Genre ${index + 1}` }));
  const filter = (selected?: number) => <GenreFilter genres={genres} basePath="/movies" selected={selected} />;
  const { rerender } = renderApp(filter(6));
  const track = screen.getByRole("list");
  expect(track.scrollLeft).toBe(6 * WIDTH - WIDTH);
  const scrollTo = vi.fn<(options: ScrollToOptions) => void>();
  Object.assign(track, { scrollTo });
  rerender(filter(6));
  expect(scrollTo).not.toHaveBeenCalled();
  rerender(filter(2));
  expect(scrollTo).toHaveBeenCalledWith({ left: 2 * WIDTH - WIDTH, behavior: "smooth" });
});

it("the keyboard brings the whole genre into view", async () => {
  const { user } = renderApp(await CatalogPage({ mediaType: "movie", searchParams: { genre: "99999" } }));
  const scrollIntoView = vi.spyOn(Element.prototype, "scrollIntoView");
  screen.getByRole("link", { name: "Tutti" }).focus();
  await user.tab();
  expect(screen.getByRole("link", { name: "Azione" })).toHaveFocus();
  expect(scrollIntoView.mock.instances.at(-1)).toBe(document.activeElement);
});

it.each([
  ["the catalogue does not answer", () => problem("UPSTREAM_UNAVAILABLE")],
  ["no title has an image", () => HttpResponse.json({ items: [], page: 1, totalPages: 0, totalItems: 0 })],
])("the home page keeps its heading when %s", async (_, answer) => {
  server.override(http.get("*/api/v1/catalog/trending", answer));
  renderApp(await FeaturedHero());
  expect(screen.getByRole("heading", { level: 1, name: "In evidenza questa settimana" })).toBeInTheDocument();
});

describe("server calls to the catalogue", () => {
  afterEach(() => cookies.clear());

  it("carry the session of whoever opens the page, and no other cookie", async () => {
    cookies.set("ciolaflix_access", { value: "access-test" }).set("NEXT_LOCALE", { value: "it" });
    await getTrending("it");
    expect(server.sent[0]?.headers.get("Cookie")).toBe("ciolaflix_access=access-test");
  });

  it("are not kept for the next reader, who may not have logged in", async () => {
    const request = vi.spyOn(globalThis, "fetch");
    await getTrending("it");
    await loadGenres("it", "movie");
    expect(request.mock.calls.map(([, options]) => options?.cache)).toEqual(["no-store", "no-store"]);
  });
});
