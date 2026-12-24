import { readFileSync } from "node:fs";
import { screen, waitFor } from "@testing-library/react";
import { http } from "msw/http";
import { startTransition } from "react";
import { beforeEach, describe, expect, it, onTestFinished, vi } from "vitest";
import { parse } from "yaml";
import { AccountMenu } from "@/components/layout/account-menu";
import { reloadPage } from "@/lib/hard-navigate";
import { DEMO_EMAIL, DEMO_PASSWORD } from "@/mocks/accounts";
import { problem } from "@/mocks/handlers";
import { mockApi } from "@/test/api";
import { goTo, navigation } from "@/test/navigation";
import { goOffline } from "@/test/offline";
import { renderApp } from "@/test/render";
import { GuestOnly } from "./guest-only";
import { LoginForm } from "./login-form";
import { changePasswordSchema, createUserSchema, deleteAccountSchema, loginSchema, profileSchema, setPasswordSchema } from "./schemas";

vi.mock("@/lib/hard-navigate", () => ({ reloadPage: vi.fn() }));
beforeEach(() => {
  vi.mocked(reloadPage).mockClear();
  window.history.replaceState(null, "", "/");
});

type User = ReturnType<typeof renderApp>["user"];

const login = () =>
  renderApp(
    <GuestOnly>
      <LoginForm />
    </GuestOnly>,
  );

/** While the session is checked the form is in its place, but cannot be seen. */
const isFormShown = () => screen.getByLabelText("Email").closest(".invisible") === null;

async function submitLogin(user: User, email: string, password: string) {
  await user.type(screen.getByLabelText("Email"), email);
  await user.type(screen.getByLabelText("Password"), password);
  await user.click(screen.getByRole("button", { name: "Accedi" }));
}

