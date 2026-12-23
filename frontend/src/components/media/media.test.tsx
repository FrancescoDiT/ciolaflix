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
  it("con il tasto Tab si passa dal titolo, che è un link vero, alle azioni", async () => {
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

  it("un ospite va al login e poi torna alla pagina", async () => {
    const server = mockApi();
    goTo("/it/search?q=matrix");
    const { user } = renderApp(<MediaCard media={matrix} />);
    // Il clic arriva prima che la sessione sia nota.
    expect(server.sentTo("POST", "/auth/refresh")).toHaveLength(0);
    await user.click(screen.getByRole("button", { name: add }));
    await vi.waitFor(() => expect(navigation.router.push).toHaveBeenCalled());
    expect(navigation.router.push.mock.calls[0]?.[0]).toBe("/it/login?next=%2Fsearch%3Fq%3Dmatrix");
  });
});

describe("preferiti", () => {
  let server: ReturnType<typeof mockApi>;
  beforeEach(() => {
    server = mockApi({ signedIn: true });
  });
  const statusLoaded = () => vi.waitFor(() => expect(server.sentTo("GET", "/me/library/status")).toHaveLength(1));

  it("il cuore si accende subito e il titolo viene salvato", async () => {
    const { user } = renderApp(<MediaCard media={matrix} />);
    await statusLoaded();
    await user.click(screen.getByRole("button", { name: add }));
    expect(await screen.findByRole("button", { name: remove })).toBeInTheDocument();
    await vi.waitFor(() =>
      expect(server.state.accounts[0]?.favorites).toContainEqual({ mediaType: "movie", tmdbId: 603 }),
    );
  });

  it("se il salvataggio fallisce il cuore torna com'era e compare un avviso", async () => {
    server.override(http.put("*/api/v1/me/favorites/:mediaType/:tmdbId", () => problem("INTERNAL")));
    const { user } = renderApp(<MediaCard media={matrix} />);
    await statusLoaded();
    await user.click(screen.getByRole("button", { name: add }));
    expect(await screen.findByText("Si è verificato un errore. Riprova fra poco.")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: add })).toBeInTheDocument();
  });

  it("venti schede fanno una sola richiesta per i cuori", async () => {
    renderApp(Array.from({ length: 20 }, (_, index) => <MediaCard key={index} media={{ ...matrix, tmdbId: index + 1 }} />));
    await statusLoaded();
    expect(server.sentTo("GET", "/me")).toHaveLength(1);
    expect(server.sentTo("GET", "/me/library/status")).toHaveLength(1);
  });
});

describe("TmdbImage", () => {
  it("senza percorso mostra il segnaposto, con un nome solo se serve", () => {
    renderApp(
      <>
        <TmdbImage path={null} kind="poster" sizes="1px" />
        <TmdbImage path={null} kind="profile" sizes="1px" alt="Ada Esempio" />
      </>,
    );
    expect(screen.getAllByTestId("image-placeholder")).toHaveLength(2);
    expect(screen.getAllByRole("img")).toHaveLength(1);
    expect(screen.getByRole("img", { name: "Ada Esempio" })).toBeInTheDocument();
  });

  it("se il file non si carica mostra il segnaposto", () => {
    renderApp(<TmdbImage path="/rotta.jpg" kind="poster" sizes="1px" alt="Matrix" />);
    fireEvent.error(screen.getByRole("img", { name: "Matrix" }));
    expect(screen.getByTestId("image-placeholder")).toBeInTheDocument();
  });
});

it("i pulsanti di una riga dicono quale riga scorrono", async () => {
  const scrollBy = vi.fn();
  Element.prototype.scrollBy = scrollBy;
  const { user } = renderApp(
    <MediaRow title="Film popolari" seeAllHref="/movies">
      <p>Uno</p>
    </MediaRow>,
  );
  const row = screen.getByRole("region", { name: "Film popolari" });
  expect(within(row).getByRole("link", { name: "Vedi tutti: Film popolari" })).toHaveAttribute("href", "/it/movies");
  await user.click(within(row).getByRole("button", { name: "Scorri avanti: Film popolari" }));
  expect(scrollBy).toHaveBeenCalledTimes(1);
});

it("nella prima pagina si può solo andare avanti", () => {
  renderApp(<Pagination page={1} totalPages={3} hrefFor={(page) => `/movies?page=${page}`} />);
  expect(screen.getByRole("button", { name: "Pagina precedente" })).toBeDisabled();
  expect(screen.getByRole("link", { name: "Pagina successiva" })).toHaveAttribute("href", "/it/movies?page=2");
});

it("il voto si legge nella lingua della pagina e sparisce se non c'è", () => {
  const { container, rerender } = renderApp(<RatingBadge value={8.46} />);
  expect(container).toHaveTextContent("8,5");
  rerender(<RatingBadge value={0} />);
  expect(container).not.toHaveTextContent("0");
});
