import { onlineManager, useQueryClient, type QueryClient } from "@tanstack/react-query";
import { act, screen, waitFor, within } from "@testing-library/react";
import { http } from "msw/http";
import { useEffect } from "react";
import { toast } from "sonner";
import { afterEach, describe, expect, it, onTestFinished } from "vitest";
import { AccountMenu } from "@/components/layout/account-menu";
import { useSavedList } from "@/features/library/use-library";
import { queryKeys } from "@/lib/query-keys";
import { ADMIN_EMAIL, DEMO_EMAIL, DEMO_PASSWORD, SUPERADMIN_EMAIL } from "@/mocks/accounts";
import { problem } from "@/mocks/handlers";
import { mockApi } from "@/test/api";
import { goTo, navigation } from "@/test/navigation";
import { goOffline } from "@/test/offline";
import { renderApp } from "@/test/render";
import { SettingsView } from "./settings-view";

const NEW_PASSWORD = "a-new-long-password";
const NO_CONNECTION = "Connessione non riuscita. Controlla la rete e riprova.";

let client: QueryClient;
/** Stands for the rest of the site: it loads personal data and gives the tests the cache. */
function RestOfTheSite() {
  const queryClient = useQueryClient();
  useEffect(() => {
    client = queryClient;
  }, [queryClient]);
  useSavedList("favorites", 1);
  return <AccountMenu />;
}

async function open(options: { as?: string } = {}) {
  const server = mockApi({ signedIn: true, ...options });
  goTo("/it/settings");
  const view = renderApp(
    <>
      <RestOfTheSite />
      <SettingsView />
    </>,
  );
  await screen.findByRole("heading", { level: 1, name: "Impostazioni" });
  return { server, ...view };
}

// Sonner keeps the messages outside React: without this they would show up again in the next test.
afterEach(() => {
  toast.dismiss();
});

const tooManyAttempts = () => problem("RATE_LIMITED", undefined, { "Retry-After": "45" });

async function rename(user: Awaited<ReturnType<typeof open>>["user"], firstName: string) {
  const field = screen.getByLabelText("Nome");
  await user.clear(field);
  await user.type(field, firstName);
  await user.click(screen.getByRole("button", { name: "Salva le modifiche" }));
  expect(await screen.findByText("Modifiche salvate.")).toBeInTheDocument();
}

it("only what has changed is sent", async () => {
  const { server, user } = await open();
  await rename(user, "Ada");
  expect(JSON.parse(server.sentTo("PATCH", "/me")[0]?.body ?? "")).toEqual({ firstName: "Ada" });
});

it("a guest goes to the login page and then returns", async () => {
  mockApi();
  goTo("/it/settings");
  renderApp(<SettingsView />);
  await waitFor(() => expect(navigation.router.replace).toHaveBeenCalled());
  expect(navigation.router.replace.mock.calls[0]?.[0]).toBe("/it/login?next=%2Fsettings");
});

it("the theme changes at once", async () => {
  const { user } = await open();
  expect(screen.getByRole("radio", { name: "Scuro" })).toBeChecked();
  await user.click(screen.getByRole("radio", { name: "Chiaro" }));
  expect(screen.getByRole("radio", { name: "Chiaro" })).toBeChecked();
  expect(document.documentElement).toHaveClass("light");
});

it("the language changes on the same page and is kept in the profile", async () => {
  const { server, user } = await open();
  const languages = screen.getByRole("group", { name: "Lingua" });
  expect(within(languages).getByRole("radio", { name: "Italiano" })).toBeChecked();
  await user.click(within(languages).getByRole("radio", { name: "English" }));
  expect(within(languages).getByRole("radio", { name: "English" })).toBeChecked();
  expect(navigation.router.replace.mock.calls[0]?.[0]).toBe("/en/settings");
  await waitFor(() => expect(server.state.accounts[0]?.profile.preferredLocale).toBe("en"));
});

