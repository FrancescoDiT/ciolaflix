import type { Page } from "@playwright/test";
import { dropSession, expect, fillSignUp, logIn, openSearch, saveProgress, signInAsAdmin, signUp, test } from "./fixtures";

const accountMenu = (page: Page) => page.getByRole("button", { name: /account di Ada/ });

test("the search dialog leads to a title and to all the results", async ({ page }) => {
  await page.goto("/it");
  const field = await openSearch(page);
  // Before a search, the posters of the week. The arrows go through them in all directions.
  const suggestions = page.getByRole("group", { name: "Di tendenza questa settimana" }).getByRole("option");
  await expect(suggestions).toHaveCount(6);
  await expect(suggestions.first()).toHaveAttribute("aria-selected", "true");
  await page.keyboard.press("ArrowRight");
  await expect(suggestions.nth(1)).toHaveAttribute("aria-selected", "true");
  await field.fill("matrix");
  await page.getByRole("option", { name: /^Matrix/ }).click();
  await expect(page).toHaveURL("/it/movies/603");
  await expect(page.getByRole("dialog")).toBeHidden();

  await page.keyboard.press("ControlOrMeta+k");
  await field.fill("cavaliere");
  await expect(page.getByRole("option", { name: /^Il cavaliere oscuro/ })).toBeVisible();
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL("/it/search?q=cavaliere");
  await page.locator("main").getByRole("link", { name: "Il cavaliere oscuro" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Il cavaliere oscuro" })).toBeVisible();
});

test("the language changes in both directions, on the same page, and is remembered", async ({ page }) => {
  await page.goto("/it/movies?genre=18");
  await page.getByRole("button", { name: "Lingua e tema" }).click();
  await page.getByRole("menuitemradio", { name: "English" }).click();
  await expect(page).toHaveURL("/en/movies?genre=18");
  await expect(page.getByRole("heading", { level: 1, name: "Drama" })).toBeVisible();
  await expect(page.locator("html")).toHaveAttribute("lang", "en");
  // The whole page is new, but the keyboard is still where it was.
  await expect(page.getByRole("button", { name: "Language and theme" })).toBeFocused();
  // From here on the choice outweighs the browser language.
  await page.goto("/movies/155");
  await expect(page).toHaveURL("/en/movies/155");
  await expect(page.getByRole("heading", { level: 1, name: "The Dark Knight" })).toBeVisible();

  await page.getByRole("button", { name: "Language and theme" }).click();
  await expect(page.getByRole("menuitemradio", { name: "English" })).toBeChecked();
  await page.getByRole("menuitemradio", { name: "Italiano" }).click();
  await expect(page).toHaveURL("/it/movies/155");
  await expect(page.getByRole("heading", { level: 1, name: "Il cavaliere oscuro" })).toBeVisible();
  await expect(page.locator("html")).toHaveAttribute("lang", "it");
  await page.goto("/");
  await expect(page).toHaveURL("/it");
});

test.describe("with the browser in English", () => {
  test.use({ locale: "en-GB" });
  test("the first visit opens in English", async ({ page }) => {
    await page.goto("/movies");
    await expect(page).toHaveURL("/en/movies");
  });
});

test("the heart of a guest is kept through the login: the title is already saved on the way back", async ({ page }) => {
  const account = await signUp(page);
  await dropSession(page);
  await page.goto("/it/movies/603");
  await page.getByRole("button", { name: "Aggiungi Matrix ai preferiti" }).first().click();
  await expect(page).toHaveURL("/it/login?next=%2Fmovies%2F603");
  await expect(page.getByText("Accedi per salvare Matrix nei preferiti.")).toBeVisible();
  await logIn(page, account);

  await expect(page).toHaveURL("/it/movies/603");
  await expect(page.getByText("Matrix è nei tuoi preferiti.")).toBeVisible();
  await expect(page.getByRole("button", { name: "Togli Matrix dai preferiti" }).first()).toBeVisible();
  await page.goto("/it/profile");
  await expect(page.locator("main").getByRole("link", { name: "Matrix" })).toBeVisible();
});

test("the bookmark of a guest is kept through the sign-up, but not if they go elsewhere first", async ({ page }) => {
  const press = () => page.getByRole("button", { name: "Aggiungi Matrix alla lista da vedere" }).first().click();
  const reason = page.getByText(/per salvare Matrix nella lista da vedere/);
  await page.goto("/it/movies/603");
  await press();
  await expect(reason).toBeVisible();

  // Without the "back" of the browser: the login page has no chance to notice.
  await page.goto("/it/movies/603");
  await page.getByRole("link", { name: "Accedi" }).click();
  await expect(page.getByText("Accedi per ritrovare le tue liste")).toBeVisible();
  await expect(reason).toHaveCount(0);

  await page.goto("/it/movies/603");
  await press();
  await page.getByRole("link", { name: "Registrati" }).click();
  await expect(page.getByText("Registrati per salvare Matrix nella lista da vedere.")).toBeVisible();
  await fillSignUp(page);
  await expect(page).toHaveURL("/it/movies/603");
  await expect(page.getByRole("button", { name: "Togli Matrix dalla lista da vedere" }).first()).toBeVisible();
});

test("a title taken off Continue watching comes back with Undo, otherwise it is gone", async ({ page }) => {
  await signUp(page);
  await saveProgress(page, "movie/27205", { positionSeconds: 12, durationSeconds: 30 });
  await saveProgress(page, "tv/1396", { positionSeconds: 9, durationSeconds: 30, seasonNumber: 1, episodeNumber: 2 });
  await page.goto("/it");
  const row = page.getByRole("region", { name: "Continua a guardare" });
  await expect(row.getByRole("article")).toHaveCount(2);
  await expect(row).toContainText("S1:E2");

  const deletions: string[] = [];
  page.on("request", (request) => {
    if (request.method() === "DELETE") deletions.push(request.url());
  });
  const remove = row.getByRole("button", { name: "Togli Inception da Continua a guardare" });
  await remove.click();
  await expect(remove).toBeHidden();
  await page.getByRole("button", { name: "Annulla" }).click();
  await expect(remove).toBeVisible();

  await remove.click();
  await expect(remove).toBeHidden();
  await expect(page.getByRole("button", { name: "Annulla" })).toHaveCount(1);
  expect(deletions).toEqual([]);
  // Leaving the page counts as letting the message go. Playwright does not see that request, but the server's list does.
  await page.reload();
  await expect(row.getByRole("article")).toHaveCount(1);
  await expect(row).toContainText("Breaking Bad");
});

test("the language chosen in the settings is there again at the next login", async ({ page }) => {
  const account = await signUp(page, "/settings");
  const saved = page.waitForResponse((response) => response.request().method() === "PATCH");
  await page.getByRole("group", { name: "Lingua" }).locator("label", { hasText: "English" }).click();
  await expect(page).toHaveURL("/en/settings");
  // The whole page is new, but the keyboard is still where it was.
  const chosen = page.getByRole("group", { name: "Language" }).getByRole("radio", { name: "English" });
  await expect(chosen).toBeChecked();
  await expect(chosen).toBeFocused();
  expect((await saved).status()).toBe(200);

  await dropSession(page);
  await page.goto("/it/login");
  await page.evaluate(() => sessionStorage.clear());
  await logIn(page, account);
  await expect(page).toHaveURL("/en");
});

test("logging out closes the session and protects the profile", async ({ page }) => {
  // A page without titles: the requests for their hearts could arrive after the session has closed.
  await signUp(page, "/settings");
  await accountMenu(page).click();
  await Promise.all([page.waitForEvent("load"), page.getByRole("menuitem", { name: "Esci" }).click()]);
  await expect(page.getByRole("link", { name: "Accedi" })).toBeVisible();
  await page.goto("/it/profile");
  await expect(page).toHaveURL("/it/login?next=%2Fprofile");
});

test("a deleted account leaves the site open as a guest and cannot log in again", async ({ page }) => {
  const account = await signUp(page, "/settings");
  await page.getByRole("button", { name: "Elimina l'account" }).click();
  const dialog = page.getByRole("alertdialog", { name: "Vuoi eliminare l'account?" });
  await dialog.getByLabel("Password", { exact: true }).fill("not-the-password");
  await dialog.getByRole("button", { name: "Elimina per sempre" }).click();
  await expect(dialog.getByText("La password non è corretta. Controllala e riprova.")).toBeVisible();
  await dialog.getByLabel("Password", { exact: true }).fill(account.password);
  await dialog.getByRole("button", { name: "Elimina per sempre" }).click();
  await expect(page).toHaveURL("/it");
  await expect(page.getByRole("link", { name: "Accedi" })).toBeVisible();

  await page.goto("/it/login");
  await page.getByLabel("Email").fill(account.email);
  await page.getByLabel("Password", { exact: true }).fill(account.password);
  await page.locator("main").getByRole("button", { name: "Accedi" }).click();
  await expect(page.getByText("Email o password non corrette.")).toBeVisible();
});

test("only an administrator sees the user list", async ({ page }) => {
  await signUp(page, "/admin/users");
  await expect(page.getByRole("heading", { level: 1, name: "Accesso riservato" })).toBeVisible();
  const direct = await page.request.get("/api/v1/admin/users");
  expect(direct.status()).toBe(403);

  await dropSession(page);
  await signInAsAdmin(page, "/admin/users");
  await expect(page.getByRole("table")).toContainText("@example.com");
});

test("the internal component page does not exist in production", async ({ page }) => {
  expect((await page.goto("/it/dev/ui"))?.status()).toBe(404);
});
