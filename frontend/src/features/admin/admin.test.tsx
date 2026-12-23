import { screen, waitFor, within } from "@testing-library/react";
import { http } from "msw/http";
import { expect, it } from "vitest";
import { AccountMenu } from "@/components/layout/account-menu";
import { ADMIN_EMAIL } from "@/mocks/accounts";
import { problem } from "@/mocks/handlers";
import { mockApi } from "@/test/api";
import { goTo, navigation } from "@/test/navigation";
import { renderApp } from "@/test/render";
import { UsersView } from "./users-view";

const open = (url = "/it/admin/users") => {
  goTo(url);
  return renderApp(<UsersView />);
};

it("un amministratore vede gli utenti, con ruolo e data", async () => {
  mockApi({ signedIn: true, as: ADMIN_EMAIL });
  open();
  const table = await screen.findByRole("table", { name: "Utenti registrati" });
  expect(within(table).getAllByRole("row")).toHaveLength(21);
  expect(within(table).getByRole("row", { name: /admin@example\.com/ })).toHaveTextContent("Amministratore");
  expect(screen.getByRole("status")).toHaveTextContent("45 utenti");
  expect(screen.getByRole("link", { name: "Pagina successiva" })).toHaveAttribute("href", "/it/admin/users?page=2");
});

it("la ricerca passa dall'indirizzo e torna alla prima pagina", async () => {
  const server = mockApi({ signedIn: true, as: ADMIN_EMAIL });
  const { user } = open("/it/admin/users?q=carla&page=1");
  await waitFor(() => expect(server.sentTo("GET", "/admin/users")[0]?.path).toBe("/admin/users?q=carla&page=1"));
  const field = screen.getByRole("searchbox", { name: "Cerca per nome o email" });
  await user.clear(field);
  await user.type(field, "utente7@{Enter}");
  expect(navigation.router.push.mock.calls[0]?.[0]).toBe("/it/admin/users?q=utente7%40");
});

it("un utente normale viene rifiutato e nessuna richiesta riservata parte", async () => {
  const server = mockApi({ signedIn: true });
  open();
  expect(await screen.findByText("Accesso riservato")).toBeInTheDocument();
  expect(screen.queryByRole("table")).toBeNull();
  expect(server.sentTo("GET", "/admin/users")).toEqual([]);
});

it("un ospite va al login", async () => {
  const server = mockApi();
  open();
  await waitFor(() => expect(navigation.router.replace).toHaveBeenCalled());
  expect(navigation.router.replace.mock.calls[0]?.[0]).toBe("/it/login?next=%2Fadmin%2Fusers");
  expect(server.sentTo("GET", "/admin/users")).toEqual([]);
});

it("se il ruolo viene tolto a sessione aperta vale il rifiuto del server", async () => {
  const server = mockApi({ signedIn: true, as: ADMIN_EMAIL });
  server.override(http.get("*/api/v1/admin/users", () => problem("FORBIDDEN")));
  open();
  expect(await screen.findByText("Accesso riservato")).toBeInTheDocument();
  expect(screen.queryByRole("table")).toBeNull();
});

it.each([
  [ADMIN_EMAIL, "AU, account di Admin", 1],
  [undefined, "DU, account di Demo", 0],
])("la voce Utenti è nel menu solo per gli amministratori (%s)", async (as, name, count) => {
  mockApi({ signedIn: true, as });
  const { user } = renderApp(<AccountMenu />);
  await user.click(await screen.findByRole("button", { name }));
  await screen.findByRole("menuitem", { name: "Esci" });
  expect(screen.queryAllByRole("menuitem", { name: "Utenti" })).toHaveLength(count);
});
