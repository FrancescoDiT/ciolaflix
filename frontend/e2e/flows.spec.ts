import type { Page } from "@playwright/test";
import { dropSession, expect, expireAccess, logIn, openSearch, saveProgress, SUPERADMIN, test } from "./fixtures";

const accountMenu = (page: Page) => page.getByRole("button", { name: /account di Ada|Ada's account/ });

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
  await accountMenu(page).click();
  await page.getByRole("menuitemradio", { name: "English" }).click();
  await expect(page).toHaveURL("/en/movies?genre=18");
  await expect(page.getByRole("heading", { level: 1, name: "Drama" })).toBeVisible();
  await expect(page.locator("html")).toHaveAttribute("lang", "en");
  // The whole page is new, but the keyboard is still where it was.
  await expect(accountMenu(page)).toBeFocused();
  // From here on the choice outweighs the browser language.
  await page.goto("/movies/155");
  await expect(page).toHaveURL("/en/movies/155");
  await expect(page.getByRole("heading", { level: 1, name: "The Dark Knight" })).toBeVisible();

  await accountMenu(page).click();
  await expect(page.getByRole("menuitemradio", { name: "English" })).toBeChecked();
  await page.getByRole("menuitemradio", { name: "Italiano" }).click();
  await expect(page).toHaveURL("/it/movies/155");
  await expect(page.getByRole("heading", { level: 1, name: "Il cavaliere oscuro" })).toBeVisible();
  await expect(page.locator("html")).toHaveAttribute("lang", "it");
  await page.goto("/");
  await expect(page).toHaveURL("/it");
});

test.describe("a guest", () => {
  test.use({ visitor: "guest" });

  for (const path of ["/movies", "/movies/603?play=1", "/tv/1396?season=1&episode=2", "/search?q=matrix", "/settings", "/signup", "/x.y"]) {
    test(`from ${path} goes to the login page, and then back`, async ({ page, account }) => {
      await page.goto(`/it${path}`);
      await expect(page).toHaveURL(`/it/login?${new URLSearchParams({ next: path })}`);
      await logIn(page, account);
      await expect(page).toHaveURL(`/it${path}`);
      await expect(accountMenu(page)).toBeVisible();
      await expect(page.getByLabel("Password", { exact: true })).toHaveCount(path === "/settings" ? 1 : 0);
    });
  }

  for (const path of ["", "/login", "/login?next=/", "/login?next=https://evil.example.com"]) {
    test(`from /it${path} gets to the home page after the login`, async ({ page, account }) => {
      await page.goto(`/it${path}`);
      await expect(page).toHaveURL(/^[^?]*\/it\/login/);
      await logIn(page, account);
      await expect(page).toHaveURL("/it");
      await expect(page.getByRole("region", { name: "In evidenza" })).toBeVisible();
    });
  }

  test("finds nothing else on the login page: logo, language and theme", async ({ page }) => {
    await page.goto("/it/login");
    await expect(page.getByLabel("Email")).toBeVisible();
    await expect(page.locator("a:visible")).toHaveText(["Vai al contenuto", /Ciolaflix/]);
    await page.keyboard.press("ControlOrMeta+k");
    await expect(page.getByRole("dialog")).toHaveCount(0);
    await page.getByRole("button", { name: "Lingua e tema" }).click();
    await page.getByRole("menuitemradio", { name: "English" }).click();
    await expect(page).toHaveURL("/en/login");
    await expect(page.getByRole("button", { name: "Log in" })).toBeVisible();
  });

  test("does not get in with an invented cookie, and the catalogue is closed too", async ({ page, baseURL }) => {
    await page.context().addCookies([{ name: "ciolaflix_access", value: "invented", url: baseURL }]);
    await page.goto("/it/movies");
    await expect(page).toHaveURL("/it/login?next=%2Fmovies");
    await expect(page.getByLabel("Email")).toBeVisible();
    expect((await page.request.get("/api/v1/catalog/trending")).status()).toBe(401);
  });

  test.describe("with the browser in English", () => {
    test.use({ locale: "en-GB" });
    test("reads the login page in English", async ({ page }) => {
      await page.goto("/movies");
      await expect(page).toHaveURL("/en/login?next=%2Fmovies");
      await expect(page.getByRole("heading", { level: 1, name: "Welcome back" })).toBeVisible();
    });
  });
});

