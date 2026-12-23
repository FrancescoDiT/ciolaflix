import { screen, waitFor } from "@testing-library/react";
import { http } from "msw/http";
import { afterEach, describe, expect, it, vi } from "vitest";
import { LoginLink } from "@/components/layout/account-menu";
import { LibraryButton } from "@/components/media/library-buttons";
import { AuthReason } from "@/features/account/auth-reason";
import { GuestOnly } from "@/features/account/guest-only";
import { LoginForm } from "@/features/account/login-form";
import { SignupForm } from "@/features/account/signup-form";
import { SwitchAuthLink } from "@/features/account/switch-auth-link";
import { api, csrf } from "@/lib/api/browser";
import { ADMIN_EMAIL, ADMIN_PASSWORD, DEMO_EMAIL, DEMO_PASSWORD } from "@/mocks/accounts";
import { problem } from "@/mocks/handlers";
import { mockApi } from "@/test/api";
import { goTo, navigation } from "@/test/navigation";
import { renderApp } from "@/test/render";

const MATRIX = { mediaType: "movie", tmdbId: 603 } as const;
const ORDINARY = "Accedi per ritrovare le tue liste.";

/** Moves the address too: whether the person is still logging in is read there. */
const visit = (url: string) => {
  window.history.replaceState(null, "", url);
  goTo(url);
};
afterEach(() => {
  window.history.replaceState(null, "", "/");
  vi.restoreAllMocks();
});

/** A guest presses a button of The Matrix. Returns the address they are sent to. */
async function press(list: "favorites" | "watchlist", name: string) {
  visit("/it/movies/603");
  const { user, unmount } = renderApp(<LibraryButton list={list} media={{ ...MATRIX, title: "Matrix" }} />);
  await user.click(screen.getByRole("button", { name }));
  await waitFor(() => expect(navigation.router.push).toHaveBeenCalled());
  unmount();
  return String(navigation.router.push.mock.calls[0]?.[0]);
}
const pressHeart = () => press("favorites", "Aggiungi Matrix ai preferiti");

function openLogin(url: string) {
  visit(url);
  return renderApp(
    <GuestOnly>
      <p data-testid="reason">
        <AuthReason page="login">{ORDINARY}</AuthReason>
      </p>
      <LoginForm />
      <SwitchAuthLink to="/signup">Registrati</SwitchAuthLink>
    </GuestOnly>,
  );
}

function openSignup(url: string) {
  visit(url);
  return renderApp(
    <GuestOnly>
      <p data-testid="reason">
        <AuthReason page="signup">Crea un account.</AuthReason>
      </p>
      <SignupForm />
    </GuestOnly>,
  );
}

async function login(user: ReturnType<typeof renderApp>["user"]) {
  await user.type(screen.getByLabelText("Email"), DEMO_EMAIL);
  await user.type(screen.getByLabelText("Password"), DEMO_PASSWORD);
  await user.click(screen.getByRole("button", { name: "Accedi" }));
  await waitFor(() => expect(navigation.router.replace).toHaveBeenCalled());
}

const saves = (server: ReturnType<typeof mockApi>) => server.sent.filter(({ method }) => method === "PUT").map(({ path }) => path);

