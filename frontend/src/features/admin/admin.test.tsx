import { screen, waitFor, within } from "@testing-library/react";
import { delay } from "msw";
import { http } from "msw/http";
import { describe, expect, it } from "vitest";
import { AccountMenu } from "@/components/layout/account-menu";
import { ADMIN_EMAIL, DEMO_EMAIL, SUPERADMIN_EMAIL } from "@/mocks/accounts";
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
  expect(within(table).getByRole("row", { name: /Admin User/ })).toHaveTextContent("Amministratore");
  expect(within(table).getByRole("row", { name: /Super User/ })).toHaveTextContent("Superadmin");
  expect(screen.getByRole("status")).toHaveTextContent("46 utenti");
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
  [SUPERADMIN_EMAIL, "SU, account di Super", 1],
  [undefined, "DU, account di Demo", 0],
])("the Users entry is in the menu only for administrators (%s)", async (as, name, count) => {
  mockApi({ signedIn: true, as });
  const { user } = renderApp(<AccountMenu />);
  await user.click(await screen.findByRole("button", { name }));
  await screen.findByRole("menuitem", { name: "Esci" });
  expect(screen.queryAllByRole("menuitem", { name: "Utenti" })).toHaveLength(count);
});

type User = ReturnType<typeof open>["user"];
type Server = ReturnType<typeof mockApi>;

const row = (name: RegExp) => screen.getByRole("row", { name });
const actionsOf = (name: RegExp) => within(row(name)).queryByRole("button", { name: /^Azioni per/ });
const accountOf = (server: Server, email: string) => server.state.accounts.find(({ profile }) => profile.email === email);

async function choose(user: User, name: RegExp, action: string) {
  await user.click((await screen.findByRole("row", { name })).querySelector("button")!);
  await user.click(await screen.findByRole("menuitem", { name: action }));
}