test.describe("when only the access has expired", () => {
  /** Whoever still has a session never sees the form. */
  const watchForm = (page: Page) =>
    page.addInitScript(() => {
      const look = () => {
        const field = document.querySelector("input[name=email]");
        if (field?.checkVisibility({ visibilityProperty: true })) console.error("The login form has been shown.");
        requestAnimationFrame(look);
      };
      look();
    });

  for (const path of ["", "/movies/603?play=1", "/tv/1396?season=1&episode=2"]) {
    test(`an address opens as usual: /it${path}`, async ({ page }) => {
      await watchForm(page);
      await expireAccess(page);
      await page.goto(`/it${path}`);
      await expect(accountMenu(page)).toBeVisible();
      await expect(page).toHaveURL(`/it${path}`);
      await expect(page.getByRole("heading", { level: 1 })).toBeAttached();
    });
  }

  for (const [when, expiresFirst] of [["before", false], ["after", true]] as const) {
    test(`a link prepared by the browser ${when} the end of the access leads to its page`, async ({ page }) => {
      await watchForm(page);
      // A page that asks the server for nothing else as it scrolls: the first refusal would renew the session.
      await page.goto("/it/search");
      await expect(accountMenu(page)).toBeVisible();
      const link = page.locator("main").getByRole("article").getByRole("link").last();
      const href = (await link.getAttribute("href")) ?? "";
      const answer = expiresFirst ? `/it/login?next=${encodeURIComponent(href.replace("/it", ""))}` : `${href}?_rsc`;
      const prepared = page.waitForResponse((response) => response.url().includes(answer));
      if (expiresFirst) await expireAccess(page);
      await link.scrollIntoViewIfNeeded();
      await prepared;
      if (!expiresFirst) await expireAccess(page);
      await link.click();
      await expect(page).toHaveURL(href);
      await expect(page.getByRole("region", { name: "Titoli simili" })).toBeVisible();
      await page.goBack();
      await expect(page).toHaveURL("/it/search");
      await expect(page.getByRole("heading", { level: 1, name: "Cerca" })).toBeVisible();
    });
  }
});

test("the heart pressed when the session is over is kept through the login: the title is already saved on the way back", async ({ page, account, errors }) => {
  await page.goto("/it/movies/603");
  const heart = page.getByRole("button", { name: "Aggiungi Matrix ai preferiti" }).first();
  await expect(accountMenu(page)).toBeVisible();
  await page.context().clearCookies();
  // The first time the page finds out.
  await heart.click();
  await expect(page.getByRole("link", { name: "Accedi" })).toBeVisible();
  expect(errors.splice(0)).toEqual([expect.stringMatching(/401.+\/me\/favorites\/movie\/603$/)]);
  await heart.click();
  await expect(page).toHaveURL("/it/login?next=%2Fmovies%2F603");
  await expect(page.getByText("Accedi per salvare Matrix nei preferiti.")).toBeVisible();
  await logIn(page, account);

  await expect(page).toHaveURL("/it/movies/603");
  await expect(page.getByText("Matrix è nei tuoi preferiti.")).toBeVisible();
  await expect(page.getByRole("button", { name: "Togli Matrix dai preferiti" }).first()).toBeVisible();
  await page.goto("/it/profile");
  await expect(page.locator("main").getByRole("link", { name: "Matrix" })).toBeVisible();
});