it("of two languages chosen in a hurry the last one is kept in the profile", async () => {
  const { server, user } = await open();
  const answers: (() => void)[] = [];
  server.override(http.patch("*/api/v1/me", () => new Promise<undefined>((resolve) => answers.push(() => resolve(undefined)))));
  await user.click(screen.getByRole("radio", { name: "English" }));
  // The page in the new language, mounted while the old one is still there.
  goTo("/en/settings");
  const english = renderApp(<SettingsView />, { locale: "en" });
  await user.click(await within(english.container).findByRole("radio", { name: "Italiano" }));
  await waitFor(() => expect(answers).toHaveLength(1));
  answers[0]?.();
  await waitFor(() => expect(answers).toHaveLength(2));
  answers[1]?.();
  await waitFor(() => expect(client.getQueryData(queryKeys.session)).toMatchObject({ preferredLocale: "it" }));
  expect(server.sentTo("PATCH", "/me").map(({ body }) => JSON.parse(body))).toEqual([{ preferredLocale: "en" }, { preferredLocale: "it" }]);
});

it("offline the language stays the one it is, instead of losing the page to an error of the browser", async () => {
  const { server, user } = await open();
  goOffline();
  await user.click(screen.getByRole("radio", { name: "English" }));
  expect(await screen.findByText(NO_CONNECTION)).toBeInTheDocument();
  expect(screen.getByRole("radio", { name: "Italiano" })).toBeChecked();
  expect(navigation.router.replace).not.toHaveBeenCalled();
  expect(sessionStorage).toHaveLength(0);
  expect(server.sentTo("PATCH", "/me")).toEqual([]);
});

it("the language changes when the browser says that it is offline and is wrong", async () => {
  const { user } = await open();
  act(() => window.dispatchEvent(new Event("offline")));
  onTestFinished(() => onlineManager.setOnline(true));
  await user.click(screen.getByRole("radio", { name: "English" }));
  await waitFor(() => expect(navigation.router.replace).toHaveBeenCalledWith("/en/settings", { scroll: false }));
  expect(screen.queryByText(NO_CONNECTION)).toBeNull();
});

it("a new language leaves the message with Undo, without which the change is final", async () => {
  const { user } = await open();
  act(() => void toast("Tolto.", { action: { label: "Rimetti", onClick: () => {} } }));
  await user.click(screen.getByRole("radio", { name: "English" }));
  await waitFor(() => expect(navigation.router.replace).toHaveBeenCalled());
  // Longer than a message takes to leave.
  await expect(waitFor(() => expect(screen.queryByRole("button", { name: "Rimetti" })).toBeNull(), { timeout: 600 })).rejects.toThrow();
});

it("a new language takes away the messages written in the old one", async () => {
  const { user } = await open();
  await rename(user, "Ada");
  await user.click(screen.getByRole("radio", { name: "English" }));
  await waitFor(() => expect(screen.queryByText("Modifiche salvate.")).toBeNull());
});

it("the arrow keys move between the themes", async () => {
  const { user } = await open();
  await user.click(screen.getByRole("radio", { name: "Scuro" }));
  await user.keyboard("{ArrowRight}");
  expect(screen.getByRole("radio", { name: "Chiaro" })).toBeChecked();
  expect(screen.getByRole("radio", { name: "Chiaro" })).toHaveFocus();
});

/** Holds the answer to a request until the test lets it go. */
function hold(server: Awaited<ReturnType<typeof open>>["server"], method: "delete" | "post", path: string, answer: () => Response) {
  let release = () => {};
  const released = new Promise<void>((resolve) => {
    release = resolve;
  });
  server.override(
    http[method](`*/api/v1${path}`, async () => {
      await released;
      return answer();
    }),
  );
  return () => release();
}

/** TanStack removes finished requests a moment later. */
const expectNoPasswordInMemory = (...passwords: string[]) =>
  waitFor(() => {
    const sent = JSON.stringify(client.getMutationCache().getAll().map(({ state }) => state));
    for (const password of passwords) expect(sent).not.toContain(password);
  });

