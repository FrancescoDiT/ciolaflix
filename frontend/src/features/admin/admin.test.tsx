import { screen, waitFor, within } from "@testing-library/react";
import { delay } from "msw";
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

const expectRefusal = () => waitFor(() => expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent("Accesso riservato"));

it("an administrator sees the users, with role and date", async () => {
  mockApi({ signedIn: true, as: ADMIN_EMAIL });
  open();
  const table = await screen.findByRole("table", { name: "Utenti registrati" });
  expect(within(table).getAllByRole("row")).toHaveLength(21);
  expect(within(table).getByRole("row", { name: /admin@example\.com/ })).toHaveTextContent("Amministratore");
  expect(screen.getByRole("status")).toHaveTextContent("45 utenti");
  expect(screen.getByRole("link", { name: "Pagina successiva" })).toHaveAttribute("href", "/it/admin/users?page=2");
});

it("search goes through the address and returns to the first page", async () => {
  const server = mockApi({ signedIn: true, as: ADMIN_EMAIL });
  const { user } = open("/it/admin/users?q=carla&page=1");
  await waitFor(() => expect(server.sentTo("GET", "/admin/users")[0]?.path).toBe("/admin/users?q=carla&page=1"));
  const field = screen.getByRole("searchbox", { name: "Cerca per nome o email" });
  await user.clear(field);
  await user.type(field, "user7@{Enter}");
  expect(navigation.router.push.mock.calls[0]?.[0]).toBe("/it/admin/users?q=user7%40");
});

it("a search keeps the focus and what is typed in the meantime, and going back brings the earlier text", async () => {
  mockApi({ signedIn: true, as: ADMIN_EMAIL });
  const { user, rerender } = open();
  const field = await screen.findByRole("searchbox", { name: "Cerca per nome o email" });
  await user.type(field, "carla{Enter}");
  await user.type(field, "7");
  goTo("/it/admin/users?q=carla");
  rerender(<UsersView />);
  expect(await screen.findByRole("link", { name: "Mostra tutti" })).toBeInTheDocument();
  expect(field).toHaveFocus();
  expect(field).toHaveValue("carla7");

  goTo("/it/admin/users");
  rerender(<UsersView />);
  await waitFor(() => expect(field).toHaveValue(""));
});

it("an ordinary user is refused and no restricted request is sent", async () => {
  const server = mockApi({ signedIn: true });
  open();
  await expectRefusal();
  expect(screen.queryByRole("table")).toBeNull();
  expect(server.sentTo("GET", "/admin/users")).toEqual([]);
});

it("a guest goes to the login page", async () => {
  const server = mockApi();
  open();
  await waitFor(() => expect(navigation.router.replace).toHaveBeenCalled());
  expect(navigation.router.replace.mock.calls[0]?.[0]).toBe("/it/login?next=%2Fadmin%2Fusers");
  expect(server.sentTo("GET", "/admin/users")).toEqual([]);
});

it("if the role is removed during an open session, the server's refusal applies", async () => {
  const server = mockApi({ signedIn: true, as: ADMIN_EMAIL });
  server.override(http.get("*/api/v1/admin/users", () => problem("FORBIDDEN")));
  open();
  await expectRefusal();
  expect(screen.queryByRole("table")).toBeNull();
});

it("a search without results says so and leads back to every user", async () => {
  mockApi({ signedIn: true, as: ADMIN_EMAIL });
  open("/it/admin/users?q=nobody-has-this-name");
  expect(await screen.findByRole("heading", { name: "Nessun utente trovato" })).toBeInTheDocument();
  expect(screen.getByRole("status")).toHaveTextContent("0 utenti");
  expect(screen.getByRole("link", { name: "Mostra tutti" })).toHaveAttribute("href", "/it/admin/users");
});

it("a page past the last one says so and leads back to the first", async () => {
  mockApi({ signedIn: true, as: ADMIN_EMAIL });
  open("/it/admin/users?q=user&page=9");
  expect(await screen.findByRole("heading", { name: "Nessun utente in questa pagina" })).toBeInTheDocument();
  expect(screen.getByRole("link", { name: "Vai alla prima pagina" })).toHaveAttribute("href", "/it/admin/users?q=user");
});

it("going back from a page without users never says that no user was found", async () => {
  const server = mockApi({ signedIn: true, as: ADMIN_EMAIL });
  const { rerender } = open("/it/admin/users?page=9");
  await screen.findByRole("heading", { name: "Nessun utente in questa pagina" });
  server.override(
    http.get("*/api/v1/admin/users", async () => {
      await delay(100);
    }),
  );
  goTo("/it/admin/users");
  rerender(<UsersView />);
  expect(screen.getByRole("heading", { name: "Nessun utente in questa pagina" })).toBeInTheDocument();
  expect(await screen.findByRole("table")).toBeInTheDocument();
});

it.each([
  [ADMIN_EMAIL, "AU, account di Admin", 1],
  [undefined, "DU, account di Demo", 0],
])("the Users entry is in the menu only for administrators (%s)", async (as, name, count) => {
  mockApi({ signedIn: true, as });
  const { user } = renderApp(<AccountMenu />);
  await user.click(await screen.findByRole("button", { name }));
  await screen.findByRole("menuitem", { name: "Esci" });
  expect(screen.queryAllByRole("menuitem", { name: "Utenti" })).toHaveLength(count);
});