describe("login", () => {
  it("reports empty fields without calling the server and focuses the first one", async () => {
    const server = mockApi();
    const { user } = login();
    await user.click(screen.getByRole("button", { name: "Accedi" }));
    expect(await screen.findAllByText("Campo obbligatorio.")).toHaveLength(2);
    expect(screen.getByLabelText("Email")).toHaveFocus();
    expect(screen.getByLabelText("Email")).toHaveAccessibleDescription("Campo obbligatorio.");
    expect(server.sentTo("POST", "/auth/login")).toHaveLength(0);
  });

  it("with wrong credentials it does not say which one is wrong", async () => {
    mockApi();
    const { user } = login();
    await submitLogin(user, DEMO_EMAIL, "wrong-password");
    expect(await screen.findByRole("alert")).toHaveTextContent("Email o password non corrette.");
  });

  it("with too many attempts it says how long to wait", async () => {
    mockApi();
    const { user } = login();
    await submitLogin(user, "limit@example.com", "anything");
    expect(await screen.findByRole("alert")).toHaveTextContent("Riprova fra 30 secondi.");
  });

  it.each([
    ["it", 1, "Riprova fra 1 secondo."],
    ["it", 90, "Riprova fra 90 secondi."],
    ["it", 91, "Riprova fra 2 minuti."],
    ["it", 892, "Riprova fra 15 minuti."],
    ["en", 892, "Try again in 15 minutes."],
  ] as const)("(%s) a wait of %i seconds reads: %s", async (locale, seconds, text) => {
    const server = mockApi();
    server.override(http.post("*/api/v1/auth/login", () => problem("RATE_LIMITED", undefined, { "Retry-After": String(seconds) })));
    const { user } = renderApp(<LoginForm />, { locale });
    await user.type(screen.getByLabelText("Email"), "limit@example.com");
    await user.type(screen.getByLabelText("Password"), "anything{Enter}");
    expect(await screen.findByRole("alert")).toHaveTextContent(text);
  });

  it("shows the form at the first failure of the check, which is not tried again and again when the server is not there", async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    const server = mockApi();
    const { user } = login();
    // All the attempts of the page have failed by the time the form is sent.
    vi.stubGlobal("fetch", () => Promise.reject(new TypeError("Failed to fetch")));
    await vi.advanceTimersByTimeAsync(10_000);
    vi.useRealTimers();
    await submitLogin(user, DEMO_EMAIL, DEMO_PASSWORD);
    expect(await screen.findByRole("alert")).toHaveTextContent("Connessione non riuscita.");
    expect(server.sentTo("POST", "/auth/login")).toEqual([]);
  });

  it("returns to the requested page and leaves no personal data in the browser", async () => {
    const server = mockApi();
    goTo("/it/login?next=/movies/603%3Fplay%3D1");
    const { user } = login();
    await submitLogin(user, DEMO_EMAIL, DEMO_PASSWORD);
    await waitFor(() => expect(navigation.router.replace).toHaveBeenCalled());
    expect(navigation.router.replace.mock.calls[0]?.[0]).toBe("/it/movies/603?play=1");
    const stored = JSON.stringify([{ ...localStorage }, { ...sessionStorage }, document.cookie]);
    for (const secret of [DEMO_EMAIL, DEMO_PASSWORD, ...server.httpOnly.values()]) expect(stored).not.toContain(secret);
  });

  it("the form waits for the check of the session, and is gone once there is one", async () => {
    const server = mockApi();
    let release = () => {};
    const held = new Promise<void>((resolve) => (release = resolve));
    server.override(
      http.post("*/api/v1/auth/refresh", async () => {
        await held;
        return problem("UNAUTHENTICATED");
      }),
    );
    const { user } = login();
    await waitFor(() => expect(server.sentTo("POST", "/auth/refresh")).toHaveLength(1));
    expect(isFormShown()).toBe(false);
    release();
    await waitFor(() => expect(isFormShown()).toBe(true));
    await submitLogin(user, DEMO_EMAIL, DEMO_PASSWORD);
    await waitFor(() => expect(navigation.router.replace).toHaveBeenCalled());
    expect(screen.queryByLabelText("Email")).toBeNull();
  });

  it("whoever only has a session to renew goes back to the page without seeing the form", async () => {
    const server = mockApi({ signedIn: true });
    server.state.access.clear();
    goTo("/it/login?next=/movies/603%3Fplay%3D1");
    // The page is on its way, until the end of the test: React would hold back the transitions of the next ones.
    let arrive = () => {};
    const page = new Promise<void>((resolve) => (arrive = resolve));
    onTestFinished(() => arrive());
    navigation.router.replace.mockImplementation(() => startTransition(() => page));
    login();
    expect(isFormShown()).toBe(false);
    await waitFor(() => expect(navigation.router.replace).toHaveBeenCalled());
    expect(navigation.router.replace.mock.calls).toEqual([["/it/movies/603?play=1"]]);
    expect(screen.queryByLabelText("Email")).toBeNull();
    expect(reloadPage).not.toHaveBeenCalled();
  });

  it("when the router comes back here, because it remembers that the page led here, the page is loaded in full", async () => {
    mockApi({ signedIn: true });
    goTo("/en/login?next=/movies/603%3Fplay%3D1");
    login();
    const visited = window.history.length;
    await waitFor(() => expect(reloadPage).toHaveBeenCalled());
    expect(window.location.pathname + window.location.search).toBe("/it/movies/603?play=1");
    expect(window.history).toHaveLength(visited);
    expect(reloadPage).toHaveBeenCalledTimes(1);
    expect(navigation.router.replace).toHaveBeenCalledTimes(1);
  });

  it("a user still in memory is not enough to go back: the server has to answer first", async () => {
    const server = mockApi({ signedIn: true });
    const { rerender } = renderApp(<AccountMenu />);
    await screen.findByRole("button", { name: "DU, account di Demo" });
    server.state.access.clear();
    server.state.refresh.clear();
    rerender(
      <GuestOnly>
        <LoginForm />
      </GuestOnly>,
    );
    await waitFor(() => expect(isFormShown()).toBe(true));
    expect(navigation.router.replace).not.toHaveBeenCalled();
  });

  it("ignores a return to another site", async () => {
    mockApi();
    goTo("/it/login?next=https://evil.example.com");
    const { user } = login();
    await submitLogin(user, DEMO_EMAIL, DEMO_PASSWORD);
    await waitFor(() => expect(navigation.router.replace).toHaveBeenCalled());
    expect(navigation.router.replace.mock.calls[0]?.[0]).toBe("/it");
  });

  it("after login the language becomes the profile's", async () => {
    const server = mockApi();
    Object.assign(server.state.accounts[0]?.profile ?? {}, { preferredLocale: "en" });
    const { user } = login();
    await submitLogin(user, DEMO_EMAIL, DEMO_PASSWORD);
    await waitFor(() => expect(navigation.router.replace).toHaveBeenCalled());
    expect(navigation.router.replace.mock.calls[0]?.[0]).toBe("/en");
  });
});

