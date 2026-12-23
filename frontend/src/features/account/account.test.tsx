import { readFileSync } from "node:fs";
import { screen, waitFor } from "@testing-library/react";
import { http } from "msw/http";
import { describe, expect, it, vi } from "vitest";
import { parse } from "yaml";
import { DEMO_EMAIL, DEMO_PASSWORD } from "@/mocks/accounts";
import { problem } from "@/mocks/handlers";
import { mockApi } from "@/test/api";
import { goTo, navigation } from "@/test/navigation";
import { renderApp } from "@/test/render";
import { GuestOnly } from "./guest-only";
import { LoginForm } from "./login-form";
import { loginSchema, profileSchema, signupSchema } from "./schemas";
import { SettingsView } from "./settings-view";
import { SignupForm } from "./signup-form";

type User = ReturnType<typeof renderApp>["user"];

const login = () =>
  renderApp(
    <GuestOnly>
      <LoginForm />
    </GuestOnly>,
  );

async function submitLogin(user: User, email: string, password: string) {
  await user.type(screen.getByLabelText("Email"), email);
  await user.type(screen.getByLabelText("Password"), password);
  await user.click(screen.getByRole("button", { name: "Accedi" }));
}

async function submitSignup(user: User, email: string, password = "long-password") {
  await user.type(screen.getByLabelText("Nome"), "Ada");
  await user.type(screen.getByLabelText("Cognome"), "Example");
  await user.type(screen.getByLabelText("Email"), email);
  await user.type(screen.getByLabelText("Password"), password);
  await user.click(screen.getByRole("button", { name: "Crea account" }));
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

  it("a slow initial check does not close the session just opened", async () => {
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
    await submitLogin(user, DEMO_EMAIL, DEMO_PASSWORD);
    expect(server.sentTo("POST", "/auth/login")).toHaveLength(0);
    release();
    await waitFor(() => expect(navigation.router.replace).toHaveBeenCalled());
    // With the session open the login form is gone, and must not come back.
    expect(screen.queryByLabelText("Email")).toBeNull();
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

describe("sign-up", () => {
  it("creates the account with the page's language", async () => {
    const server = mockApi();
    const { user } = renderApp(<SignupForm />);
    await submitSignup(user, "ada@example.com");
    await waitFor(() => expect(server.state.accounts).toHaveLength(3));
    expect(server.state.accounts[2]?.profile).toMatchObject({ firstName: "Ada", preferredLocale: "it" });
  });

  it("shows on the field that the email is already in use", async () => {
    mockApi();
    const { user } = renderApp(<SignupForm />);
    await submitSignup(user, DEMO_EMAIL);
    await waitFor(() =>
      expect(screen.getByLabelText("Email")).toHaveAccessibleDescription("Esiste già un account con questa email."),
    );
  });

  it("rejects a short password", async () => {
    const server = mockApi();
    const { user } = renderApp(<SignupForm />);
    await submitSignup(user, "ada@example.com", "short");
    expect(await screen.findByText("La password deve avere almeno 8 caratteri.")).toBeInTheDocument();
    expect(server.sentTo("POST", "/auth/signup")).toHaveLength(0);
  });
});

it("settings send only what has changed", async () => {
  const server = mockApi({ signedIn: true });
  goTo("/it/settings");
  const { user } = renderApp(<SettingsView />);
  const name = await screen.findByLabelText("Nome");
  await user.clear(name);
  await user.type(name, "Ada");
  await user.click(screen.getByRole("button", { name: "Salva le modifiche" }));
  expect(await screen.findByText("Modifiche salvate.")).toBeInTheDocument();
  expect(JSON.parse(server.sentTo("PATCH", "/me")[0]?.body ?? "")).toEqual({ firstName: "Ada" });
});

it("a guest who opens the settings goes to the login page and then returns", async () => {
  mockApi();
  goTo("/it/settings");
  renderApp(<SettingsView />);
  await waitFor(() => expect(navigation.router.replace).toHaveBeenCalled());
  expect(navigation.router.replace.mock.calls[0]?.[0]).toBe("/it/login?next=%2Fsettings");
});

describe("consistency with the contract", () => {
  type Property = { minLength?: number; maxLength?: number };
  type Contract = { components: { schemas: Record<string, { required?: string[]; properties: Record<string, Property> }> } };
  const contract = parse(readFileSync("../contracts/openapi.yaml", "utf8")) as Contract;
  const translate = vi.fn((key: string) => key) as unknown as Parameters<typeof loginSchema>[0];
  const valid = { email: "ada@example.com", password: "long-password", firstName: "Ada", lastName: "Example", rememberMe: false };
  const emailOf = (length: number) => {
    const domain = `${"d".repeat(60)}.${"e".repeat(60)}.${"f".repeat(60)}.com`;
    return `${"a".repeat(length - domain.length - 1)}@${domain}`;
  };

  it.each([
    ["SignupRequest", signupSchema(translate), ["email", "password", "firstName", "lastName"]],
    ["LoginRequest", loginSchema(translate), ["email", "password"]],
    ["UpdateProfileRequest", profileSchema(translate), ["firstName", "lastName"]],
  ] as const)("%s has the same limits", (name, schema, fields) => {
    const accepts = (field: string, value: string) => schema.safeParse({ ...valid, [field]: value }).success;
    for (const field of fields) {
      const { minLength = 1, maxLength = 0 } = contract.components.schemas[name]?.properties[field] ?? {};
      const text = (length: number) => (field === "email" ? emailOf(length) : "a".repeat(length));
      expect(accepts(field, text(maxLength)), `${field}: ${maxLength}`).toBe(true);
      expect(accepts(field, text(maxLength + 1)), `${field}: ${maxLength + 1}`).toBe(false);
      expect(accepts(field, "a".repeat(minLength - 1)), `${field}: ${minLength - 1}`).toBe(false);
      if (field !== "email") expect(accepts(field, text(minLength)), `${field}: ${minLength}`).toBe(true);
    }
  });

  it("the password limit is in bytes, not characters", () => {
    expect(signupSchema(translate).safeParse({ ...valid, password: "è".repeat(37) }).success).toBe(false);
  });
});