describe("what can be done to an account", () => {
  it.each([
    [ADMIN_EMAIL, { user: true, admin: false }],
    [SUPERADMIN_EMAIL, { user: true, admin: true }],
  ])("for %s depends on the role of both", async (as, can) => {
    mockApi({ signedIn: true, as });
    const { user } = open();
    await screen.findByRole("table");
    expect(Boolean(actionsOf(/Demo User/))).toBe(can.user);
    expect(Boolean(actionsOf(/Admin User/))).toBe(can.admin);
    expect(actionsOf(/Super User/)).toBeNull();
    await user.click(actionsOf(/Demo User/)!);
    expect((await screen.findAllByRole("menuitem")).map((item) => item.textContent?.trim())).toEqual(["Modifica nome", "Nuova password", "Elimina"]);
  });

  it("the name changes, in the list too, and the focus goes back to the menu", async () => {
    const server = mockApi({ signedIn: true, as: ADMIN_EMAIL });
    const { user } = open();
    await choose(user, /Demo User/, "Modifica nome");
    const dialog = within(await screen.findByRole("dialog", { name: "Modifica nome" }));
    expect(dialog.getByRole("button", { name: "Salva" })).toHaveAttribute("aria-disabled", "true");
    await user.clear(dialog.getByLabelText("Nome"));
    await user.type(dialog.getByLabelText("Nome"), "Grace{Enter}");
    expect(await screen.findByText("Nome salvato: Grace User.")).toBeInTheDocument();
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    expect(row(/Grace User/)).toHaveTextContent(DEMO_EMAIL);
    expect(actionsOf(/Grace User/)).toHaveFocus();
    expect(accountOf(server, DEMO_EMAIL)?.profile.firstName).toBe("Grace");
  });

  it("a new password closes the sessions of that account, and does not stay in the page", async () => {
    const server = mockApi({ signedIn: true, as: ADMIN_EMAIL });
    server.state.access.set("access-elsewhere", { id: 9, accountId: accountOf(server, DEMO_EMAIL)?.profile.id ?? "" });
    const { user } = open();
    await choose(user, /Demo User/, "Nuova password");
    const dialog = within(await screen.findByRole("dialog", { name: "Nuova password" }));
    const field = dialog.getByLabelText("Password");
    await user.type(field, "short{Enter}");
    expect(field).toHaveAccessibleDescription("La password deve avere almeno 8 caratteri.");
    await user.clear(field);
    await user.type(field, "a-new-long-password{Enter}");
    expect(await screen.findByText("Password di Demo User cambiata.")).toBeInTheDocument();
    expect(accountOf(server, DEMO_EMAIL)?.password).toBe("a-new-long-password");
    expect([...server.state.access.keys()]).toEqual(["access-test"]);
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    expect(document.body.innerHTML).not.toContain("a-new-long-password");
  });

  it("the deletion asks first, then the account is no longer in the list and the focus stays in the page", async () => {
    const server = mockApi({ signedIn: true, as: SUPERADMIN_EMAIL });
    goTo("/it/admin/users");
    const { user } = renderApp(
      <main tabIndex={-1}>
        <UsersView />
      </main>,
    );
    await choose(user, /Admin User/, "Elimina");
    const first = await screen.findByRole("alertdialog", { name: "Vuoi eliminare l'account di Admin User?" });
    expect(first).toHaveAccessibleDescription(/admin@example\.com.+Non si può annullare/);
    await user.click(within(first).getByRole("button", { name: "Annulla" }));
    await waitFor(() => expect(screen.queryByRole("alertdialog")).toBeNull());
    expect(server.sent.filter(({ method }) => method === "DELETE")).toEqual([]);
    expect(actionsOf(/Admin User/)).toHaveFocus();

    await choose(user, /Admin User/, "Elimina");
    await user.click(await screen.findByRole("button", { name: "Elimina per sempre" }));
    expect(await screen.findByText("Account di Admin User eliminato.")).toBeInTheDocument();
    expect(screen.queryByRole("row", { name: /Admin User/ })).toBeNull();
    expect(accountOf(server, ADMIN_EMAIL)).toBeUndefined();
    await waitFor(() => expect(screen.getByRole("main")).toHaveFocus());
  });

  it("a refusal of the server is shown in the dialog, which stays open", async () => {
    const server = mockApi({ signedIn: true, as: ADMIN_EMAIL });
    server.override(http.delete("*/api/v1/admin/users/:userId", () => problem("NOT_FOUND")));
    const { user } = open();
    await choose(user, /Demo User/, "Elimina");
    await user.click(await screen.findByRole("button", { name: "Elimina per sempre" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("Questo contenuto non esiste.");
    expect(screen.getByRole("alertdialog")).toBeInTheDocument();
  });

  it("cannot be called off once it has been sent", async () => {
    const server = mockApi({ signedIn: true, as: ADMIN_EMAIL });
    let release = () => {};
    const held = new Promise<void>((resolve) => (release = resolve));
    server.override(http.put("*/api/v1/admin/users/:userId/password", () => held.then(() => undefined)));
    const { user } = open();
    await choose(user, /Demo User/, "Nuova password");
    await user.type(within(await screen.findByRole("dialog")).getByLabelText("Password"), "a-new-long-password{Enter}");
    await waitFor(() => expect(screen.getByRole("button", { name: "Annulla" })).toHaveAttribute("aria-disabled", "true"));
    await user.keyboard("{Escape}");
    expect(screen.getByRole("dialog")).toHaveAttribute("data-state", "open");
    release();
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
  });
});

describe("new user", () => {
  async function fill(user: User, email: string) {
    await user.click(await screen.findByRole("button", { name: "Nuovo utente" }));
    const dialog = within(await screen.findByRole("dialog", { name: "Nuovo utente" }));
    await user.type(dialog.getByLabelText("Nome"), "Ada");
    await user.type(dialog.getByLabelText("Cognome"), "Example");
    await user.type(dialog.getByLabelText("Email"), email);
    await user.type(dialog.getByLabelText("Password"), "long-password");
    return dialog;
  }
  const submit = (user: User) => user.click(screen.getByRole("button", { name: "Crea account" }));

  it("from an administrator has no choice of role, and is first in the list", async () => {
    const server = mockApi({ signedIn: true, as: ADMIN_EMAIL });
    const { user } = open();
    const dialog = await fill(user, "Ada@example.com");
    expect(dialog.queryByRole("combobox")).toBeNull();
    await submit(user);
    expect(await screen.findByText("Account di Ada Example creato.")).toBeInTheDocument();
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    expect(screen.getAllByRole("row")[1]).toHaveTextContent("ada@example.com");
    expect(screen.getByRole("button", { name: "Nuovo utente" })).toHaveFocus();
    expect(accountOf(server, "ada@example.com")).toMatchObject({ password: "long-password", profile: { role: "user", preferredLocale: "it" } });
    // The administrator is still the one who is logged in.
    expect(server.httpOnly.get("ciolaflix_access")).toBe("access-test");
  });

  it("from the superadmin can be an administrator", async () => {
    const server = mockApi({ signedIn: true, as: SUPERADMIN_EMAIL });
    const { user } = open();
    const dialog = await fill(user, "ada@example.com");
    const role = dialog.getByRole("combobox", { name: "Ruolo" });
    expect(role).toHaveTextContent("Utente");
    role.focus();
    await user.keyboard("{Enter}");
    expect((await screen.findAllByRole("option")).map((option) => option.textContent)).toEqual(["Utente", "Amministratore"]);
    await user.keyboard("{ArrowDown}{Enter}");
    await submit(user);
    expect(await screen.findByText("Account di Ada Example creato.")).toBeInTheDocument();
    expect(accountOf(server, "ada@example.com")?.profile.role).toBe("admin");
  });

  it("with an email already in use says so on the field, and nothing typed is lost", async () => {
    mockApi({ signedIn: true, as: ADMIN_EMAIL });
    const { user } = open();
    const dialog = await fill(user, DEMO_EMAIL);
    await submit(user);
    const email = dialog.getByLabelText("Email");
    await waitFor(() => expect(email).toHaveAccessibleDescription("Esiste già un account con questa email."));
    expect(email).toHaveFocus();
    expect(dialog.getByLabelText("Password")).toHaveValue("long-password");
  });

  it("with empty fields nothing is sent", async () => {
    const server = mockApi({ signedIn: true, as: ADMIN_EMAIL });
    const { user } = open();
    await user.click(await screen.findByRole("button", { name: "Nuovo utente" }));
    await submit(user);
    expect(await screen.findAllByText("Campo obbligatorio.")).toHaveLength(4);
    expect(server.sentTo("POST", "/admin/users")).toEqual([]);
  });
});

describe("the mock refuses what the server refuses", () => {
  const send = (method: string, path: string, body?: object) =>
    fetch(`http://localhost/api/v1${path}`, {
      method,
      headers: { "X-XSRF-TOKEN": "csrf-test", "Content-Type": "application/json" },
      body: body && JSON.stringify(body),
    }).then(({ status }) => status);
  const NEW = { email: "ada@example.com", password: "long-password", firstName: "Ada", lastName: "Example" };

  it.each([
    [DEMO_EMAIL, { list: 403, user: 403, admin: 403 }],
    [ADMIN_EMAIL, { list: 200, user: 201, admin: 403 }],
    [SUPERADMIN_EMAIL, { list: 200, user: 201, admin: 201 }],
  ])("to %s", async (as, expected) => {
    const server = mockApi({ signedIn: true, as });
    document.cookie = "XSRF-TOKEN=csrf-test; Path=/";
    expect(await send("GET", "/admin/users")).toBe(expected.list);
    expect(await send("POST", "/admin/users", NEW)).toBe(expected.user);
    expect(await send("POST", "/admin/users", { ...NEW, email: "grace@example.com", role: "admin" })).toBe(expected.admin);
    const own = accountOf(server, as)?.profile.id;
    expect(await send("DELETE", `/admin/users/${own}`)).toBe(403);
    const superadmin = accountOf(server, SUPERADMIN_EMAIL)?.profile.id;
    expect(await send("PATCH", `/admin/users/${superadmin}`, { firstName: "Ada" })).toBe(403);
  });
});
