import { screen, waitFor, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { mockApi } from "@/test/api";
import { goTo, navigation } from "@/test/navigation";
import { renderApp } from "@/test/render";
import { Navbar } from "./navbar";

describe("Navbar", () => {
  it("offers a guest the login, with a return to the page", async () => {
    mockApi();
    goTo("/it/movies/603");
    renderApp(<Navbar />);
    expect(await screen.findByRole("link", { name: "Accedi" })).toHaveAttribute("href", "/it/login?next=%2Fmovies%2F603");
    expect(screen.getByRole("link", { name: "Film" })).toHaveAttribute("aria-current", "page");
  });

  it("shows a user the account menu, usable by keyboard", async () => {
    mockApi({ signedIn: true });
    const { user } = renderApp(<Navbar />);
    const trigger = await screen.findByRole("button", { name: "DU, account di Demo" });
    trigger.focus();
    await user.keyboard("{Enter}");
    expect(await screen.findByRole("menuitem", { name: "Il mio profilo" })).toHaveAttribute("href", "/it/profile");
    await user.keyboard("{Escape}");
    await waitFor(() => expect(trigger).toHaveFocus());
  });

  it("changing language keeps the page and the search", async () => {
    mockApi();
    goTo("/it/search?q=matrix");
    const { user } = renderApp(<Navbar />);
    await user.click(screen.getByRole("button", { name: "EN, English" }));
    expect(navigation.router.replace).toHaveBeenCalledWith("/en/search?q=matrix", expect.anything());
    expect(document.cookie).toContain("NEXT_LOCALE=en");
  });

  it("for a user the language change is saved in the profile", async () => {
    const server = mockApi({ signedIn: true });
    const { user } = renderApp(<Navbar />);
    await screen.findByRole("button", { name: "DU, account di Demo" });
    await user.click(screen.getByRole("button", { name: "EN, English" }));
    await waitFor(() => expect(server.state.accounts[0]?.profile.preferredLocale).toBe("en"));
  });

  it("the theme goes from dark to light and back", async () => {
    mockApi();
    const { user } = renderApp(<Navbar />);
    expect(document.documentElement).toHaveClass("dark");
    await user.click(screen.getByRole("button", { name: "Cambia tema" }));
    expect(document.documentElement).toHaveClass("light");
    await user.click(screen.getByRole("button", { name: "Cambia tema" }));
    expect(document.documentElement).toHaveClass("dark");
  });

  it("the mobile menu opens by keyboard and gives focus back on close", async () => {
    mockApi();
    const { user } = renderApp(<Navbar />);
    const trigger = screen.getByRole("button", { name: "Apri il menu" });
    trigger.focus();
    await user.keyboard("{Enter}");
    const menu = await screen.findByRole("dialog", { name: "Menu" });
    expect(menu).toContainElement(document.activeElement as HTMLElement);
    expect(within(menu).getByRole("link", { name: "Serie TV" })).toBeInTheDocument();
    await user.keyboard("{Escape}");
    await waitFor(() => expect(trigger).toHaveFocus());
  });

  it("the / key leads to the search and Enter starts it", async () => {
    mockApi();
    const { user } = renderApp(<Navbar />);
    await user.keyboard("/");
    expect(screen.getByRole("searchbox")).toHaveFocus();
    await user.keyboard("  alien & co {Enter}");
    expect(navigation.router.push.mock.calls[0]?.[0]).toBe("/it/search?q=alien+%26+co");
  });
});
