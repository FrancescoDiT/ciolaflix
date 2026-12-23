import { fireEvent, screen, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { http } from "msw/http";
import type { MediaSummary } from "@/lib/api/types";
import { problem } from "@/mocks/handlers";
import { mockApi } from "@/test/api";
import { goTo, navigation } from "@/test/navigation";
import { renderApp } from "@/test/render";
import { MediaCard } from "./media-card";
import { MediaRow } from "./media-row";
import { Pagination } from "./pagination";
import { RatingBadge } from "./rating-badge";
import { TmdbImage } from "./tmdb-image";

const matrix: MediaSummary = {
  mediaType: "movie", tmdbId: 603, title: "Matrix", overview: "", posterPath: "/m.jpg", backdropPath: null,
  voteAverage: 8.2, year: 1999, genreIds: [],
};
const add = "Aggiungi Matrix ai preferiti";
const remove = "Togli Matrix dai preferiti";

describe("MediaCard", () => {
  it("the Tab key moves from the title, which is a real link, to the actions", async () => {
    mockApi();
    const { user } = renderApp(<MediaCard media={matrix} />);
    await user.tab();
    expect(screen.getByRole("link", { name: "Matrix" })).toHaveFocus();
    expect(screen.getByRole("link", { name: "Matrix" })).toHaveAttribute("href", "/it/movies/603");
    await user.tab();
    expect(screen.getByRole("button", { name: add })).toHaveFocus();
    await user.tab();
    expect(screen.getByRole("button", { name: "Aggiungi Matrix alla lista da vedere" })).toHaveFocus();
  });

  it("a guest goes to the login page and then returns to the page", async () => {
    const server = mockApi();
    goTo("/it/search?q=matrix");
    const { user } = renderApp(<MediaCard media={matrix} />);
    // The click comes before the session is known.
    expect(server.sentTo("POST", "/auth/refresh")).toHaveLength(0);
    await user.click(screen.getByRole("button", { name: add }));
    await vi.waitFor(() => expect(navigation.router.push).toHaveBeenCalled());
    expect(navigation.router.push.mock.calls[0]?.[0]).toBe("/it/login?next=%2Fsearch%3Fq%3Dmatrix");
  });
});

describe("favourites", () => {
  let server: ReturnType<typeof mockApi>;
  beforeEach(() => {
    server = mockApi({ signedIn: true });
  });
  const statusLoaded = () => vi.waitFor(() => expect(server.sentTo("GET", "/me/library/status")).toHaveLength(1));

  it("the heart lights up at once and the title is saved", async () => {
    const { user } = renderApp(<MediaCard media={matrix} />);
    await statusLoaded();
    await user.click(screen.getByRole("button", { name: add }));
    expect(await screen.findByRole("button", { name: remove })).toBeInTheDocument();
    await vi.waitFor(() =>
      expect(server.state.accounts[0]?.favorites).toContainEqual({ mediaType: "movie", tmdbId: 603 }),
    );
  });

  it("if saving fails the heart goes back and a notice appears", async () => {
    server.override(http.put("*/api/v1/me/favorites/:mediaType/:tmdbId", () => problem("INTERNAL")));
    const { user } = renderApp(<MediaCard media={matrix} />);
    await statusLoaded();
    await user.click(screen.getByRole("button", { name: add }));
    expect(await screen.findByText("Si è verificato un errore. Riprova fra poco.")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: add })).toBeInTheDocument();
  });

  it("twenty cards make a single request for the hearts", async () => {
    renderApp(Array.from({ length: 20 }, (_, index) => <MediaCard key={index} media={{ ...matrix, tmdbId: index + 1 }} />));
    await statusLoaded();
    expect(server.sentTo("GET", "/me")).toHaveLength(1);
    expect(server.sentTo("GET", "/me/library/status")).toHaveLength(1);
  });
});

describe("TmdbImage", () => {
  it("without a path it shows the placeholder, with a name only if needed", () => {
    renderApp(
      <>
        <TmdbImage path={null} kind="poster" sizes="1px" />
        <TmdbImage path={null} kind="profile" sizes="1px" alt="Ada Example" />
      </>,
    );
    expect(screen.getAllByTestId("image-placeholder")).toHaveLength(2);
    expect(screen.getAllByRole("img")).toHaveLength(1);
    expect(screen.getByRole("img", { name: "Ada Example" })).toBeInTheDocument();
  });

  it("if the file does not load it shows the placeholder", () => {
    renderApp(<TmdbImage path="/broken.jpg" kind="poster" sizes="1px" alt="Matrix" />);
    fireEvent.error(screen.getByRole("img", { name: "Matrix" }));
    expect(screen.getByTestId("image-placeholder")).toBeInTheDocument();
  });
});

it("a row's buttons say which row they scroll", async () => {
  const scrollBy = vi.fn();
  Element.prototype.scrollBy = scrollBy;
  const { user } = renderApp(
    <MediaRow title="Popular movies" seeAllHref="/movies">
      <p>One</p>
    </MediaRow>,
  );
  const row = screen.getByRole("region", { name: "Popular movies" });
  expect(within(row).getByRole("link", { name: "Vedi tutti: Popular movies" })).toHaveAttribute("href", "/it/movies");
  await user.click(within(row).getByRole("button", { name: "Scorri avanti: Popular movies" }));
  expect(scrollBy).toHaveBeenCalledTimes(1);
});

it("on the first page you can only go forward", () => {
  renderApp(<Pagination page={1} totalPages={3} hrefFor={(page) => `/movies?page=${page}`} />);
  expect(screen.getByRole("button", { name: "Pagina precedente" })).toBeDisabled();
  expect(screen.getByRole("link", { name: "Pagina successiva" })).toHaveAttribute("href", "/it/movies?page=2");
});

it("the rating reads in the page's language and disappears if there is none", () => {
  const { container, rerender } = renderApp(<RatingBadge value={8.46} />);
  expect(container).toHaveTextContent("8,5");
  rerender(<RatingBadge value={0} />);
  expect(container).not.toHaveTextContent("0");
});
