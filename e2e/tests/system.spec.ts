import { expect, test as base, type Page } from "@playwright/test";

const PASSWORD = "test-e2e-password";
const NEW_PASSWORD = "another-e2e-password";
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

async function signUp(page: Page, next = "/") {
  const email = `e2e-${crypto.randomUUID()}@example.com`;
  await page.goto(`/it/signup?next=${encodeURIComponent(next)}`);
  await page.getByLabel("Nome", { exact: true }).fill("Ada");
  await page.getByLabel("Cognome").fill("Example");
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password", { exact: true }).fill(PASSWORD);
  await page.getByRole("button", { name: "Crea account" }).click();
  await expect(page).not.toHaveURL(/signup/);
  return email;
}

async function signIn(page: Page, email: string, password: string, next = "/") {
  await page.goto(`/it/login?next=${encodeURIComponent(next)}`);
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password", { exact: true }).fill(password);
  await page.locator("main").getByRole("button", { name: "Accedi" }).click();
  await expect(page).not.toHaveURL(/login/);
}

/** The player is a page of its own, shown in a frame. Playing for real means that the time goes on. */
async function expectPlayingFrom(page: Page, seconds: number) {
  const player = page.frameLocator("iframe");
  const currentTime = () => player.locator("video").evaluate((video: HTMLVideoElement) => video.currentTime);
  await expect(player.getByRole("button", { name: "Pausa" })).toBeAttached();
  await expect.poll(currentTime).toBeGreaterThanOrEqual(seconds);
  const start = await currentTime();
  await expect.poll(currentTime).toBeGreaterThan(start);
}

/** Clicks and waits for the server to save: an optimistic interface changes earlier. */
async function toggle(page: Page, name: string) {
  const saved = page.waitForResponse((r) => r.request().method() !== "GET" && /\/me\/(favorites|watchlist)\//.test(r.url()) && r.status() !== 401);
  await page.getByRole("button", { name }).first().click();
  expect((await saved).status()).toBe(204);
}

test("sign-up, favourite, reload and logout", async ({ page }) => {
  const email = await signUp(page, "/movies/603");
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
  await signUp(page, "/movies/603");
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
  const email = await signUp(page, "/movies/155");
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
    expect(new URL(page.url()).pathname, locale).toBe(path);
    await context.close();
  }
});

test("an authorised file plays and resumes from the same point", async ({ page }) => {
  await signUp(page, "/tv/1396");
  await page.getByRole("link", { name: "Guarda S1:E1" }).click();
  await expectPlayingFrom(page, 0);
  const address = await page.frameLocator("iframe").locator("video").evaluate((video: HTMLVideoElement) => video.currentSrc);
  expect(new URL(address).host).toBe(process.env.MEDIA_DOMAIN || new URL(page.url()).host);
  await page.keyboard.press("ArrowRight");
  await expectPlayingFrom(page, 10);
  const saved = page.waitForResponse((r) => r.request().method() === "PUT" && r.url().includes("/me/progress/") && r.status() !== 401);
  await page.getByRole("link", { name: "Chiudi il player" }).click();
  expect((await saved).status()).toBe(204);

  await page.goto("/it");
  await expect(page.getByRole("region", { name: "Continua a guardare" })).toContainText("S1:E1");
  await page.goto("/it/tv/1396");
  await page.getByRole("link", { name: /^Riprendi S1:E1 da 0:1/ }).click();
  await expectPlayingFrom(page, 10);
});

test("a finished episode leads to the next one", async ({ page }) => {
  await signUp(page, "/tv/1396");
  await page.getByRole("link", { name: "Guarda S1:E1" }).click();
  await expectPlayingFrom(page, 0);
  const player = page.frameLocator("iframe");
  await player.getByRole("slider", { name: "Posizione" }).press("End");
  await expect(player.getByRole("button", { name: "Rivedi" })).toBeVisible();
  // The next one has no file: nothing starts, and the show says which episode is missing
  await page.goto("/it/tv/1396");
  await expect(page.locator("main").getByText(/^S1:E2.*non.*disponibile/i)).toBeVisible();
  await page.goto("/it/tv/1396?season=1&episode=2");
  await expect(page.getByRole("heading", { name: "Non ancora disponibile" })).toBeVisible();
});

test("a new password closes the other devices, a deleted account can no longer log in", async ({ page, browser }) => {
  const email = await signUp(page, "/settings");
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
  await expect(otherTab.getByRole("link", { name: "Accedi" })).toBeVisible();

  await otherDevice.getByLabel("Email").fill(email);
  await otherDevice.getByLabel("Password", { exact: true }).fill(NEW_PASSWORD);
  await otherDevice.locator("main").getByRole("button", { name: "Accedi" }).click();
  await expect(otherDevice.getByText("Email o password non corrette.")).toBeVisible();
  await context.close();
});

test("search finds titles and ignores people", async ({ page }) => {
  await page.goto("/it/search?q=matrix");
  await expect(page.locator("main").getByRole("link", { name: "Matrix" })).toBeVisible();
  await expect(page.locator("main")).not.toContainText("Keanu Reeves");
});

test("only an administrator sees the users", async ({ page }) => {
  await page.goto("/it/admin/users");
  await expect(page).toHaveURL(/\/it\/login\?next=/);
  expect((await page.request.get("/api/v1/admin/users")).status()).toBe(401);

  const email = await signUp(page, "/admin/users");
  await expect(page.getByRole("heading", { level: 1, name: "Accesso riservato" })).toBeVisible();
  await expect(page.locator("main")).not.toContainText("@example.com");
  expect((await page.request.get("/api/v1/admin/users")).status()).toBe(403);

  await page.goto("about:blank");
  await page.context().clearCookies();
  await signIn(page, process.env.ADMIN_EMAIL!, process.env.ADMIN_PASSWORD!, "/admin/users");
  await expect(page.getByRole("table")).toContainText("@example.com");
  await page.waitForTimeout(ACCESS_EXPIRY_MS);
  await page.goto(`/it/admin/users?q=${email}`);
  await expect(page.getByRole("table")).toContainText(email);
});

test("only what is needed is reachable from outside", async ({ page, request }) => {
  await signUp(page);
  const cookies = await page.context().cookies();
  for (const name of ["ciolaflix_access", "ciolaflix_refresh"]) {
    expect(cookies.find((cookie) => cookie.name === name)?.httpOnly, name).toBe(true);
  }
  for (const path of ["/actuator/health", "/api/actuator/health", "/media/playback.yaml", "/media/"]) {
    expect((await request.get(path)).status(), path).toBe(404);
  }
  expect((await request.get("/media/sample.webm", { headers: { Range: "bytes=0-9" } })).status()).toBe(206);
  expect((await request.post("/api/v1/auth/logout")).status()).toBe(403);
});
