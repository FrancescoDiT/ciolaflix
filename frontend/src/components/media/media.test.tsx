import { fireEvent, screen, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { http } from "msw/http";
import type { ComponentProps, ReactNode } from "react";
import type { MediaSummary } from "@/lib/api/types";
import { problem } from "@/mocks/handlers";
import { mockApi } from "@/test/api";
import { goTo, navigation } from "@/test/navigation";
import { renderApp } from "@/test/render";
import { MediaCard } from "./media-card";
import { MediaRow } from "./media-row";
import { Pagination } from "./pagination";
import { RatingBadge } from "./rating-badge";
import { CardSkeleton } from "./skeletons";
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

  it("on touch screens it has one button, the heart or that of the list it is in", () => {
    mockApi();
    const { rerender } = renderApp(<MediaCard media={matrix} />);
    const onTouch = () => screen.getAllByRole("button").filter((button) => !button.classList.contains("touch:hidden"));
    expect(onTouch()).toEqual([screen.getByRole("button", { name: add })]);
    rerender(<MediaCard media={matrix} touchList="watchlist" />);
    expect(onTouch()).toEqual([screen.getByRole("button", { name: "Aggiungi Matrix alla lista da vedere" })]);
  });

  it("the first line of the title leaves room for the button of touch screens, which adds nothing to its name", () => {
    mockApi();
    renderApp(<MediaCard media={matrix} />);
    const title = screen.getByRole("heading", { name: "Matrix" });
    expect(title.querySelector(".float-right")).toHaveAttribute("aria-hidden", "true");
    expect(title).toHaveTextContent(/^Matrix$/);
  });

  it("the room for the text is the same in a card and in its skeleton, for all the lines of the title", () => {
    mockApi();
    const { container } = renderApp(
      <>
        <MediaCard media={matrix} />
        <CardSkeleton />
      </>,
    );
    const [card, skeleton] = container.querySelectorAll("[class*='min-h-[calc(var(--title-room,var(--title-lines))']");
    expect(card).toContainElement(screen.getByRole("heading", { name: "Matrix" }));
    expect(skeleton).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Matrix" })).toHaveClass("line-clamp-(--title-lines)");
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

  it("the heart beats for a press, not for the keyboard", async () => {
    const { user } = renderApp(<MediaCard media={matrix} />);
    await statusLoaded();
    const heart = () => screen.getByRole("button", { name: /preferiti/ }).querySelector("svg");
    await user.click(screen.getByRole("button", { name: add }));
    await screen.findByRole("button", { name: remove });
    // It keeps its old look until it is at its smallest.
    expect(heart()?.style.fill).toBe("none");
    await vi.waitFor(() => expect(Number(heart()?.style.scale)).toBeGreaterThan(0));
    await vi.waitFor(() => expect(heart()).toHaveAttribute("style", ""));
    await user.keyboard("{Enter}");
    await screen.findByRole("button", { name: add });
    expect(heart()).toHaveAttribute("style", "");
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

  it("a backdrop that does not load has the icon of the others, one that does not exist is a plain background", () => {
    const { container, rerender } = renderApp(<TmdbImage path="/broken.jpg" kind="backdrop" sizes="1px" />);
    fireEvent.error(container.querySelector("img")!);
    expect(screen.getByTestId("image-placeholder").querySelector("svg")).toBeInTheDocument();
    rerender(<TmdbImage path={null} kind="backdrop" sizes="1px" />);
    expect(screen.getByTestId("image-placeholder")).toBeEmptyDOMElement();
  });
});

describe("MediaRow", () => {
  const CARDS = 10;
  const CARD_WIDTH = 100;
  const STEP = 110;
  const ROW_WIDTH = 330;

  /** jsdom has no layout: ten cards, three of them entirely visible. */
  function renderRow() {
    const view = renderApp(
      <MediaRow title="Popular movies" seeAllHref="/movies">
        {Array.from({ length: CARDS }, (_, index) => (
          <MediaCard key={index} media={{ ...matrix, tmdbId: index + 1, title: `Movie ${index + 1}` }} />
        ))}
      </MediaRow>,
    );
    const row = screen.getByRole("region", { name: "Popular movies" });
    const track = within(row).getByRole("list");
    Object.defineProperties(track, { clientWidth: { value: ROW_WIDTH }, scrollWidth: { value: CARDS * STEP } });
    [...track.children].forEach((card, index) => {
      card.getBoundingClientRect = () => new DOMRect(index * STEP - track.scrollLeft, 0, CARD_WIDTH, 200);
    });
    const scrollTo = vi.fn<(options: ScrollToOptions) => void>();
    Object.assign(track, { scrollTo });
    const placeAt = (left: number) => {
      track.scrollLeft = left;
      fireEvent.scroll(track);
      fireEvent(track, new Event("scrollend"));
    };
    return {
      ...view,
      row,
      track,
      placeAt,
      target: () => scrollTo.mock.lastCall?.[0].left,
      scrollTo,
      previous: within(row).getByRole("button", { name: "Scorri indietro: Popular movies" }),
      next: within(row).getByRole("button", { name: "Scorri avanti: Popular movies" }),
    };
  }

  it("the link and the arrows say which row they are about", () => {
    const { row } = renderRow();
    expect(within(row).getByRole("link", { name: "Vedi tutti: Popular movies" })).toHaveAttribute("href", "/it/movies");
  });

  it("the arrows move by as many cards as are entirely visible, and line them up again", async () => {
    const { user, next, previous, placeAt, target } = renderRow();
    await user.click(next);
    expect(target()).toBe(3 * STEP);
    placeAt(3 * STEP + 40);
    await user.click(next);
    expect(target()).toBe(6 * STEP);
    placeAt(3 * STEP + 40);
    await user.click(previous);
    expect(target()).toBe(STEP);
  });

  it("two quick clicks add up while the row is still moving", async () => {
    const { user, next, target } = renderRow();
    await user.click(next);
    await user.click(next);
    expect(target()).toBe(6 * STEP);
  });

  it("a click after moving the row by hand starts from where the row is", async () => {
    const { user, track, next, target } = renderRow();
    await user.click(next);
    // Without scrollend, as in Safari before version 26.2.
    fireEvent.wheel(track);
    track.scrollLeft = 0;
    await user.click(next);
    expect(target()).toBe(3 * STEP);
  });

  it("at the ends an arrow is disabled but keeps the keyboard focus", async () => {
    const { user, next, previous, placeAt, scrollTo } = renderRow();
    expect(previous).toHaveAttribute("aria-disabled", "true");
    next.focus();
    placeAt(CARDS * STEP - ROW_WIDTH);
    expect(next).toHaveAttribute("aria-disabled", "true");
    expect(previous).toHaveAttribute("aria-disabled", "false");
    expect(next).toHaveFocus();
    await user.keyboard("{Enter}");
    expect(scrollTo).not.toHaveBeenCalled();
  });

  it("opens on the card asked for, and moves again only when another one is asked for", () => {
    vi.spyOn(HTMLElement.prototype, "offsetLeft", "get").mockImplementation(function (this: HTMLElement) {
      return 20 + [...(this.parentElement?.children ?? [])].indexOf(this) * STEP;
    });
    const rowFrom = (startIndex: number) => (
      <MediaRow title="Episodes" startIndex={startIndex}>
        {Array.from({ length: CARDS }, (_, index) => (
          <p key={index}>{index}</p>
        ))}
      </MediaRow>
    );
    const { rerender } = renderApp(rowFrom(4));
    const track = screen.getByRole("list");
    expect(track.scrollLeft).toBe(4 * STEP);
    track.scrollLeft = 50;
    rerender(rowFrom(4));
    expect(track.scrollLeft).toBe(50);
    rerender(rowFrom(2));
    expect(track.scrollLeft).toBe(2 * STEP);
  });

  it("other content starts from its first card, in the same row", () => {
    const rowOf = (contentKey: number) => (
      <MediaRow title="Episodes" contentKey={contentKey}>
        <p>1</p>
        <p>2</p>
      </MediaRow>
    );
    const { rerender } = renderApp(rowOf(1));
    const track = screen.getByRole("list");
    track.scrollLeft = 50;
    rerender(rowOf(1));
    expect(track.scrollLeft).toBe(50);
    rerender(rowOf(2));
    expect(track.scrollLeft).toBe(0);
    expect(screen.getByRole("list")).toBe(track);
  });

  it("the keyboard brings the whole card into view, the mouse does not move the row", async () => {
    const { user, row } = renderRow();
    const scrollIntoView = vi.spyOn(Element.prototype, "scrollIntoView");
    fireEvent.pointerDown(within(row).getByRole("link", { name: "Movie 2" }));
    expect(scrollIntoView).not.toHaveBeenCalled();
    within(row).getByRole("button", { name: "Scorri avanti: Popular movies" }).focus();
    await user.tab();
    expect(within(row).getByRole("link", { name: "Movie 1" })).toHaveFocus();
    expect(scrollIntoView).toHaveBeenCalledWith({ block: "nearest", inline: "nearest" });
    expect(scrollIntoView.mock.instances[0]).toBe(within(row).getAllByRole("listitem")[0]);
  });
});

describe("the place of a row", () => {
  let step: number;
  /** As in the browser: going back finds the same entry of the history, a link makes a new one. */
  const visit = (key: string, url = "/it/movies") => vi.stubGlobal("navigation", { currentEntry: { key, url } });
  const cardsFrom = (first: number, count = 10) => Array.from({ length: count }, (_, index) => <p key={first + index}>{first + index}</p>);

  /** Opens the page with this row alone, after closing the one before. */
  let close = () => {};
  function open(cards = cardsFrom(1), props: Partial<ComponentProps<typeof MediaRow>> = {}) {
    close();
    const row = (children: ReactNode, more: typeof props = {}) => (
      <MediaRow title="Horror" {...props} {...more}>
        {children}
      </MediaRow>
    );
    const { rerender, unmount } = renderApp(row(cards));
    close = unmount;
    const track = screen.getByRole("list");
    return {
      track,
      moveTo: (left: number) => {
        track.scrollLeft = left;
        fireEvent.scroll(track);
      },
      change: (children: ReactNode, more?: typeof props) => rerender(row(children, more)),
    };
  }

  beforeEach(() => {
    step = 100;
    close = () => {};
    vi.spyOn(HTMLElement.prototype, "offsetLeft", "get").mockImplementation(function (this: HTMLElement) {
      return 20 + [...(this.parentElement?.children ?? [])].indexOf(this) * step;
    });
  });

  it("going back finds it where the user left it, a link opens it on the first card", () => {
    visit("first");
    open().moveTo(430);
    visit("second");
    expect(open().track.scrollLeft).toBe(0);
    visit("first");
    expect(open().track.scrollLeft).toBe(430);
  });

  it("a menu of the page that makes a new entry does not lose the place of the other rows", () => {
    visit("before");
    const { track, moveTo } = open();
    moveTo(300);
    visit("after");
    fireEvent.click(track.firstElementChild!);
    visit("elsewhere");
    expect(open().track.scrollLeft).toBe(0);
    visit("after");
    expect(open().track.scrollLeft).toBe(300);
  });

  it("the same card is at the start if the cards have another width in the meantime", () => {
    visit("turned");
    open().moveTo(400);
    step = 150;
    expect(open().track.scrollLeft).toBe(600);
  });

  it("with other cards, or in another language, it starts from the first one", () => {
    visit("changed");
    open().moveTo(400);
    expect(open(cardsFrom(5)).track.scrollLeft).toBe(0);
    visit("changed", "/en/movies");
    expect(open().track.scrollLeft).toBe(0);
  });

  it("cards that arrive later find their place too", () => {
    visit("late");
    open().moveTo(400);
    const { track, change } = open(cardsFrom(100, 8));
    expect(track.scrollLeft).toBe(0);
    change(cardsFrom(1));
    expect(track.scrollLeft).toBe(400);
  });

  it("counts more than the card to start from, until that is another one", () => {
    visit("episodes");
    open(cardsFrom(1), { startIndex: 3 }).moveTo(700);
    // The saved position of the show arrives after the episodes.
    const { track, change } = open(cardsFrom(1));
    expect(track.scrollLeft).toBe(0);
    change(cardsFrom(1), { startIndex: 3 });
    expect(track.scrollLeft).toBe(700);
    change(cardsFrom(1), { startIndex: 4 });
    expect(track.scrollLeft).toBe(400);
  });

  it("each season has its own", () => {
    visit("season 1");
    const { track, moveTo, change } = open(cardsFrom(1), { contentKey: 1 });
    moveTo(500);
    visit("season 2");
    change(cardsFrom(1), { contentKey: 2 });
    expect(track.scrollLeft).toBe(0);
    visit("season 1");
    change(cardsFrom(1), { contentKey: 1 });
    expect(track.scrollLeft).toBe(500);
  });
});

it("on the first page you can only go forward", () => {
  renderApp(<Pagination page={1} totalPages={3} hrefFor={(page) => `/movies?page=${page}`} />);
  expect(screen.getByRole("button", { name: "Pagina precedente" })).toBeDisabled();
  expect(screen.getByRole("link", { name: "Pagina successiva" })).toHaveAttribute("href", "/it/movies?page=2");
});

it("the rating reads in the page's language and disappears if there is none", () => {
  const { container, rerender } = renderApp(<RatingBadge value={8.46} />);
  expect(container).toHaveTextContent("8,5");
  rerender(<RatingBadge value={9.97} />);
  expect(container).toHaveTextContent(/10Voto 10 su 10$/);
  rerender(<RatingBadge value={0} />);
  expect(container).not.toHaveTextContent("0");
});