describe("a guest who presses the heart", () => {
  it("reads why they have to log in, and finds the title saved on the page they came from", async () => {
    const server = mockApi();
    const { user } = openLogin(await pressHeart());
    expect(screen.getByTestId("reason")).toHaveTextContent("Accedi per salvare Matrix nei preferiti.");

    await login(user);
    expect(server.state.accounts[0]?.favorites).toContainEqual(MATRIX);
    expect(navigation.router.replace.mock.calls[0]?.[0]).toBe("/it/movies/603");
    expect(await screen.findByText("Matrix è nei tuoi preferiti.")).toBeInTheDocument();
  });

  it("keeps the reason when they sign up instead", async () => {
    const server = mockApi();
    const page = openLogin(await pressHeart());
    const signup = page.getByRole("link", { name: "Registrati" }).getAttribute("href") ?? "";
    visit(signup);
    page.unmount();

    const { user } = openSignup(signup);
    expect(screen.getByTestId("reason")).toHaveTextContent("Registrati per salvare Matrix nei preferiti.");
    await user.type(screen.getByLabelText("Nome"), "Ada");
    await user.type(screen.getByLabelText("Cognome"), "Example");
    await user.type(screen.getByLabelText("Email"), "ada@example.com");
    await user.type(screen.getByLabelText("Password"), "long-password");
    await user.click(screen.getByRole("button", { name: "Crea account" }));
    await waitFor(() => expect(server.state.accounts[2]?.favorites).toEqual([MATRIX]));
    expect(await screen.findByText("Matrix è nei tuoi preferiti.")).toBeInTheDocument();
  });

  it("is logged in even if the title cannot be saved, and is told so", async () => {
    const server = mockApi();
    server.override(http.put("*/api/v1/me/favorites/:mediaType/:tmdbId", () => problem("INTERNAL")));
    const { user } = openLogin(await pressHeart());
    await login(user);
    expect(await screen.findByText("Non è stato possibile salvare Matrix. Riprova.")).toBeInTheDocument();
  });

  it("finds it saved however long the login takes, because the page still says so", async () => {
    const server = mockApi();
    const { user } = openLogin(await pressHeart());
    const now = Date.now();
    vi.spyOn(Date, "now").mockReturnValue(now + 60 * 60_000);
    await login(user);
    expect(server.state.accounts[0]?.favorites).toContainEqual(MATRIX);
  });

  it("does not save it into the account of whoever has logged in from another tab meanwhile", async () => {
    const server = mockApi();
    const { user } = openLogin(await pressHeart());
    await waitFor(() => expect(server.sentTo("POST", "/auth/refresh")).toHaveLength(2));
    await api.POST("/auth/login", { body: { email: ADMIN_EMAIL, password: ADMIN_PASSWORD, rememberMe: false }, params: csrf });
    await login(user);
    expect(navigation.router.replace.mock.calls[0]?.[0]).toBe("/it/movies/603");
    expect(await screen.findByText(`In questo browser è già aperta la sessione di ${ADMIN_EMAIL}.`)).toBeInTheDocument();
    expect(saves(server)).toEqual([]);
  });

  it("keeps the title out of the address", async () => {
    mockApi();
    expect(await pressHeart()).toBe("/it/login?next=%2Fmovies%2F603");
  });
});

it("the bookmark saves to the other list", async () => {
  const server = mockApi();
  const { user } = openLogin(await press("watchlist", "Aggiungi Matrix alla lista da vedere"));
  expect(screen.getByTestId("reason")).toHaveTextContent("Accedi per salvare Matrix nella lista da vedere.");
  await login(user);
  expect(server.state.accounts[0]?.watchlist).toContainEqual(MATRIX);
});

describe("the intention is forgotten", () => {
  it("once it has been used", async () => {
    const server = mockApi();
    const first = openLogin(await pressHeart());
    await login(first.user);
    first.unmount();
    server.httpOnly.clear();
    navigation.router.replace.mockReset();

    const { user } = openLogin("/it/login?next=%2Fmovies%2F603");
    expect(screen.getByTestId("reason")).toHaveTextContent(ORDINARY);
    await login(user);
    expect(saves(server)).toHaveLength(1);
  });

  it("when the login is for another page", async () => {
    const server = mockApi();
    await pressHeart();
    const { user } = openLogin("/it/login?next=%2Fsettings");
    expect(screen.getByTestId("reason")).toHaveTextContent(ORDINARY);
    await login(user);
    expect(saves(server)).toEqual([]);
  });

  it("when they are seen on any other page without having logged in", async () => {
    mockApi();
    const url = await pressHeart();
    // The bar of the login page changes nothing.
    visit(url);
    renderApp(<LoginLink />).unmount();
    const page = openLogin(url);
    expect(screen.getByTestId("reason")).toHaveTextContent("Matrix");
    page.unmount();

    visit("/it/movies/603");
    renderApp(<LoginLink />).unmount();
    openLogin(url);
    expect(screen.getByTestId("reason")).toHaveTextContent(ORDINARY);
  });
});
