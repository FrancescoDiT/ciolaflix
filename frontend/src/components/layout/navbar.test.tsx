import { fireEvent, screen, waitFor, within } from "@testing-library/react";
import { delay } from "msw";
import { http, HttpResponse } from "msw/http";
import { describe, expect, it, vi } from "vitest";
import { ADMIN_EMAIL, SUPERADMIN_EMAIL } from "@/mocks/accounts";
import { problem } from "@/mocks/handlers";
import { mockApi } from "@/test/api";
import { goTo, navigation } from "@/test/navigation";
import { renderApp } from "@/test/render";
import { Footer } from "./footer";
import { BottomBar } from "./main-nav";
import { Navbar } from "./navbar";
import { SearchField } from "./search-field";

const openSearch = async (user: ReturnType<typeof renderApp>["user"]) => {
  await user.keyboard("/");
  return screen.findByRole("combobox", { name: "Cerca film e serie TV" });
};

describe("top bar", () => {
  it("offers a guest the login, with a return to the page, and marks the section", async () => {
    mockApi();
    goTo("/it/movies/603");
    renderApp(<Navbar />);
    expect(await screen.findByRole("link", { name: "Accedi" })).toHaveAttribute("href", "/it/login?next=%2Fmovies%2F603");
    const nav = within(screen.getByRole("navigation", { name: "Navigazione principale" }));
    expect(nav.getByRole("link", { name: "Film" })).toHaveAttribute("aria-current", "page");
    expect(nav.getByRole("link", { name: "Home" })).not.toHaveAttribute("aria-current");
  });

  it("on the login page has only the logo, language and theme, for the keyboard too", async () => {
    mockApi();
    goTo("/it/login");
    const { user } = renderApp(<Navbar />);
    await screen.findByRole("button", { name: "Lingua e tema" });
    expect(screen.getAllByRole("link").map((link) => link.getAttribute("href"))).toEqual(["/it"]);
    expect(screen.getAllByRole("button")).toHaveLength(1);
    await user.keyboard("/{Control>}k{/Control}{Meta>}k{/Meta}");
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("has language and theme even before knowing who is there", () => {
    const server = mockApi();
    server.override(http.get("*/api/v1/me", () => delay("infinite")));
    renderApp(<Navbar />);
    expect(screen.getByRole("button", { name: "Lingua e tema" })).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "Accedi" })).not.toBeInTheDocument();
  });

  it("shows a user the account menu, usable by keyboard", async () => {
    mockApi({ signedIn: true });
    const { user } = renderApp(<Navbar />);
    const trigger = await screen.findByRole("button", { name: "DU, account di Demo" });
    expect(screen.queryByRole("link", { name: "Accedi" })).toBeNull();
    trigger.focus();
    await user.keyboard("{Enter}");
    const menu = within(await screen.findByRole("menu"));
    expect(menu.getByText("demo@example.com")).toBeInTheDocument();
    expect(menu.getByRole("menuitem", { name: "Il mio profilo" })).toHaveAttribute("href", "/it/profile");
    expect(menu.queryByRole("menuitem", { name: "Utenti" })).toBeNull();
    await user.keyboard("{Escape}");
    await waitFor(() => expect(trigger).toHaveFocus());
  });

  it.each([ADMIN_EMAIL, SUPERADMIN_EMAIL])("only administrators find the users in the menu (%s)", async (as) => {
    mockApi({ signedIn: true, as });
    const { user } = renderApp(<Navbar />);
    await user.click(await screen.findByRole("button", { name: /account di/ }));
    expect(await screen.findByRole("menuitem", { name: "Utenti" })).toHaveAttribute("href", "/it/admin/users");
  });

  it("says when the logout fails, even if the menu is already closed", async () => {
    const server = mockApi({ signedIn: true });
    server.override(
      http.post("*/api/v1/auth/logout", async () => {
        await delay(50);
        return problem("RATE_LIMITED");
      }),
    );
    const { user } = renderApp(<Navbar />);
    await user.click(await screen.findByRole("button", { name: "DU, account di Demo" }));
    await user.click(await screen.findByRole("menuitem", { name: "Esci" }));
    expect(await screen.findByText(/^Troppi tentativi/)).toBeInTheDocument();
    expect(screen.queryByRole("menu")).toBeNull();
  });

  it("a guest changes language: the page and its search stay the same", async () => {
    mockApi();
    goTo("/it/search?q=matrix");
    const { user } = renderApp(<Navbar />);
    await user.click(await screen.findByRole("button", { name: "Lingua e tema" }));
    const languages = within(await screen.findByRole("group", { name: "Lingua" }));
    expect(languages.getByRole("menuitemradio", { name: "Italiano" })).toBeChecked();
    await user.click(languages.getByRole("menuitemradio", { name: "English" }));
    expect(navigation.router.replace).toHaveBeenCalledWith("/en/search?q=matrix", expect.anything());
    expect(document.cookie).toContain("NEXT_LOCALE=en");
  });

  it("the page in the new language gives focus back to the menu button", async () => {
    mockApi();
    const { user, unmount } = renderApp(<Navbar />);
    await user.click(await screen.findByRole("button", { name: "Lingua e tema" }));
    await user.click(await screen.findByRole("menuitemradio", { name: "English" }));
    unmount();
    goTo("/en");
    renderApp(<Navbar />, { locale: "en" });
    await waitFor(() => expect(screen.getByRole("button", { name: "Language and theme" })).toHaveFocus());
  });

  it("for a user the language change is saved in the profile", async () => {
    const server = mockApi({ signedIn: true });
    const { user } = renderApp(<Navbar />);
    await user.click(await screen.findByRole("button", { name: "DU, account di Demo" }));
    await user.click(await screen.findByRole("menuitemradio", { name: "English" }));
    await waitFor(() => expect(server.state.accounts[0]?.profile.preferredLocale).toBe("en"));
  });

  it("a language chosen while the session is still loading is saved too", async () => {
    const server = mockApi({ signedIn: true });
    server.override(http.get("*/api/v1/me", () => delay(300).then(() => undefined)));
    const { user } = renderApp(<Navbar />);
    await user.click(await screen.findByRole("button", { name: "Lingua e tema" }));
    await user.click(await screen.findByRole("menuitemradio", { name: "English" }));
    expect(server.sentTo("PATCH", "/me")).toHaveLength(0);
    await waitFor(() => expect(server.state.accounts[0]?.profile.preferredLocale).toBe("en"));
  });

  it("the theme changes and the menu shows the one in use", async () => {
    mockApi();
    const { user } = renderApp(<Navbar />);
    expect(document.documentElement).toHaveClass("dark");
    const trigger = await screen.findByRole("button", { name: "Lingua e tema" });
    await user.click(trigger);
    await user.click(await screen.findByRole("menuitemradio", { name: "Chiaro" }));
    expect(document.documentElement).toHaveClass("light");
    await user.click(trigger);
    expect(await screen.findByRole("menuitemradio", { name: "Chiaro" })).toBeChecked();
  });
});

