import { createEvent, fireEvent, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { mockApi } from "@/test/api";
import { renderApp } from "@/test/render";
import type { Featured } from "./featured";
import { FeaturedStage } from "./featured-stage";

const media = (tmdbId: number, title: string, mediaType: "movie" | "tv" = "movie", watch: Featured["watch"] = null): Featured => ({
  media: {
    mediaType,
    tmdbId,
    title,
    overview: "",
    posterPath: null,
    backdropPath: `/${tmdbId}.jpg`,
    year: 2020,
    voteAverage: 7,
    genreIds: [],
  },
  length: null,
  watch,
});
const ITEMS = [media(1, "Uno"), media(2, "Due", "tv"), media(3, "Tre")];
const STAGE_WIDTH = 1000;
/** Milliseconds between two events of a slow drag. */
const SLOW = 400;

const scenes = () => screen.getAllByRole("heading", { level: 2 }).map((title) => title.closest("[role=group]") as HTMLElement);
/** Only the visible scene is reachable: the others are inert. */
const visibleScene = () => scenes().find((scene) => !scene.hasAttribute("inert")) as HTMLElement;
const shown = () => within(visibleScene()).getByRole("heading").textContent?.trim();

type PointerType = "pointerDown" | "pointerMove" | "pointerUp" | "pointerCancel";

function open(items = ITEMS) {
  const view = renderApp(<FeaturedStage items={items} />);
  const stage = visibleScene().parentElement as HTMLElement;
  Object.defineProperty(stage, "clientWidth", { value: STAGE_WIDTH });
  let time = 1000;
  /** `after`: milliseconds since the previous event. */
  const pointer = (type: PointerType, clientX: number, { after = SLOW, target = stage as Element, buttons = 1 } = {}) => {
    time += after;
    const isHeld = type === "pointerDown" || type === "pointerMove";
    const event = createEvent[type](target, { clientX, pointerId: 1, isPrimary: true, button: 0, buttons: isHeld ? buttons : 0 });
    Object.defineProperty(event, "timeStamp", { value: time });
    fireEvent(target, event);
  };
  return { ...view, pointer };
}

/** The wipe has reached its end: no scene has temporary styles any more. */
const wipeEnded = () => waitFor(() => expect(scenes().filter((scene) => scene.hasAttribute("style"))).toEqual([]));

beforeEach(() => {
  mockApi();
});

describe("featured titles", () => {
  it("one title at a time, and none changes by itself", () => {
    vi.useFakeTimers();
    open();
    vi.advanceTimersByTime(60_000);
    expect(shown()).toBe("Uno");
    expect(scenes().filter((scene) => scene.hasAttribute("inert"))).toHaveLength(2);
  });

  it("the buttons and the arrow keys change it", async () => {
    const { user } = open();
    const picker = within(screen.getByRole("group", { name: "Titoli in evidenza" }));
    await user.click(picker.getByRole("button", { name: "Tre" }));
    expect(shown()).toBe("Tre");
    await wipeEnded();
    await user.keyboard("{ArrowLeft}");
    expect(shown()).toBe("Due");
    expect(picker.getByRole("button", { name: "Due" })).toHaveFocus();
    expect(picker.getByRole("button", { name: "Due" })).toHaveAttribute("aria-current", "true");
  });

  it("quick keys and clicks all count, even during a wipe", async () => {
    const { user } = open();
    const picker = within(screen.getByRole("group", { name: "Titoli in evidenza" }));
    picker.getByRole("button", { name: "Uno" }).focus();
    await user.keyboard("{ArrowRight}{ArrowRight}");
    expect(shown()).toBe("Tre");
    expect(picker.getByRole("button", { name: "Tre" })).toHaveFocus();
    await user.keyboard("{ArrowLeft}");
    await user.click(picker.getByRole("button", { name: "Uno" }));
    expect(shown()).toBe("Uno");
    await wipeEnded();
    expect(shown()).toBe("Uno");
  });

  it("while dragging, the next scene is uncovered as far as the finger has moved", async () => {
    const { pointer } = open();
    pointer("pointerDown", 900);
    pointer("pointerMove", 500);
    const next = scenes()[1] as HTMLElement;
    expect(next.style.clipPath).toBe("inset(0px 0px 0px 600px)");
    expect(shown()).toBe("Uno");
    pointer("pointerUp", 500);
    expect(shown()).toBe("Due");
    // The old scene stays below the new one until the end.
    expect(scenes()[0]?.style.visibility).toBe("visible");
    await wipeEnded();
  });

  it("dragging the other way goes to the last title", () => {
    const { pointer } = open();
    pointer("pointerDown", 100);
    pointer("pointerMove", 600);
    pointer("pointerUp", 600);
    expect(shown()).toBe("Tre");
  });

  it("a short and slow drag goes back, a short and quick one changes title", async () => {
    const { pointer } = open();
    pointer("pointerDown", 900);
    pointer("pointerMove", 800);
    pointer("pointerUp", 800);
    await wipeEnded();
    expect(shown()).toBe("Uno");
    // What counts is the speed at the end, not the time spent holding the title.
    pointer("pointerDown", 900);
    pointer("pointerMove", 890);
    pointer("pointerMove", 885);
    pointer("pointerMove", 800, { after: 50 });
    pointer("pointerUp", 800, { after: 10 });
    expect(shown()).toBe("Due");
  });

  it("a long drag that is quickly taken back does not change title", async () => {
    const { pointer } = open();
    pointer("pointerDown", 900);
    pointer("pointerMove", 200);
    pointer("pointerMove", 210);
    pointer("pointerMove", 500, { after: 50 });
    pointer("pointerUp", 500, { after: 10 });
    await wipeEnded();
    expect(shown()).toBe("Uno");
  });

  it("an interrupted drag, such as a vertical scroll, goes back", async () => {
    const { pointer } = open();
    pointer("pointerDown", 900);
    pointer("pointerMove", 400);
    expect(scenes()[1]?.style.clipPath).not.toBe("");
    pointer("pointerCancel", 400);
    await wipeEnded();
    expect(shown()).toBe("Uno");
  });

  it("a mouse released where the page could not see it does not drag any more", () => {
    const { pointer } = open();
    pointer("pointerDown", 900);
    pointer("pointerMove", 300, { buttons: 0 });
    pointer("pointerMove", 200, { buttons: 0 });
    expect(scenes()[1]).not.toHaveAttribute("style");
  });

  it("a drag that starts on a link does not open it, and its focus moves to the new title", () => {
    const { pointer } = open();
    const link = within(visibleScene()).getByRole("link");
    link.focus();
    pointer("pointerDown", 900, { target: link });
    pointer("pointerMove", 500, { target: link });
    pointer("pointerUp", 500, { target: link });
    expect(fireEvent.click(link)).toBe(false);
    expect(screen.getByRole("button", { name: "Due" })).toHaveFocus();
  });

  it("with less movement asked for, the title changes at once", async () => {
    const matchMedia = window.matchMedia;
    vi.spyOn(window, "matchMedia").mockImplementation((query) =>
      Object.assign(matchMedia(query), { matches: query.includes("prefers-reduced-motion") }),
    );
    const { user } = open();
    await user.click(screen.getByRole("button", { name: "Due" }));
    expect(shown()).toBe("Due");
    expect(scenes().some((scene) => scene.hasAttribute("style"))).toBe(false);
  });

  it("loads the images that a drag can reach, and the others once someone uses it", async () => {
    const { user } = open([...ITEMS, media(4, "Quattro"), media(5, "Cinque")]);
    const withImage = () => scenes().filter((scene) => scene.querySelector("img")).map((scene) => scene.getAttribute("aria-label"));
    expect(withImage()).toEqual(["Uno", "Due", "Cinque"]);
    await user.tab();
    expect(withImage()).toEqual(["Uno", "Due", "Tre", "Quattro", "Cinque"]);
  });

  it("a single title has nothing to drag or pick", () => {
    const { pointer } = open(ITEMS.slice(0, 1));
    pointer("pointerDown", 900);
    pointer("pointerMove", 200);
    expect(visibleScene()).not.toHaveAttribute("style");
    expect(screen.queryByRole("group", { name: "Titoli in evidenza" })).not.toBeInTheDocument();
  });
});

describe("what the featured titles offer", () => {
  beforeEach(() => vi.stubEnv("NEXT_PUBLIC_STREAMING_DOMAIN", "player.example.org"));
  afterEach(() => vi.unstubAllEnvs());

  const details = () => within(visibleScene()).getByRole("link", { name: "Scopri di più" });
  const play = () => within(visibleScene()).queryByRole("link", { name: /^(Guarda|Riprendi)/ });
  const seasons = [{ seasonNumber: 1, name: "Stagione 1", episodeCount: 3 }];
  const show = { firstEpisode: { seasonNumber: 1, episodeNumber: 1 }, seasons, season: null };
  /** The demo user has left both halfway, the show at the second episode. */
  const PLAYABLE = [media(27205, "Inception", "movie", {}), media(1396, "Breaking Bad", "tv", { show })];

  it("a title with a video starts from here, one without leads to its page", async () => {
    const { user } = open([...PLAYABLE, media(3, "Tre")]);
    expect(play()).toHaveTextContent("Guarda");
    expect(play()).toHaveAttribute("href", "/it/movies/27205?play=1");
    expect(details()).toHaveAttribute("href", "/it/movies/27205");
    await user.click(screen.getByRole("button", { name: "Breaking Bad" }));
    expect(play()).toHaveTextContent("Guarda S1:E1");
    expect(play()).toHaveAttribute("href", "/it/tv/1396?season=1&episode=1");
    await user.click(screen.getByRole("button", { name: "Tre" }));
    expect(play()).not.toBeInTheDocument();
    expect(details()).toHaveAttribute("href", "/it/movies/3");
  });

  it("the saved position is asked for when its title comes on show, and does not change the size of the button", async () => {
    const server = mockApi({ signedIn: true });
    const { user } = open(PLAYABLE);
    const size = play()?.className;
    await waitFor(() => expect(play()).toHaveTextContent("Riprendi da 0:12"));
    expect(play()).toHaveAttribute("href", "/it/movies/27205?play=1&from=saved");
    expect(play()?.className).toBe(size);
    expect(server.sentTo("GET", "/me/progress/tv/1396")).toHaveLength(0);

    await user.click(screen.getByRole("button", { name: "Breaking Bad" }));
    await waitFor(() => expect(play()).toHaveTextContent("Riprendi S1:E2 da 0:09"));
    // The title that has left the stage keeps what it knew.
    expect(within(scenes()[0] as HTMLElement).getByText("Riprendi da 0:12")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Inception" }));
    expect(play()).toHaveTextContent("Riprendi da 0:12");
    expect(server.sentTo("GET", "/me/progress/movie/27205")).toHaveLength(1);
  });
});
