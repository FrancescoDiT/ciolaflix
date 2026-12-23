import { dropSession, expect, openMenuOnMobile, signInAsAdmin, signUp, test } from "./fixtures";

test("search, title page and language change while staying on the title", async ({ page }) => {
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
  // From here on the choice outweighs the browser language.
  await page.goto("/");
  await expect(page).toHaveURL("/en");
});

test.describe("with the browser in English", () => {
  test.use({ locale: "en-GB" });
  test("the first visit opens in English", async ({ page }) => {
    await page.goto("/movies");
    await expect(page).toHaveURL("/en/movies");
  });
});

test("a guest saves a favourite: logs in, returns to the title and finds it again", async ({ page }) => {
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

test("watches, closes and resumes from the same point", async ({ page }) => {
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

test("the language chosen in the settings is there again at the next login", async ({ page }) => {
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

test("logging out closes the session and protects the profile", async ({ page }) => {
  await signUp(page);
  await openMenuOnMobile(page);
  await page.getByRole("button", { name: /account di Ada/ }).click();
  await Promise.all([page.waitForEvent("load"), page.getByRole("menuitem", { name: "Esci" }).click()]);
  await openMenuOnMobile(page);
  await expect(page.getByRole("link", { name: "Accedi" })).toBeVisible();
  await page.goto("/it/profile");
  await expect(page).toHaveURL("/it/login?next=%2Fprofile");
});

test("only an administrator sees the user list", async ({ page }) => {
  await signUp(page, "/admin/users");
  await expect(page.getByText("Accesso riservato")).toBeVisible();
  const direct = await page.request.get("/api/v1/admin/users");
  expect(direct.status()).toBe(403);

  await dropSession(page);
  await signInAsAdmin(page, "/admin/users");
  await expect(page.getByRole("table")).toContainText("@example.com");
});

test("the whole journey works by keyboard", async ({ page, isMobile }) => {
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

test("the internal component page does not exist in production", async ({ page }) => {
  expect((await page.goto("/it/dev/ui"))?.status()).toBe(404);
});

for (const path of ["/profile", "/settings", "/admin/users"]) {
  test(`after login ${path} opens at the top`, async ({ page }) => {
    await signInAsAdmin(page, path);
    await expect(page.getByRole("heading", { level: 1 })).toBeInViewport();
    // An animated scroll would end after the heading appears.
    await page.waitForTimeout(700);
    expect(await page.evaluate(() => window.scrollY)).toBe(0);
  });
}

test("the menu leads to the top of another page", async ({ page }) => {
  await page.goto("/it");
  await page.evaluate(() => window.scrollTo(0, 900));
  await openMenuOnMobile(page);
  await page.getByRole("link", { name: "Film", exact: true }).first().click();
  await expect(page).toHaveURL("/it/movies");
  await expect(page.getByRole("heading", { level: 1, name: "Film" })).toBeInViewport();
  await page.waitForTimeout(700);
  expect(await page.evaluate(() => window.scrollY)).toBe(0);
});