describe("strip behind the top bar", () => {
  const scrollTo = (y: number) => {
    vi.spyOn(window, "scrollY", "get").mockReturnValue(y);
    fireEvent.scroll(window);
  };

  it("is there only while the page is scrolled: otherwise the page can be clicked between the blocks", () => {
    mockApi();
    renderApp(<Navbar />);
    const strip = screen.getByRole("banner").firstElementChild;
    expect(strip).toHaveClass("invisible");
    scrollTo(1);
    expect(strip).not.toHaveClass("invisible");
    expect(strip).toHaveClass("pointer-events-auto");
    scrollTo(0);
    expect(strip).toHaveClass("invisible");
  });
});

describe("trending titles in the search dialog", () => {
  const trendingRequests = (server: ReturnType<typeof mockApi>) => server.sentTo("GET", "/catalog/trending").map(({ path }) => path);

  it("are asked for once, when the dialog opens, and stay there until something is typed", async () => {
    const server = mockApi({ signedIn: true });
    const { user } = renderApp(<Navbar />);
    await screen.findByRole("button", { name: "DU, account di Demo" });
    expect(trendingRequests(server)).toEqual([]);

    await openSearch(user);
    const group = await screen.findByRole("group", { name: "Di tendenza questa settimana" });
    expect(await within(group).findAllByRole("option")).toHaveLength(6);
    expect(within(group).getByRole("option", { name: "Il Trono di Spade, Serie TV" })).toBeInTheDocument();
    await user.keyboard("m");
    expect(group).not.toBeInTheDocument();
    await user.keyboard("{Backspace}");
    expect(screen.getAllByRole("option")).toHaveLength(6);

    await user.keyboard("{Escape}");
    await openSearch(user);
    expect(screen.getAllByRole("option")).toHaveLength(6);
    expect(trendingRequests(server)).toEqual(["/catalog/trending?locale=it"]);
  });

  it("can be chosen with the arrow keys, sideways too", async () => {
    mockApi({ signedIn: true });
    const { user } = renderApp(<Navbar />);
    await openSearch(user);
    const [first, second, third] = await screen.findAllByRole("option");
    await waitFor(() => expect(first).toHaveAttribute("aria-selected", "true"));
    await user.keyboard("{ArrowRight}{ArrowDown}");
    expect(third).toHaveAttribute("aria-selected", "true");
    await user.keyboard("{ArrowLeft}");
    expect(second).toHaveAttribute("aria-selected", "true");
    await user.keyboard("{Enter}");
    expect(navigation.router.push.mock.calls[0]?.[0]).toBe("/it/tv/1399");
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
  });

  it("with text in the field, the arrow keys to the sides move its cursor", async () => {
    mockApi({ signedIn: true });
    const { user } = renderApp(<Navbar />);
    await openSearch(user);
    await user.keyboard("matix{ArrowLeft}{ArrowLeft}r");
    expect(screen.getByRole("combobox")).toHaveValue("matrix");
  });

  it.each([
    ["do not arrive", () => problem("UPSTREAM_UNAVAILABLE")],
    ["are none", () => HttpResponse.json({ items: [], page: 1, totalPages: 0, totalItems: 0 })],
  ])("when they %s the search works without them", async (_case, answer) => {
    const server = mockApi({ signedIn: true });
    server.override(http.get("*/api/v1/catalog/trending", answer));
    const { user } = renderApp(<Navbar />);
    await openSearch(user);
    await waitFor(() => expect(screen.queryByText("Di tendenza questa settimana")).toBeNull());
    expect(trendingRequests(server)).toHaveLength(1);
    expect(screen.getByRole("status")).toHaveTextContent("I titoli compaiono mentre scrivi.");
    await user.keyboard("matrix");
    expect(await screen.findByRole("option", { name: /^Matrix/ })).toBeInTheDocument();
  });
});

