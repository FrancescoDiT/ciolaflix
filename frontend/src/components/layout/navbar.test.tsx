import { screen, waitFor, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { mockApi } from "@/test/api";
import { goTo, navigation } from "@/test/navigation";
import { renderApp } from "@/test/render";
import { Navbar } from "./navbar";

describe("Navbar", () => {
  it("a un ospite offre l'accesso, con il ritorno alla pagina", async () => {
    mockApi();
    goTo("/it/movies/603");
    renderApp(<Navbar />);
    expect(await screen.findByRole("link", { name: "Accedi" })).toHaveAttribute("href", "/it/login?next=%2Fmovies%2F603");
    expect(screen.getByRole("link", { name: "Film" })).toHaveAttribute("aria-current", "page");
  });

  it("a un utente mostra il menu dell'account, usabile da tastiera", async () => {
    mockApi({ signedIn: true });
    const { user } = renderApp(<Navbar />);
    const trigger = await screen.findByRole("button", { name: "DU, account di Demo" });
    trigger.focus();
    await user.keyboard("{Enter}");
    expect(await screen.findByRole("menuitem", { name: "Il mio profilo" })).toHaveAttribute("href", "/it/profile");
    await user.keyboard("{Escape}");
    await waitFor(() => expect(trigger).toHaveFocus());
  });

  it("il cambio di lingua conserva la pagina e la ricerca", async () => {
    mockApi();
    goTo("/it/search?q=matrix");
    const { user } = renderApp(<Navbar />);
    await user.click(screen.getByRole("button", { name: "EN, English" }));
    expect(navigation.router.replace).toHaveBeenCalledWith("/en/search?q=matrix", expect.anything());
    expect(document.cookie).toContain("NEXT_LOCALE=en");
  });

  it("per un utente il cambio di lingua si salva nel profilo", async () => {
    const server = mockApi({ signedIn: true });
    const { user } = renderApp(<Navbar />);
    await screen.findByRole("button", { name: "DU, account di Demo" });
    await user.click(screen.getByRole("button", { name: "EN, English" }));
    await waitFor(() => expect(server.state.accounts[0]?.profile.preferredLocale).toBe("en"));
  });

  it("il tema passa da scuro a chiaro e viceversa", async () => {
    mockApi();
    const { user } = renderApp(<Navbar />);
    expect(document.documentElement).toHaveClass("dark");
    await user.click(screen.getByRole("button", { name: "Cambia tema" }));
    expect(document.documentElement).toHaveClass("light");
    await user.click(screen.getByRole("button", { name: "Cambia tema" }));
    expect(document.documentElement).toHaveClass("dark");
  });

  it("il menu mobile si apre da tastiera e alla chiusura restituisce il focus", async () => {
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

  it("il tasto / porta alla ricerca e Invio la avvia", async () => {
    mockApi();
    const { user } = renderApp(<Navbar />);
    await user.keyboard("/");
    expect(screen.getByRole("searchbox")).toHaveFocus();
    await user.keyboard("  alien & co {Enter}");
    expect(navigation.router.push.mock.calls[0]?.[0]).toBe("/it/search?q=alien+%26+co");
  });
});
