import { expect, request as api, test as base, type Page } from "@playwright/test";

const PASSWORD = "test-e2e-password";
const NEW_PASSWORD = "another-e2e-password";
/** Created by the backend at startup, see e2e/run.sh. */
const SUPERADMIN = { email: process.env.ADMIN_EMAIL!, password: process.env.ADMIN_PASSWORD! };
/** Longer than the access token lifetime set in e2e/compose.yaml. */
const ACCESS_EXPIRY_MS = 6_000;

const test = base.extend<{ pageErrors: string[] }>({
  pageErrors: [
    async ({ page }, provide) => {
      const errors: string[] = [];
      page.on("pageerror", (error) => errors.push(String(error)));
      await provide(errors);
      expect(errors).toEqual([]);
    },
    { auto: true },
  ],
});

const newEmail = () => `e2e-${crypto.randomUUID()}@example.com`;

/** There is no sign-up: the superadmin creates the accounts of the tests. */
async function createUser() {
  const context = await api.newContext({ baseURL: process.env.BASE_URL });
  const post = async (path: string, data: object) => {
    await context.get("/api/v1/auth/csrf");
    const { cookies } = await context.storageState();
    const token = cookies.find(({ name }) => name === "XSRF-TOKEN")?.value ?? "";
    return (await context.post(`/api/v1${path}`, { headers: { "X-XSRF-TOKEN": token }, data })).status();
  };
  const email = newEmail();
  expect(await post("/auth/login", { ...SUPERADMIN, rememberMe: false })).toBe(200);
  expect(await post("/admin/users", { email, password: PASSWORD, firstName: "Ada", lastName: "Example", preferredLocale: "it" })).toBe(201);
  await context.dispose();
  return email;
}

async function signInAsNewUser(page: Page, next = "/") {
  const email = await createUser();
  await signIn(page, email, PASSWORD, next);
  return email;
}

async function signIn(page: Page, email: string, password: string, next = "/") {
  await page.goto(`/it/login?next=${encodeURIComponent(next)}`);
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password", { exact: true }).fill(password);
  await page.locator("main").getByRole("button", { name: "Accedi" }).click();
  await expect(page).not.toHaveURL(/login/);
}