it("a button that waits for the answer keeps the focus and does not send twice", async () => {
  const { server, user } = await open();
  const release = hold(server, "delete", "/me/sessions/others", () => new Response(null, { status: 204 }));
  const button = screen.getByRole("button", { name: "Disconnetti gli altri dispositivi" });
  button.focus();
  await user.keyboard("{Enter}");
  await waitFor(() => expect(button).toHaveAttribute("aria-disabled", "true"));
  expect(button).toHaveFocus();
  await user.keyboard("{Enter}");
  release();
  await waitFor(() => expect(button).toHaveAttribute("aria-disabled", "false"));
  expect(button).toHaveFocus();
  expect(server.sentTo("DELETE", "/me/sessions/others")).toHaveLength(1);
});

it("without changes the Enter key in a field sends nothing", async () => {
  const { server, user } = await open();
  await user.type(screen.getByLabelText("Nome"), "{Enter}");
  expect(server.sentTo("PATCH", "/me")).toHaveLength(0);
});

describe("offline", () => {
  type User = Awaited<ReturnType<typeof open>>["user"];

  it.each([
    [
      "Salva le modifiche",
      async (user: User) => {
        await user.type(screen.getByLabelText("Nome"), "!");
      },
    ],
    [
      "Cambia password",
      async (user: User) => {
        await user.type(screen.getByLabelText("Password attuale"), DEMO_PASSWORD);
        await user.type(screen.getByLabelText("Nuova password"), NEW_PASSWORD);
      },
    ],
    ["Disconnetti gli altri dispositivi", async () => {}],
    [
      "Elimina per sempre",
      async (user: User) => {
        await user.click(screen.getByRole("button", { name: "Elimina l'account" }));
        await user.type(within(await screen.findByRole("alertdialog")).getByLabelText("Password"), DEMO_PASSWORD);
      },
    ],
  ])("“%s” says that there is no connection, and can be pressed again", async (name, prepare) => {
    const { server, user } = await open();
    goOffline();
    await prepare(user);
    await user.click(screen.getByRole("button", { name }));
    expect(await screen.findByText(NO_CONNECTION)).toBeInTheDocument();
    expect(screen.getByRole("button", { name })).toHaveAttribute("aria-disabled", "false");
    expect(server.state.accounts[0]).toMatchObject({ password: DEMO_PASSWORD, profile: { firstName: "Demo" } });
  });
});