it("offline the login says so, where it can be seen, and can be sent again", async () => {
  const server = mockApi();
  const { user } = renderApp(<LoginForm />);
  const showOnScreen = vi.spyOn(Element.prototype, "scrollIntoView");
  const goOnline = goOffline();
  await submitLogin(user, "ada@example.com", "long-password");
  const alert = await screen.findByRole("alert");
  expect(alert).toHaveTextContent("Connessione non riuscita. Controlla la rete e riprova.");
  expect(showOnScreen.mock.contexts).toContain(alert);
  expect(screen.getByRole("button", { name: "Accedi" })).toHaveAttribute("aria-disabled", "false");

  goOnline();
  await user.click(screen.getByRole("button", { name: "Accedi" }));
  expect(await screen.findByText("Email o password non corrette.")).toBeInTheDocument();
  expect(server.sentTo("POST", "/auth/login")).toHaveLength(1);
});

it("the password can be shown and hidden", async () => {
  mockApi();
  const { user } = login();
  const field = screen.getByLabelText("Password");
  const toggle = screen.getByRole("button", { name: "Mostra password" });
  await user.type(field, "secret");
  expect(field).toHaveAttribute("type", "password");
  expect(toggle).toHaveAttribute("aria-pressed", "false");
  await user.click(toggle);
  expect(field).toHaveAttribute("type", "text");
  expect(field).toHaveValue("secret");
  expect(toggle).toHaveAttribute("aria-pressed", "true");
  await user.click(toggle);
  expect(field).toHaveAttribute("type", "password");
});

describe("consistency with the contract", () => {
  type Property = { $ref?: string; minLength?: number; maxLength?: number };
  type Contract = {
    components: { schemas: Record<string, Property & { required?: string[]; properties?: Record<string, Property> }> };
  };
  const contract = parse(readFileSync("../contracts/openapi.yaml", "utf8")) as Contract;
  /** A property can point to a shared schema. */
  const resolve = (property: Property = {}) =>
    (property.$ref ? contract.components.schemas[property.$ref.split("/").at(-1) ?? ""] : property) ?? {};
  const translate = vi.fn((key: string) => key) as unknown as Parameters<typeof loginSchema>[0];
  const valid = {
    email: "ada@example.com",
    password: "long-password",
    currentPassword: "long-password",
    newPassword: "long-password",
    firstName: "Ada",
    lastName: "Example",
    rememberMe: false,
    role: "user",
  };
  const emailOf = (length: number) => {
    const domain = `${"d".repeat(60)}.${"e".repeat(60)}.${"f".repeat(60)}.com`;
    return `${"a".repeat(length - domain.length - 1)}@${domain}`;
  };

  it.each([
    ["CreateUserRequest", createUserSchema(translate), ["email", "password", "firstName", "lastName"]],
    ["UpdateUserRequest", profileSchema(translate), ["firstName", "lastName"]],
    ["SetPasswordRequest", setPasswordSchema(translate), ["password"]],
    ["LoginRequest", loginSchema(translate), ["email", "password"]],
    ["UpdateProfileRequest", profileSchema(translate), ["firstName", "lastName"]],
    ["ChangePasswordRequest", changePasswordSchema(translate), ["currentPassword", "newPassword"]],
    ["DeleteAccountRequest", deleteAccountSchema(translate), ["password"]],
  ] as const)("%s has the same limits", (name, schema, fields) => {
    const accepts = (field: string, value: string) => schema.safeParse({ ...valid, [field]: value }).success;
    for (const field of fields) {
      const { minLength = 1, maxLength = 0 } = resolve(contract.components.schemas[name]?.properties?.[field]);
      const text = (length: number) => (field === "email" ? emailOf(length) : "a".repeat(length));
      expect(accepts(field, text(maxLength)), `${field}: ${maxLength}`).toBe(true);
      expect(accepts(field, text(maxLength + 1)), `${field}: ${maxLength + 1}`).toBe(false);
      expect(accepts(field, "a".repeat(minLength - 1)), `${field}: ${minLength - 1}`).toBe(false);
      if (field !== "email") expect(accepts(field, text(minLength)), `${field}: ${minLength}`).toBe(true);
    }
  });

  it("an address without a dotted domain can log in, as for an administrator, but a new user cannot have one", () => {
    const values = { ...valid, email: "admin@localhost" };
    expect(loginSchema(translate).safeParse(values).success).toBe(true);
    expect(createUserSchema(translate).safeParse(values).success).toBe(false);
    expect(loginSchema(translate).safeParse({ ...valid, email: "admin" }).success).toBe(false);
  });

  it("the password limit is in bytes, not characters", () => {
    expect(createUserSchema(translate).safeParse({ ...valid, password: "è".repeat(37) }).success).toBe(false);
    expect(changePasswordSchema(translate).safeParse({ ...valid, newPassword: "è".repeat(37) }).success).toBe(false);
  });
});
