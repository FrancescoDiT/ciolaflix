import { expect, test as base, type Page } from "@playwright/test";

const PASSWORD = "prova-e2e-password";
/** Più della durata dell'accesso impostata in e2e/compose.yaml. */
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
  await page.getByLabel("Cognome").fill("Esempio");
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

/** Preme e aspetta che il server abbia salvato: un'interfaccia ottimista cambia prima. */
async function toggle(page: Page, name: string) {
  const saved = page.waitForResponse((r) => r.request().method() !== "GET" && /\/me\/(favorites|watchlist)\//.test(r.url()) && r.status() !== 401);
  await page.getByRole("button", { name }).first().click();
  expect((await saved).status()).toBe(204);
}

test("registrazione, preferito, ricarica e uscita", async ({ page }) => {
  const email = await signUp(page, "/movies/603");
  await toggle(page, "Aggiungi Matrix ai preferiti");
  await page.reload();
  await expect(page.getByRole("button", { name: "Togli Matrix dai preferiti" }).first()).toBeVisible();
  // La serie con lo stesso numero non è un preferito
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

test("la sessione si rinnova da sola quando l'accesso scade", async ({ page }) => {
  await signUp(page, "/movies/603");
  await expect(page.getByRole("button", { name: /account di Ada/ })).toBeVisible();
  await page.waitForTimeout(ACCESS_EXPIRY_MS);
  expect((await page.context().cookies()).map((cookie) => cookie.name)).not.toContain("ciolaflix_access");

  const refreshed = page.waitForResponse((r) => r.url().endsWith("/auth/refresh"));
  await toggle(page, "Aggiungi Matrix alla lista da vedere");
  expect((await refreshed).status()).toBe(204);
  await page.waitForTimeout(ACCESS_EXPIRY_MS);
  await page.goto("/it/profile");
  await expect(page.getByRole("heading", { name: /Ada/ })).toBeVisible();
});

test("la lingua cambia testi e catalogo e si salva nell'account", async ({ page, browser }) => {
  const email = await signUp(page, "/movies/155");
  await expect(page.getByRole("heading", { level: 1, name: "Il cavaliere oscuro" })).toBeVisible();
  // Trama italiana assente: si usa quella inglese
  await expect(page.getByText("Batman faces the Joker.").first()).toBeVisible();
  const saved = page.waitForResponse((r) => r.request().method() === "PATCH" && r.status() !== 401);
  await page.getByRole("button", { name: "English" }).click();
  await expect(page).toHaveURL(/\/en\/movies\/155$/);
  await expect(page.getByRole("heading", { level: 1, name: "The Dark Knight" })).toBeVisible();
  expect((await saved).status()).toBe(200);

  // Un altro dispositivo, dove non è stata scelta alcuna lingua
  const context = await browser.newContext({ locale: "it-IT", baseURL: process.env.BASE_URL });
  const otherDevice = await context.newPage();
  await signIn(otherDevice, email, PASSWORD);
  await expect(otherDevice).toHaveURL(/\/en$/);
  await context.close();
});

test("la prima visita segue la lingua del browser", async ({ browser }) => {
  for (const [locale, path] of [["en-GB", "/en"], ["it-IT", "/it"], ["fr-FR", "/it"]] as const) {
    const context = await browser.newContext({ locale, baseURL: process.env.BASE_URL });
    const page = await context.newPage();
    await page.goto("/");
    expect(new URL(page.url()).pathname, locale).toBe(path);
    await context.close();
  }
});

test("un file autorizzato si guarda e si riprende dallo stesso punto", async ({ page }) => {
  await signUp(page, "/tv/1396?season=1&episode=1");
  await page.getByRole("button", { name: "Riproduci" }).click();
  await expect(page.getByRole("button", { name: "Pausa" })).toBeVisible();
  await page.keyboard.press("ArrowRight");
  await page.waitForFunction(() => (document.querySelector("video")?.currentTime ?? 0) >= 10);
  const saved = page.waitForResponse((r) => r.request().method() === "PUT" && r.url().includes("/me/progress/") && r.status() !== 401);
  await page.getByRole("link", { name: "Chiudi il player" }).click();
  expect((await saved).status()).toBe(204);

  await page.goto("/it");
  await expect(page.getByRole("region", { name: "Continua a guardare" })).toContainText("S1 E1");
  await page.goto("/it/tv/1396");
  await page.getByRole("link", { name: /Riprendi S1 E1/ }).click();
  await page.getByRole("button", { name: /Riprendi da 0:1/ }).click();
  await page.waitForFunction(() => (document.querySelector("video")?.currentTime ?? 0) >= 10);
});

test("la ricerca trova i titoli e ignora le persone", async ({ page }) => {
  await page.goto("/it/search?q=matrix");
  await expect(page.locator("main").getByRole("link", { name: "Matrix" })).toBeVisible();
  await expect(page.locator("main")).not.toContainText("Keanu Reeves");
});

test("solo un amministratore vede gli utenti", async ({ page }) => {
  await page.goto("/it/admin/users");
  await expect(page).toHaveURL(/\/it\/login\?next=/);
  expect((await page.request.get("/api/v1/admin/users")).status()).toBe(401);

  const email = await signUp(page, "/admin/users");
  await expect(page.getByText("Accesso riservato")).toBeVisible();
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

test("dall'esterno si raggiunge solo ciò che serve", async ({ page, request }) => {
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