describe("search dialog", () => {
  it("finds titles while typing and opens the chosen one, all by keyboard", async () => {
    const server = mockApi({ signedIn: true });
    const { user } = renderApp(<Navbar />);
    await openSearch(user);
    await user.keyboard("matri");
    const result = await screen.findByRole("option", { name: /^Matrix/ });
    expect(result).toHaveTextContent(/Film.*1999/);
    // Only the settled text reaches the server.
    expect(server.sentTo("GET", "/catalog/search").map(({ path }) => path)).toEqual(["/catalog/search?q=matri&locale=it"]);
    expect(screen.getByRole("status")).toHaveTextContent("1 titolo trovato");
    await user.keyboard("{ArrowDown}");
    expect(result).toHaveAttribute("aria-selected", "true");
    await user.keyboard("{Enter}");
    expect(navigation.router.push.mock.calls[0]?.[0]).toBe("/it/movies/603");
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
  });

  it("does not count the people the server leaves out of the titles", async () => {
    const server = mockApi({ signedIn: true });
    server.override(
      http.get("*/api/v1/catalog/search", () => HttpResponse.json({ items: [], page: 1, totalPages: 1, totalItems: 3 })),
    );
    const { user } = renderApp(<Navbar />);
    await openSearch(user);
    await user.keyboard("keanu");
    await waitFor(() => expect(screen.getByRole("status")).toHaveTextContent("Nessun risultato per “keanu”"));
  });

  it("Enter without a choice opens all the results", async () => {
    mockApi({ signedIn: true });
    const { user } = renderApp(<Navbar />);
    await openSearch(user);
    await user.keyboard("  alien & co {Enter}");
    expect(navigation.router.push.mock.calls[0]?.[0]).toBe("/it/search?q=alien+%26+co");
  });

  it("shows at most eight titles", async () => {
    mockApi({ signedIn: true });
    const { user } = renderApp(<Navbar />);
    await openSearch(user);
    await user.keyboard("e");
    await waitFor(() => expect(screen.getAllByRole("option")).toHaveLength(9));
    expect(screen.getAllByRole("option")[0]).toHaveAccessibleName("Vedi tutti i risultati per “e”");
  });

  it("says when nothing is found", async () => {
    mockApi({ signedIn: true });
    const { user } = renderApp(<Navbar />);
    await openSearch(user);
    await user.keyboard("zzz");
    expect(screen.getByRole("status")).toHaveTextContent("Ricerca in corso");
    // Until the answer is here, all the results can be opened without waiting.
    expect(screen.getByRole("option", { name: "Vedi tutti i risultati per “zzz”" })).toBeInTheDocument();
    await waitFor(() => expect(screen.getByRole("status")).toHaveTextContent("Nessun risultato per “zzz”"));
    expect(screen.queryByRole("option")).toBeNull();
    await user.keyboard("{Enter}");
    expect(navigation.router.push).not.toHaveBeenCalled();

    await user.keyboard("{Backspace}{Backspace}{Backspace}matrix");
    expect(await screen.findByRole("option", { name: /^Matrix/ })).toBeInTheDocument();
    await user.keyboard("{Enter}");
    expect(navigation.router.push.mock.calls[0]?.[0]).toBe("/it/search?q=matrix");
  });

  it("an error is announced and can be retried by keyboard, back in the field", async () => {
    const server = mockApi({ signedIn: true });
    let failures = 1;
    server.override(
      http.get("*/api/v1/catalog/search", () => (failures-- > 0 ? problem("RATE_LIMITED") : undefined)),
    );
    const { user } = renderApp(<Navbar />);
    await openSearch(user);
    await user.keyboard("matrix");
    await screen.findByRole("button", { name: "Riprova" });
    expect(screen.getByRole("status")).toHaveTextContent(/^Troppi tentativi/);
    await user.keyboard("{Tab}{Enter}");
    expect(await screen.findByRole("option", { name: /^Matrix/ })).toBeInTheDocument();
    expect(screen.getByRole("combobox")).toHaveFocus();
  });

  it.each(["{Meta>}k{/Meta}", "{Control>}k{/Control}"])("%s opens it from a field too, and closing gives focus back", async (keys) => {
    mockApi({ signedIn: true });
    const { user } = renderApp(
      <>
        <Navbar />
        <SearchField />
      </>,
    );
    const field = screen.getByRole("searchbox");
    await user.click(field);
    await user.keyboard("a/b");
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(field).toHaveValue("a/b");
    await user.keyboard(keys);
    await screen.findByRole("dialog", { name: "Cerca" });
    await user.keyboard("{Escape}");
    await waitFor(() => expect(field).toHaveFocus());
  });

  it("opens from its button, which takes focus back", async () => {
    mockApi({ signedIn: true });
    const { user } = renderApp(<Navbar />);
    const button = screen.getByRole("button", { name: "Cerca un titolo" });
    await user.click(button);
    expect(await screen.findByRole("combobox")).toHaveFocus();
    await user.click(screen.getByRole("button", { name: "Chiudi" }));
    await waitFor(() => expect(button).toHaveFocus());
  });

  it("ignores the key events without a key that browsers send when they fill in a form", () => {
    mockApi({ signedIn: true });
    renderApp(<Navbar />);
    const onError = vi.fn((event: ErrorEvent) => event.preventDefault());
    window.addEventListener("error", onError);
    document.body.dispatchEvent(new Event("keydown", { bubbles: true }));
    window.removeEventListener("error", onError);
    expect(onError).not.toHaveBeenCalled();
  });

  it("does not open over a menu", async () => {
    mockApi({ signedIn: true });
    const { user } = renderApp(<Navbar />);
    await user.click(await screen.findByRole("button", { name: "DU, account di Demo" }));
    await screen.findByRole("menu");
    await user.keyboard("{Control>}k{/Control}");
    expect(screen.queryByRole("dialog")).toBeNull();
  });
});

