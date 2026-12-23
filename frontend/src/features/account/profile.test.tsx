import { screen, waitFor, within } from "@testing-library/react";
import { http, HttpResponse } from "msw/http";
import { expect, it, vi } from "vitest";
import { hardNavigate } from "@/lib/hard-navigate";
import { ADMIN_EMAIL } from "@/mocks/accounts";
import { TITLES, toSummary } from "@/mocks/data";
import { problem } from "@/mocks/handlers";
import { mockApi } from "@/test/api";
import { goTo } from "@/test/navigation";
import { renderApp } from "@/test/render";
import { ProfileView } from "./profile-view";

vi.mock("@/lib/hard-navigate", () => ({ hardNavigate: vi.fn() }));

it("shows the name and how many titles each list has", async () => {
  mockApi({ signedIn: true });
  goTo("/it/profile");
  const { user } = renderApp(<ProfileView />);
  expect(await screen.findByRole("heading", { level: 1, name: "Demo User" })).toBeInTheDocument();
  expect(await screen.findByRole("tab", { name: "Preferiti 1" })).toHaveAttribute("aria-selected", "true");
  expect(await screen.findByRole("tab", { name: "Da vedere 1" })).toBeInTheDocument();
  expect(within(screen.getByRole("tabpanel")).getByRole("link", { name: "Inception" })).toBeInTheDocument();

  await user.click(await screen.findByRole("tab", { name: "Da riprendere 2" }));
  expect(window.location.pathname + window.location.search).toBe("/it/profile?tab=progress");
});

it("leads to the settings and logs out", async () => {
  const server = mockApi({ signedIn: true });
  goTo("/it/profile");
  const { user } = renderApp(<ProfileView />);
  expect(await screen.findByRole("link", { name: "Impostazioni" })).toHaveAttribute("href", "/it/settings");
  await user.click(screen.getByRole("button", { name: "Esci" }));
  await waitFor(() => expect(hardNavigate).toHaveBeenCalledWith("/it"));
  expect(server.sentTo("POST", "/auth/logout")).toHaveLength(1);
});

it("if the log out fails it says so", async () => {
  const server = mockApi({ signedIn: true });
  server.override(http.post("*/api/v1/auth/logout", () => problem("INTERNAL")));
  goTo("/it/profile");
  const { user } = renderApp(<ProfileView />);
  await user.click(await screen.findByRole("button", { name: "Esci" }));
  expect(await screen.findByText("Si è verificato un errore. Riprova fra poco.")).toBeInTheDocument();
});

it.each([
  ["favorites", "Non hai ancora preferiti", "Sfoglia i film", "/it/movies"],
  ["watchlist", "La lista è vuota", "Sfoglia le serie TV", "/it/tv"],
  ["progress", "Niente da riprendere", "Scegli cosa guardare", "/it"],
])("an empty list says how to fill it (%s)", async (tab, title, action, href) => {
  mockApi({ signedIn: true, as: ADMIN_EMAIL });
  goTo(`/it/profile?tab=${tab}`);
  renderApp(<ProfileView />);
  expect(await screen.findByRole("heading", { name: title })).toBeInTheDocument();
  expect(screen.getByRole("link", { name: action })).toHaveAttribute("href", href);
});

it("when a title leaves the list, the keyboard focus moves to the next one, and to the tab after the last", async () => {
  const server = mockApi({ signedIn: true });
  server.state.accounts[0]?.favorites.push({ mediaType: "movie", tmdbId: 603 });
  goTo("/it/profile");
  const { user } = renderApp(<ProfileView />);
  const remove = async (title: string) => {
    const button = await screen.findByRole("button", { name: `Togli ${title} dai preferiti` });
    button.focus();
    await user.keyboard("{Enter}");
    await waitFor(() => expect(screen.queryByRole("link", { name: title })).toBeNull());
  };
  await screen.findByRole("tab", { name: "Preferiti 2" });
  await remove("Inception");
  expect(screen.getByRole("link", { name: "Matrix" })).toHaveFocus();
  await remove("Matrix");
  expect(screen.getByRole("tabpanel")).toHaveFocus();
});

it("another page of a list starts from its first titles", async () => {
  const server = mockApi({ signedIn: true });
  const [entry] = TITLES;
  if (!entry) throw new Error("no sample titles");
  server.override(
    http.get("*/api/v1/me/favorites", ({ request }) => {
      const page = Number(new URL(request.url).searchParams.get("page"));
      return HttpResponse.json({ page, totalPages: 2, totalItems: 40, items: [{ ...toSummary(entry, "it"), title: `Titolo ${page}` }] });
    }),
  );
  goTo("/it/profile");
  const { user } = renderApp(<ProfileView />);
  await user.click(await screen.findByRole("button", { name: "Pagina successiva" }));
  const first = await screen.findByRole("link", { name: "Titolo 2" });
  await user.tab();
  expect(first).toHaveFocus();
});