/** Clicks and waits for the server to save: an optimistic interface changes earlier. */
async function toggle(page: Page, name: string) {
  const saved = page.waitForResponse((r) => r.request().method() !== "GET" && /\/me\/(favorites|watchlist)\//.test(r.url()) && r.status() !== 401);
  await page.getByRole("button", { name }).first().click();
  expect((await saved).status()).toBe(204);
}

test("login, favourite, reload and logout", async ({ page }) => {
  const email = await signInAsNewUser(page, "/movies/603");
  await toggle(page, "Aggiungi Matrix ai preferiti");
  await page.reload();
  await expect(page.getByRole("button", { name: "Togli Matrix dai preferiti" }).first()).toBeVisible();
  // The TV show with the same number is not a favourite
  await page.goto("/it/tv/603");
  await expect(page.getByRole("button", { name: "Aggiungi Serie seicentotre ai preferiti" }).first()).toBeVisible();

  await page.goto("/it/profile");
  await expect(page.locator("main").getByRole("link", { name: "Matrix" })).toBeVisible();
  await page.getByRole("button", { name: /account di Ada/ }).click();
  await Promise.all([page.waitForEvent("load"), page.getByRole("menuitem", { name: "Esci" }).click()]);
  await page.goto("/it/profile");
  await expect(page).toHaveURL(/\/it\/login\?next=/);

  await signIn(page, email, PASSWORD, "/profile");
  await expect(page.locator("main").getByRole("link", { name: "Matrix" })).toBeVisible();
});

test("the session renews itself when the access token expires", async ({ page }) => {
  await signInAsNewUser(page, "/movies/603");
  await expect(page.getByRole("button", { name: /account di Ada/ })).toBeVisible();
  await page.waitForTimeout(ACCESS_EXPIRY_MS);
  expect((await page.request.get("/api/v1/me")).status()).toBe(401);

  const refreshed = page.waitForResponse((r) => r.url().endsWith("/auth/refresh"));
  await toggle(page, "Aggiungi Matrix alla lista da vedere");
  expect((await refreshed).status()).toBe(204);
  await page.waitForTimeout(ACCESS_EXPIRY_MS);
  await page.goto("/it/profile");
  await expect(page.getByRole("heading", { name: /Ada/ })).toBeVisible();
});

test("the language changes texts and catalogue and is saved in the account", async ({ page, browser }) => {
  const email = await signInAsNewUser(page, "/movies/155");
  await expect(page.getByRole("heading", { level: 1, name: "Il cavaliere oscuro" })).toBeVisible();
  // No Italian overview: the English one is used
  await expect(page.getByText("Batman faces the Joker.").first()).toBeVisible();
  const saved = page.waitForResponse((r) => r.request().method() === "PATCH" && r.status() !== 401);
  await page.getByRole("button", { name: /account di Ada/ }).click();
  await page.getByRole("menuitemradio", { name: "English" }).click();
  await expect(page).toHaveURL(/\/en\/movies\/155$/);
  await expect(page.getByRole("heading", { level: 1, name: "The Dark Knight" })).toBeVisible();
  expect((await saved).status()).toBe(200);

  // Another device, where no language has been chosen
  const context = await browser.newContext({ locale: "it-IT", baseURL: process.env.BASE_URL });
  const otherDevice = await context.newPage();
  await signIn(otherDevice, email, PASSWORD);
  await expect(otherDevice).toHaveURL(/\/en$/);
  await context.close();
});

test("the first visit follows the browser language", async ({ browser }) => {
  for (const [locale, path] of [["en-GB", "/en"], ["it-IT", "/it"], ["fr-FR", "/it"]] as const) {
    const context = await browser.newContext({ locale, baseURL: process.env.BASE_URL });
    const page = await context.newPage();
    await page.goto("/");
    expect(new URL(page.url()).pathname, locale).toBe(`${path}/login`);
    await context.close();
  }
});

test("without an external player a title says that it is not available yet", async ({ page }) => {
  await signInAsNewUser(page);
  await page.goto("/it/tv/1396?season=1&episode=2");
  await expect(page.getByRole("heading", { name: "Non ancora disponibile" })).toBeVisible();
});

test("a new password closes the other devices, a deleted account can no longer log in", async ({ page, browser }) => {
  const email = await signInAsNewUser(page, "/settings");
  const context = await browser.newContext({ locale: "it-IT", baseURL: process.env.BASE_URL });
  const otherDevice = await context.newPage();
  await signIn(otherDevice, email, PASSWORD, "/profile");
  await expect(otherDevice).toHaveURL(/\/it\/profile$/);

  await page.getByLabel("Password attuale", { exact: true }).fill(PASSWORD);
  await page.getByLabel("Nuova password", { exact: true }).fill(NEW_PASSWORD);
  await page.getByRole("button", { name: "Cambia password" }).click();
  await expect(page.getByText("Password cambiata.")).toBeVisible();
  await otherDevice.reload();
  await expect(otherDevice).toHaveURL(/\/it\/login\?next=/);

  const otherTab = await page.context().newPage();
  await otherTab.goto("/it/movies/603");
  await expect(otherTab.getByRole("button", { name: /account di Ada/ })).toBeVisible();
  await page.getByRole("button", { name: "Elimina l'account" }).click();
  await page.getByRole("alertdialog").getByLabel("Password", { exact: true }).fill(NEW_PASSWORD);
  await page.getByRole("button", { name: "Elimina per sempre" }).click();
  await expect(page.getByText("Il tuo account è stato eliminato.")).toBeVisible();
  await expect(page).toHaveURL(/\/it\/login$/);
  await expect(otherTab).toHaveURL(/\/it\/login\?next=/);

  await otherDevice.getByLabel("Email").fill(email);
  await otherDevice.getByLabel("Password", { exact: true }).fill(NEW_PASSWORD);
  await otherDevice.locator("main").getByRole("button", { name: "Accedi" }).click();
  await expect(otherDevice.getByText("Email o password non corrette.")).toBeVisible();
  await context.close();
});

test("search finds titles and ignores people", async ({ page }) => {
  await signInAsNewUser(page, "/search?q=matrix");
  await expect(page.locator("main").getByRole("link", { name: "Matrix" })).toBeVisible();
  await expect(page.locator("main")).not.toContainText("Keanu Reeves");
});

test("only an administrator sees the users", async ({ page }) => {
  await page.goto("/it/admin/users");
  await expect(page).toHaveURL(/\/it\/login\?next=/);
  expect((await page.request.get("/api/v1/admin/users")).status()).toBe(401);

  const email = await signInAsNewUser(page, "/admin/users");
  await expect(page.getByRole("heading", { level: 1, name: "Accesso riservato" })).toBeVisible();
  await expect(page.locator("main")).not.toContainText("@example.com");
  expect((await page.request.get("/api/v1/admin/users")).status()).toBe(403);

  await page.goto("about:blank");
  await page.context().clearCookies();
  await signIn(page, SUPERADMIN.email, SUPERADMIN.password, "/admin/users");
  await expect(page.getByRole("table")).toContainText("@example.com");
  await page.waitForTimeout(ACCESS_EXPIRY_MS);
  await page.goto(`/it/admin/users?q=${email}`);
  await expect(page.getByRole("table")).toContainText(email);
});

test("the superadmin creates an administrator, who creates a user and closes their access with a new password", async ({ page, browser }) => {
  const admin = newEmail();
  const user = newEmail();
  const create = async (firstName: string, email: string, role?: string) => {
    await page.getByRole("button", { name: "Nuovo utente" }).click();
    const dialog = page.getByRole("dialog", { name: "Nuovo utente" });
    await dialog.getByLabel("Nome", { exact: true }).fill(firstName);
    await dialog.getByLabel("Cognome").fill("Example");
    await dialog.getByLabel("Email").fill(email);
    await dialog.getByLabel("Password", { exact: true }).fill(PASSWORD);
    await expect(dialog.getByRole("combobox", { name: "Ruolo" })).toHaveCount(role ? 1 : 0);
    if (role) {
      await dialog.getByRole("combobox", { name: "Ruolo" }).click();
      await page.getByRole("option", { name: role }).click();
    }
    await dialog.getByRole("button", { name: "Crea account" }).click();
    await expect(page.getByText(`Account di ${firstName} Example creato.`)).toBeVisible();
  };
  const row = (email: string) => page.getByRole("row").filter({ hasText: email });

  await signIn(page, SUPERADMIN.email, SUPERADMIN.password, "/admin/users");
  await create("Grace", admin, "Amministratore");
  await page.getByRole("button", { name: /account di/ }).click();
  await Promise.all([page.waitForEvent("load"), page.getByRole("menuitem", { name: "Esci" }).click()]);

  await signIn(page, admin, PASSWORD, "/admin/users");
  await create("Ada", user);
  await page.goto(`/it/admin/users?q=${admin}`);
  await expect(row(admin)).toContainText("Amministratore");
  await expect(row(admin).getByRole("button")).toHaveCount(0);

  const context = await browser.newContext({ locale: "it-IT", baseURL: process.env.BASE_URL });
  const device = await context.newPage();
  await signIn(device, user, PASSWORD, "/movies/603");
  await expect(device.getByRole("heading", { level: 1, name: "Matrix" })).toBeVisible();

  await page.goto(`/it/admin/users?q=${user}`);
  await row(user).getByRole("button", { name: "Azioni per Ada Example" }).click();
  await page.getByRole("menuitem", { name: "Nuova password" }).click();
  await page.getByRole("dialog").getByLabel("Password", { exact: true }).fill(NEW_PASSWORD);
  await page.getByRole("dialog").getByRole("button", { name: "Cambia password" }).click();
  await expect(page.getByText("Password di Ada Example cambiata.")).toBeVisible();

  await device.reload();
  await expect(device).toHaveURL(/\/it\/login\?next=%2Fmovies%2F603$/);
  await expect(device.getByLabel("Email")).toBeVisible();
  await signIn(device, user, NEW_PASSWORD, "/movies/603");
  await expect(device.getByRole("heading", { level: 1, name: "Matrix" })).toBeVisible();
  await context.close();
});

test("without a session only the login page and its files are reachable", async ({ page, request }) => {
  for (const path of ["/it", "/it/movies", "/it/movies/603", "/it/signup", "/it/x.y", "/actuator/health"]) {
    await page.goto(path);
    expect(new URL(page.url()).pathname, path).toBe("/it/login");
  }
  await expect(page.getByLabel("Email")).toBeVisible();
  for (const path of ["/catalog/trending", "/catalog/movies/603", "/me", "/admin/users"]) {
    expect((await request.get(`/api/v1${path}`)).status(), path).toBe(401);
  }
  expect((await request.get("/api/actuator/health")).status()).toBe(404);
  expect((await request.post("/api/v1/auth/logout")).status()).toBe(403);
});

test("the cookies of the session are out of the reach of the page", async ({ page }) => {
  await signInAsNewUser(page);
  const cookies = await page.context().cookies();
  for (const name of ["ciolaflix_access", "ciolaflix_refresh"]) {
    expect(cookies.find((cookie) => cookie.name === name)?.httpOnly, name).toBe(true);
  }
});