it("the search field of the page opens the results", async () => {
  mockApi();
  const { user } = renderApp(<SearchField defaultValue="dune" />);
  await user.type(screen.getByRole("searchbox", { name: "Cerca film e serie TV" }), " 2{Enter}");
  expect(navigation.router.push.mock.calls[0]?.[0]).toBe("/it/search?q=dune+2");
});

describe("bottom bar", () => {
  it("also leads to the search and marks the current page", () => {
    goTo("/it/search?q=dune");
    renderApp(<BottomBar />);
    const nav = within(screen.getByRole("navigation", { name: "Navigazione principale" }));
    expect(nav.getAllByRole("link").map((link) => link.textContent)).toEqual(["Home", "Film", "Serie TV", "Cerca"]);
    expect(nav.getByRole("link", { current: "page" })).toHaveAttribute("href", "/it/search");
  });

  it("leaves room for the login form", () => {
    goTo("/it/login");
    renderApp(<BottomBar />);
    expect(screen.queryByRole("navigation")).toBeNull();
  });
});

describe("footer", () => {
  it.each([
    ["it", "La piattaforma streaming illegale come la 💩 ma bella come il ☀️.", "© 2026 Ciolaflix. Tutti i diritti riservati."],
    ["en", "The streaming platform as illegal as 💩 but as beautiful as the ☀️.", "© 2026 Ciolaflix. All rights reserved."],
  ] as const)("keeps the original text (%s)", (locale, tagline, rights) => {
    goTo(`/${locale}`);
    renderApp(<Footer year={2026} />, { locale });
    const footer = screen.getByRole("contentinfo");
    expect(within(footer).getByText("Ciolaflix")).toBeInTheDocument();
    expect(footer).not.toHaveTextContent("2.0");
    expect(within(footer).getByText(tagline)).toBeInTheDocument();
    expect(within(footer).getByText(rights)).toBeInTheDocument();
    expect(within(footer).getByText("Made with 💜 by Ciolaflix Team")).toBeInTheDocument();
  });

  it("is not on the login page", () => {
    goTo("/it/login");
    renderApp(<Footer year={2026} />);
    expect(screen.queryByRole("contentinfo")).toBeNull();
  });
});