describe("password", () => {
  async function change(user: Awaited<ReturnType<typeof open>>["user"], current: string, next = NEW_PASSWORD) {
    await user.type(screen.getByLabelText("Password attuale"), current);
    await user.type(screen.getByLabelText("Nuova password"), next);
    await user.click(screen.getByRole("button", { name: "Cambia password" }));
  }

  it("changes, and the session goes on with its new cookies", async () => {
    const { server, user } = await open();
    await change(user, DEMO_PASSWORD);
    expect(await screen.findByText("Password cambiata. Gli altri dispositivi sono stati disconnessi.")).toBeInTheDocument();
    expect(server.state.accounts[0]?.password).toBe(NEW_PASSWORD);
    expect(screen.getByLabelText("Password attuale")).toHaveValue("");
    expect(screen.getByLabelText("Nuova password")).toHaveValue("");
    await expectNoPasswordInMemory(DEMO_PASSWORD, NEW_PASSWORD);

    await rename(user, "Ada");
    expect(navigation.router.replace).not.toHaveBeenCalled();
  });

  it("a wrong one is reported on its field and does not close the session", async () => {
    const { server, user } = await open();
    await change(user, "not-the-password");
    const field = screen.getByLabelText("Password attuale");
    await waitFor(() => expect(field).toHaveAccessibleDescription("La password non è corretta. Controllala e riprova."));
    expect(field).toHaveFocus();
    expect(server.sentTo("POST", "/auth/refresh")).toHaveLength(0);
    expect(server.sentTo("PUT", "/me/password")).toHaveLength(1);
    expect(client.getQueryData(queryKeys.session)).toMatchObject({ email: DEMO_EMAIL });
    expect(navigation.router.replace).not.toHaveBeenCalled();
    await expectNoPasswordInMemory("not-the-password", NEW_PASSWORD);
  });

  it("a wrong one after the access has expired refreshes the session once and goes no further", async () => {
    const { server, user } = await open();
    server.state.access.clear();
    await change(user, "not-the-password");
    const field = screen.getByLabelText("Password attuale");
    await waitFor(() => expect(field).toHaveAccessibleDescription("La password non è corretta. Controllala e riprova."));
    expect(server.sentTo("POST", "/auth/refresh")).toHaveLength(1);
    expect(server.sentTo("PUT", "/me/password")).toHaveLength(2);
    expect(client.getQueryData(queryKeys.session)).toMatchObject({ email: DEMO_EMAIL });
  });

  it("with too many attempts it says how long to wait, next to the field", async () => {
    const { server, user } = await open();
    server.override(http.put("*/api/v1/me/password", tooManyAttempts));
    await change(user, DEMO_PASSWORD);
    await waitFor(() =>
      expect(screen.getByLabelText("Password attuale")).toHaveAccessibleDescription("Troppi tentativi. Riprova fra 45 secondi."),
    );
    expect(client.getQueryData(queryKeys.session)).toMatchObject({ email: DEMO_EMAIL });
  });

  it("a short new one does not reach the server", async () => {
    const { server, user } = await open();
    await change(user, DEMO_PASSWORD, "short");
    expect(await screen.findByText("La password deve avere almeno 8 caratteri.")).toBeInTheDocument();
    expect(server.sentTo("PUT", "/me/password")).toHaveLength(0);
  });
});

describe("other devices", () => {
  it("are logged out, and this one is not", async () => {
    const { server, user } = await open();
    const here = server.state.access.get("access-test");
    server.state.access.set("access-elsewhere", { id: 99, accountId: here?.accountId ?? "" });
    await user.click(screen.getByRole("button", { name: "Disconnetti gli altri dispositivi" }));
    expect(await screen.findByText("Gli altri dispositivi sono stati disconnessi.")).toBeInTheDocument();
    expect([...server.state.access.keys()]).toEqual(["access-test"]);
  });

  it("a failure is reported", async () => {
    const { server, user } = await open();
    server.override(http.delete("*/api/v1/me/sessions/others", () => problem("INTERNAL")));
    await user.click(screen.getByRole("button", { name: "Disconnetti gli altri dispositivi" }));
    expect(await screen.findByText("Si è verificato un errore. Riprova fra poco.")).toBeInTheDocument();
  });
});

