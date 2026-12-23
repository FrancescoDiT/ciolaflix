import { dropSession, expect, openMenuOnMobile, signInAsAdmin, signUp, test } from "./fixtures";

test("ricerca, scheda e cambio lingua restando sul titolo", async ({ page }) => {
  await page.goto("/it");
  await openMenuOnMobile(page);
  await page.getByRole("searchbox").first().fill("cavaliere");
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL("/it/search?q=cavaliere");
  await page.locator("main").getByRole("link", { name: "Il cavaliere oscuro" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Il cavaliere oscuro" })).toBeVisible();

  await page.getByRole("button", { name: "English" }).click();
  await expect(page).toHaveURL(/\/en\/movies\/155$/);
  await expect(page.getByRole("heading", { level: 1, name: "The Dark Knight" })).toBeVisible();
  await expect(page.locator("html")).toHaveAttribute("lang", "en");
  // Da qui in poi la scelta vale più della lingua del browser.
  await page.goto("/");
  await expect(page).toHaveURL("/en");
});

test.describe("con il browser in inglese", () => {
  test.use({ locale: "en-GB" });
  test("la prima visita si apre in inglese", async ({ page }) => {
    await page.goto("/movies");
    await expect(page).toHaveURL("/en/movies");
  });
});

test("un ospite salva un preferito: accede, torna al titolo e lo ritrova", async ({ page }) => {
  const account = await signUp(page);
  await dropSession(page);
  await page.goto("/it/movies/603");
  await page.getByRole("button", { name: "Aggiungi Matrix ai preferiti" }).first().click();
  await expect(page).toHaveURL(/\/it\/login\?next=/);
  await page.getByLabel("Email").fill(account.email);
  await page.getByLabel("Password", { exact: true }).fill(account.password);
  await page.locator("main").getByRole("button", { name: "Accedi" }).click();

  await expect(page).toHaveURL("/it/movies/603");
  await page.getByRole("button", { name: "Aggiungi Matrix ai preferiti" }).first().click();
  await expect(page.getByRole("button", { name: "Togli Matrix dai preferiti" }).first()).toBeVisible();
  await page.goto("/it/profile");
  await expect(page.locator("main").getByRole("link", { name: "Matrix" })).toBeVisible();
});

test("guarda, chiude e riprende dallo stesso punto", async ({ page }) => {
  await signUp(page, "/tv/1396?season=1&episode=1");
  await page.getByRole("button", { name: "Riproduci" }).click();
  await expect(page.getByRole("button", { name: "Pausa" })).toBeVisible();
  await page.keyboard.press("ArrowRight");
  await page.waitForFunction(() => (document.querySelector("video")?.currentTime ?? 0) >= 10);
  const saved = page.waitForResponse((response) => response.request().method() === "PUT" && response.url().includes("/me/progress/"));
  await page.getByRole("link", { name: "Chiudi il player" }).click();
  expect((await saved).status()).toBe(204);

  await page.goto("/it");
  await expect(page.getByRole("region", { name: "Continua a guardare" })).toContainText("S1 E1");
  await page.goto("/it/tv/1396");
  await page.getByRole("link", { name: /Riprendi S1 E1/ }).click();
  await page.getByRole("button", { name: /Riprendi da 0:1/ }).click();
  await page.waitForFunction(() => (document.querySelector("video")?.currentTime ?? 0) >= 10);
});

test("la lingua scelta nelle impostazioni si ritrova al nuovo accesso", async ({ page }) => {
  const account = await signUp(page, "/settings");
  await page.getByRole("combobox", { name: "Lingua" }).click();
  await page.getByRole("option", { name: "English" }).click();
  await expect(page).toHaveURL("/en/settings");

  await dropSession(page);
  await page.goto("/it/login");
  await page.evaluate(() => sessionStorage.clear());
  await page.getByLabel("Email").fill(account.email);
  await page.getByLabel("Password", { exact: true }).fill(account.password);
  await page.locator("main").getByRole("button", { name: "Accedi" }).click();
  await expect(page).toHaveURL("/en");
});

test("l'uscita chiude la sessione e protegge il profilo", async ({ page }) => {
  await signUp(page);
  await openMenuOnMobile(page);
  await page.getByRole("button", { name: /account di Ada/ }).click();
  await Promise.all([page.waitForEvent("load"), page.getByRole("menuitem", { name: "Esci" }).click()]);
  await openMenuOnMobile(page);
  await expect(page.getByRole("link", { name: "Accedi" })).toBeVisible();
  await page.goto("/it/profile");
  await expect(page).toHaveURL("/it/login?next=%2Fprofile");
});

test("solo un amministratore vede l'elenco degli utenti", async ({ page }) => {
  await signUp(page, "/admin/users");
  await expect(page.getByText("Accesso riservato")).toBeVisible();
  const direct = await page.request.get("/api/v1/admin/users");
  expect(direct.status()).toBe(403);

  await dropSession(page);
  await signInAsAdmin(page, "/admin/users");
  await expect(page.getByRole("table")).toContainText("@example.com");
});

test("tutto il percorso funziona da tastiera", async ({ page, isMobile }) => {
  await page.goto("/it/movies");
  await page.keyboard.press("Tab");
  await expect(page.getByRole("link", { name: "Vai al contenuto" })).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(page.locator("#content")).toBeFocused();
  if (!isMobile) return;
  const trigger = page.getByRole("button", { name: "Apri il menu" });
  await trigger.focus();
  await page.keyboard.press("Enter");
  await expect(page.getByRole("dialog")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(trigger).toBeFocused();
});

test("la pagina interna dei componenti non esiste in produzione", async ({ page }) => {
  expect((await page.goto("/it/dev/ui"))?.status()).toBe(404);
});

for (const path of ["/profile", "/settings", "/admin/users"]) {
  test(`dopo l'accesso ${path} si apre dall'inizio`, async ({ page }) => {
    await signInAsAdmin(page, path);
    await expect(page.getByRole("heading", { level: 1 })).toBeInViewport();
    // Uno scorrimento animato finirebbe dopo la comparsa del titolo.
    await page.waitForTimeout(700);
    expect(await page.evaluate(() => window.scrollY)).toBe(0);
  });
}

test("dal menu si arriva all'inizio di un'altra pagina", async ({ page }) => {
  await page.goto("/it");
  await page.evaluate(() => window.scrollTo(0, 900));
  await openMenuOnMobile(page);
  await page.getByRole("link", { name: "Film", exact: true }).first().click();
  await expect(page).toHaveURL("/it/movies");
  await expect(page.getByRole("heading", { level: 1, name: "Film" })).toBeInViewport();
  await page.waitForTimeout(700);
  expect(await page.evaluate(() => window.scrollY)).toBe(0);
});
