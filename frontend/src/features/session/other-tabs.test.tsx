import { screen, waitFor } from "@testing-library/react";
import { http } from "msw/http";
import { afterEach, describe, expect, it, vi } from "vitest";
import { AccountMenu, LoginLink } from "@/components/layout/account-menu";
import { GuestOnly } from "@/features/account/guest-only";
import { LoginForm } from "@/features/account/login-form";
import { SignupForm } from "@/features/account/signup-form";
import { api, csrf } from "@/lib/api/browser";
import * as navigate from "@/lib/hard-navigate";
import { ADMIN_EMAIL, ADMIN_PASSWORD, DEMO_EMAIL, DEMO_PASSWORD } from "@/mocks/accounts";
import { problem } from "@/mocks/handlers";
import { mockApi } from "@/test/api";
import { navigation } from "@/test/navigation";
import { renderApp } from "@/test/render";

/** What another tab of the same browser sees. */
const otherTab = new BroadcastChannel("ciolaflix-session-end");
const received = vi.fn();
otherTab.onmessage = received;
afterEach(() => received.mockClear());

it("the logout tells the other tabs, and this one does not hear itself", async () => {
  mockApi({ signedIn: true });
  const reload = vi.spyOn(navigate, "reloadPage").mockReturnValue();
  const leave = vi.spyOn(navigate, "hardNavigate").mockReturnValue();
  const { user } = renderApp(<AccountMenu />);
  await user.click(await screen.findByRole("button", { name: "DU, account di Demo" }));
  await user.click(await screen.findByRole("menuitem", { name: "Esci" }));
  await waitFor(() => expect(received).toHaveBeenCalledTimes(1));
  expect(leave).toHaveBeenCalledWith("/it");
  expect(reload).not.toHaveBeenCalled();
});

it("a session that turns out to be over tells them too", async () => {
  const server = mockApi({ signedIn: true });
  renderApp(<AccountMenu />);
  await screen.findByRole("button", { name: "DU, account di Demo" });
  server.state.access.clear();
  server.state.refresh.clear();
  await api.GET("/me/library/status");
  await waitFor(() => expect(received).toHaveBeenCalledTimes(1));
});

it.each([
  ["whoever shows a user loads the page again", true, 1],
  ["a guest stays where they are", false, 0],
])("when the session ends elsewhere, %s", async (_name, signedIn, times) => {
  mockApi({ signedIn });
  const reload = vi.spyOn(navigate, "reloadPage").mockReturnValue();
  renderApp(<AccountMenu />);
  await screen.findByRole("button", { name: signedIn ? "DU, account di Demo" : "Lingua e tema" });
  otherTab.postMessage(null);
  await new Promise((resolve) => setTimeout(resolve, 50));
  expect(reload).toHaveBeenCalledTimes(times);
});

it("a browser that refuses the channel stops nothing", async () => {
  vi.resetModules();
  vi.stubGlobal("BroadcastChannel", function refuse() {
    throw new DOMException("The operation is insecure.", "SecurityError");
  });
  const { announceSessionEnd, onSessionEndElsewhere } = await import("./other-tabs");
  const stop = onSessionEndElsewhere(() => {});
  announceSessionEnd();
  stop();
});

describe("whoever logs in from a tab that still shows a guest", () => {
  const FORMS = {
    login: { form: <LoginForm />, fields: { Email: DEMO_EMAIL, Password: DEMO_PASSWORD }, button: "Accedi" },
    "sign-up": {
      form: <SignupForm />,
      fields: { Nome: "Ada", Cognome: "Example", Email: "ada@example.com", Password: "long-password" },
      button: "Crea account",
    },
  };

  /** The page knows that nobody has logged in, until `meanwhile`. */
  async function send(name: keyof typeof FORMS, meanwhile: () => unknown) {
    const { form, fields, button } = FORMS[name];
    const { user } = renderApp(
      <>
        <LoginLink />
        <GuestOnly>{form}</GuestOnly>
      </>,
    );
    await screen.findByRole("link", { name: "Accedi" });
    await meanwhile();
    for (const [label, value] of Object.entries(fields)) await user.type(screen.getByLabelText(label), value);
    await user.click(screen.getByRole("button", { name: button }));
  }

  it.each(["login", "sign-up"] as const)("does not replace the session of another tab with a %s, and reads whose it is", async (name) => {
    const server = mockApi();
    const body = { email: ADMIN_EMAIL, password: ADMIN_PASSWORD, rememberMe: false };
    await send(name, () => api.POST("/auth/login", { body, params: csrf }));
    expect(await screen.findByText(`In questo browser è già aperta la sessione di ${ADMIN_EMAIL}.`)).toBeInTheDocument();
    expect(navigation.router.replace).toHaveBeenCalledWith("/it");
    expect(server.sentTo("POST", "/auth/login")).toHaveLength(1);
    expect(server.sentTo("POST", "/auth/signup")).toEqual([]);
  });

  it.each(["login", "sign-up"] as const)("gets in with a %s even if the server cannot say who is there", async (name) => {
    const server = mockApi();
    await send(name, () => server.override(http.get("*/api/v1/me", () => problem("INTERNAL"))));
    await waitFor(() => expect(navigation.router.replace).toHaveBeenCalledWith("/it"));
  });
});