test("a title taken off Continue watching comes back with Undo, otherwise it is gone", async ({ page }) => {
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

test("the language chosen in the settings is there again at the next login", async ({ page, account }) => {
  await page.goto("/it/settings");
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

test("logging out closes the session and leaves only the login page", async ({ page }) => {
  // A page without titles: the requests for their hearts could arrive after the session has closed.
  await page.goto("/it/settings");
  await accountMenu(page).click();
  await Promise.all([page.waitForEvent("load"), page.getByRole("menuitem", { name: "Esci" }).click()]);
  await expect(page).toHaveURL("/it/login");
  await expect(page.getByLabel("Email")).toBeVisible();
  await page.goto("/it/profile");
  await expect(page).toHaveURL("/it/login?next=%2Fprofile");
});

test("a deleted account leaves only the login page and cannot log in again", async ({ page, account }) => {
  await page.goto("/it/settings");
  await page.getByRole("button", { name: "Elimina l'account" }).click();
  const dialog = page.getByRole("alertdialog", { name: "Vuoi eliminare l'account?" });
  await dialog.getByLabel("Password", { exact: true }).fill("not-the-password");
  await dialog.getByRole("button", { name: "Elimina per sempre" }).click();
  await expect(dialog.getByText("La password non è corretta. Controllala e riprova.")).toBeVisible();
  await dialog.getByLabel("Password", { exact: true }).fill(account.password);
  await dialog.getByRole("button", { name: "Elimina per sempre" }).click();
  await expect(page).toHaveURL("/it/login");
  await expect(page.getByText("Il tuo account è stato eliminato.")).toBeVisible();

  await page.getByLabel("Email").fill(account.email);
  await page.getByLabel("Password", { exact: true }).fill(account.password);
  await page.locator("main").getByRole("button", { name: "Accedi" }).click();
  await expect(page.getByText("Email o password non corrette.")).toBeVisible();
});

test("only an administrator sees the user list", async ({ page }) => {
  await page.goto("/it/admin/users");
  await expect(page.getByRole("heading", { level: 1, name: "Accesso riservato" })).toBeVisible();
  expect((await page.request.get("/api/v1/admin/users")).status()).toBe(403);
});

test.describe("the superadmin", () => {
  test.use({ visitor: "guest" });

  test("creates an administrator, who creates a user, who loses the access with a new password", async ({ page }) => {
    const id = crypto.randomUUID();
    const admin = { email: `admin-${id}@example.com`, password: "admin-e2e-password" };
    const user = { email: `user-${id}@example.com`, password: "user-e2e-password" };
    const row = ({ email }: { email: string }) => page.getByRole("row").filter({ hasText: email });
    const create = async (firstName: string, { email, password }: typeof admin, role?: string) => {
      await page.getByRole("button", { name: "Nuovo utente" }).click();
      const dialog = page.getByRole("dialog", { name: "Nuovo utente" });
      await dialog.getByLabel("Nome", { exact: true }).fill(firstName);
      await dialog.getByLabel("Cognome").fill("Example");
      await dialog.getByLabel("Email").fill(email);
      await dialog.getByLabel("Password", { exact: true }).fill(password);
      await expect(dialog.getByRole("combobox", { name: "Ruolo" })).toHaveCount(role ? 1 : 0);
      if (role) {
        await dialog.getByRole("combobox", { name: "Ruolo" }).click();
        await page.getByRole("option", { name: role }).click();
      }
      await dialog.getByRole("button", { name: "Crea account" }).click();
      await expect(page.getByText(`Account di ${firstName} Example creato.`)).toBeVisible();
      await expect(row({ email })).toBeVisible();
    };

    await page.goto("/it/admin/users");
    await logIn(page, SUPERADMIN);
    await create("Grace", admin, "Amministratore");
    await expect(row(admin)).toContainText("Amministratore");

    await dropSession(page);
    await page.goto("/it/admin/users");
    await logIn(page, admin);
    await create("Ada", user);
    await expect(row(admin).getByRole("button")).toHaveCount(0);

    const visitor = await page.context().browser()!.newContext();
    const other = await visitor.newPage();
    await other.goto(new URL("/it/movies/603", page.url()).href);
    await logIn(other, user);
    await expect(other).toHaveURL(/\/it\/movies\/603$/);

    await row(user).getByRole("button", { name: "Azioni per Ada Example" }).click();
    await page.getByRole("menuitem", { name: "Nuova password" }).click();
    await page.getByRole("dialog").getByLabel("Password", { exact: true }).fill("another-e2e-password");
    await page.getByRole("dialog").getByRole("button", { name: "Cambia password" }).click();
    await expect(page.getByText("Password di Ada Example cambiata.")).toBeVisible();
    await other.reload();
    await expect(other).toHaveURL(/\/it\/login\?next=%2Fmovies%2F603$/);
    await expect(other.getByLabel("Email")).toBeVisible();
    await logIn(other, { ...user, password: "another-e2e-password" });
    await expect(other).toHaveURL(/\/it\/movies\/603$/);
    await visitor.close();

    await row(user).getByRole("button", { name: "Azioni per Ada Example" }).click();
    await page.getByRole("menuitem", { name: "Elimina" }).click();
    await page.getByRole("button", { name: "Elimina per sempre" }).click();
    await expect(page.getByText("Account di Ada Example eliminato.")).toBeVisible();
    await expect(row(user)).toHaveCount(0);
  });
});

test("the internal component page does not exist in production", async ({ page }) => {
  expect((await page.goto("/it/dev/ui"))?.status()).toBe(404);
});