describe("account deletion", () => {
  async function confirm(user: Awaited<ReturnType<typeof open>>["user"], password: string) {
    await user.click(screen.getByRole("button", { name: "Elimina l'account" }));
    const dialog = await screen.findByRole("alertdialog", { name: "Vuoi eliminare l'account?" });
    expect(dialog).toHaveAccessibleDescription(/preferiti.+Non potrai recuperarli/);
    await user.type(within(dialog).getByLabelText("Password"), password);
    await user.click(within(dialog).getByRole("button", { name: "Elimina per sempre" }));
    return dialog;
  }

  it("leaves the page as a guest, with no personal data in memory", async () => {
    const { server, user } = await open();
    await waitFor(() => expect(client.getQueriesData({ queryKey: queryKeys.savedLists("favorites") })[0]?.[1]).toBeDefined());
    // The requests already sent are personal data too.
    await rename(user, "Grace");
    await confirm(user, DEMO_PASSWORD);
    expect(await screen.findByText("Il tuo account è stato eliminato.")).toBeInTheDocument();
    expect(server.state.accounts.map(({ profile }) => profile.email)).not.toContain(DEMO_EMAIL);

    // Only to the home page: ProtectedPage must not lead to the login page, which would then come back to the settings.
    expect(navigation.router.replace.mock.calls.map(([href]) => href)).toEqual(["/it"]);
    expect(await screen.findByRole("button", { name: "Lingua e tema" })).toBeInTheDocument();
    expect(screen.queryByRole("heading", { name: "Impostazioni" })).toBeNull();

    expect(client.getQueryData(queryKeys.session)).toBeNull();
    const cached = JSON.stringify([
      client.getQueriesData({}),
      client.getMutationCache().getAll().map(({ state }) => state),
    ]);
    for (const personal of [DEMO_EMAIL, DEMO_PASSWORD, "Grace", "27205"]) expect(cached).not.toContain(personal);
  });

  it("with a wrong password nothing is lost and the session stays open", async () => {
    const { server, user } = await open();
    const dialog = await confirm(user, "not-the-password");
    await waitFor(() =>
      expect(within(dialog).getByLabelText("Password")).toHaveAccessibleDescription("La password non è corretta. Controllala e riprova."),
    );
    expect(server.state.accounts[0]?.profile.email).toBe(DEMO_EMAIL);
    expect(server.sentTo("POST", "/auth/refresh")).toHaveLength(0);
    expect(client.getQueryData(queryKeys.session)).toMatchObject({ email: DEMO_EMAIL });
    expect(navigation.router.replace).not.toHaveBeenCalled();
  });

  it("cannot be called off once it has been sent", async () => {
    const { server, user } = await open();
    const release = hold(server, "post", "/me/deletion", () => problem("BAD_CREDENTIALS"));
    const dialog = await confirm(user, "not-the-password");
    const cancel = within(dialog).getByRole("button", { name: "Annulla" });
    await waitFor(() => expect(cancel).toHaveAttribute("aria-disabled", "true"));
    await user.keyboard("{Escape}");
    expect(dialog).toHaveAttribute("data-state", "open");

    release();
    await waitFor(() => expect(cancel).toHaveAttribute("aria-disabled", "false"));
    await expectNoPasswordInMemory("not-the-password");
    await user.click(cancel);
    await waitFor(() => expect(screen.queryByRole("alertdialog")).toBeNull());
  });

  it("with too many attempts it says how long to wait", async () => {
    const { server, user } = await open();
    server.override(http.post("*/api/v1/me/deletion", tooManyAttempts));
    const dialog = await confirm(user, DEMO_PASSWORD);
    await waitFor(() =>
      expect(within(dialog).getByLabelText("Password")).toHaveAccessibleDescription("Troppi tentativi. Riprova fra 45 secondi."),
    );
  });

  it("can be called off, and the typed password is forgotten", async () => {
    const { server, user } = await open();
    await user.click(screen.getByRole("button", { name: "Elimina l'account" }));
    await user.type(within(await screen.findByRole("alertdialog")).getByLabelText("Password"), DEMO_PASSWORD);
    await user.click(screen.getByRole("button", { name: "Annulla" }));
    await waitFor(() => expect(screen.queryByRole("alertdialog")).toBeNull());
    await user.click(screen.getByRole("button", { name: "Elimina l'account" }));
    expect(within(await screen.findByRole("alertdialog")).getByLabelText("Password")).toHaveValue("");
    expect(server.sentTo("POST", "/me/deletion")).toHaveLength(0);
  });

  it.each([ADMIN_EMAIL, SUPERADMIN_EMAIL])("is not offered to administrators (%s)", async (as) => {
    await open({ as });
    expect(screen.getByRole("heading", { name: "Altri dispositivi" })).toBeInTheDocument();
    expect(screen.queryByRole("heading", { name: "Elimina l'account" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Elimina l'account" })).toBeNull();
  });
});
