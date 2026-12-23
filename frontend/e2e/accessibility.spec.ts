import AxeBuilder from "@axe-core/playwright";
import type { Page } from "@playwright/test";
import { expect, openSearch, playerOf, saveProgress, signInAsAdmin, signUp, test } from "./fixtures";

const TAGS = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa", "best-practice"];

// Without animations the colours are the final ones as soon as something appears.
test.use({ contextOptions: { reducedMotion: "reduce" } });

type CheckOptions = {
  /** An open menu. Radix puts it at the end of the body, outside the landmarks, and moves the focus into it. */
  isMenuOpen?: boolean;
  /** Only this part of the page. */
  within?: string;
};

/** Every rule on the page and on the player in its frame, then the width of the page. */
async function check(page: Page, { isMenuOpen = false, within }: CheckOptions = {}) {
  // In its own place, at the end of the page, the bar of the phones covers nothing. Elsewhere it hides part of what is below it.
  await page.evaluate(() => {
    for (const bar of document.querySelectorAll<HTMLElement>("nav.sticky")) bar.style.position = "static";
  });
  const axe = new AxeBuilder({ page }).withTags(TAGS);
  if (isMenuOpen) axe.disableRules("region");
  if (within) axe.include(within);
  const { violations } = await axe.analyze();
  const summary = violations.map(({ id, impact, nodes }) => `${impact} ${id}: ${nodes.map((node) => node.target.join(" ")).join(" | ")}`);
  expect.soft(summary, page.url()).toEqual([]);
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  expect.soft(overflow, `horizontal scrolling in ${page.url()}`).toBe(0);
}

/**
 * While the list of a select is open, Radix hides the rest of the page from assistive technologies and keeps the focus in the
 * list. axe knows this only of dialogs, so it looks at the list alone.
 */
async function checkOpenList(page: Page) {
  await expect(page.getByRole("listbox")).toBeVisible();
  await check(page, { within: "[role=listbox]" });
}

const PUBLIC_PAGES = [
  "/it",
  "/en",
  "/it/movies",
  "/it/movies?genre=18",
  "/it/movies?genre=1",
  "/it/tv?collection=popular&page=2",
  "/it/search",
  "/it/search?q=matrix",
  "/it/search?q=zzz",
  "/it/search?q=error502",
  "/it/movies/27205",
  "/it/movies/999001",
  "/it/movies/603?play=1",
  "/it/tv/1396",
  "/it/login",
  "/en/signup",
  "/it/does-not-exist",
];

for (const theme of ["dark", "light"]) {
  test.describe(`${theme} theme`, () => {
    test.beforeEach(({ page }) => page.addInitScript((value) => localStorage.setItem("theme", value), theme));

    for (const path of PUBLIC_PAGES) {
      test(path, async ({ page }) => {
        await page.goto(path);
        await expect(page.locator("html")).toHaveClass(new RegExp(theme));
        await expect(page.getByRole("heading", { level: 1 })).toBeAttached();
        await check(page);
      });
    }

    for (const path of ["/it/movies/27205?play=1", "/it/tv/1396?season=1&episode=1"]) {
      test(path, async ({ page }) => {
        await page.goto(path);
        // Without a click the browser almost always stops the video from starting by itself, but not every time.
        await expect(playerOf(page).frame.getByRole("button", { name: /^(Riproduci|Pausa)$/ }).first()).toBeVisible();
        await check(page);
      });
    }

    test("forms with errors", async ({ page }) => {
      await page.goto("/it/signup");
      await page.getByRole("button", { name: "Crea account" }).click();
      await expect(page.getByText("Campo obbligatorio.").first()).toBeVisible();
      await check(page);
    });

    test("search dialog", async ({ page }) => {
      await page.goto("/it/movies");
      const field = await openSearch(page);
      await expect(page.getByRole("option")).toHaveCount(6);
      await check(page);
      await field.fill("matrix");
      await expect(page.getByRole("option", { name: /^Matrix/ })).toBeVisible();
      await expect(page.getByRole("status")).toHaveText("1 titolo trovato");
      await check(page);
    });

    test("menus of a guest and of a user", async ({ page }) => {
      await page.goto("/it/movies");
      await page.getByRole("button", { name: "Lingua e tema" }).click();
      await expect(page.getByRole("menu")).toBeVisible();
      await check(page, { isMenuOpen: true });
      await signUp(page, "/movies");
      await page.getByRole("button", { name: /account di Ada/ }).click();
      await expect(page.getByRole("menu")).toBeVisible();
      await check(page, { isMenuOpen: true });
    });

    test("list of the seasons", async ({ page }) => {
      await page.goto("/it/tv/1396");
      await page.getByRole("combobox", { name: "Stagione" }).click();
      await checkOpenList(page);
    });

    test("profile and settings", async ({ page }) => {
      await signUp(page, "/profile");
      await expect(page.getByText("Non hai ancora preferiti")).toBeVisible();
      await check(page);
      await page.goto("/it/settings");
      await expect(page.getByLabel("Nome", { exact: true })).toHaveValue("Ada");
      await check(page);
      await page.getByRole("button", { name: "Elimina l'account" }).click();
      await expect(page.getByRole("alertdialog")).toBeVisible();
      await check(page);
    });

    test("started titles, and the message after taking one off", async ({ page }) => {
      await signUp(page);
      await saveProgress(page, "movie/27205", { positionSeconds: 12, durationSeconds: 30 });
      await saveProgress(page, "tv/1396", { positionSeconds: 30, durationSeconds: 30, seasonNumber: 1, episodeNumber: 1 });
      await page.goto("/it/profile?tab=progress");
      await expect(page.getByRole("article")).toHaveCount(2);
      await check(page);
      await page.goto("/it/tv/1396");
      await expect(page.getByRole("region", { name: "Episodi" })).toContainText("Visto");
      await check(page);
      await page.goto("/it");
      await page.getByRole("button", { name: "Togli Inception da Continua a guardare" }).click();
      await expect(page.getByRole("button", { name: "Annulla" })).toBeVisible();
      await check(page);
    });

    test("question about where to start from", async ({ page }) => {
      await signUp(page);
      await saveProgress(page, "movie/27205", { positionSeconds: 12, durationSeconds: 30 });
      await saveProgress(page, "tv/1396", { positionSeconds: 9, durationSeconds: 30, seasonNumber: 1, episodeNumber: 2 });
      for (const path of ["/it/movies/27205?play=1", "/it/tv/1396?season=1&episode=2"]) {
        await page.goto(path);
        await expect(page.getByRole("group", { name: /^Riprendi da/ })).toBeVisible();
        await check(page);
      }
    });

    test("next episode", async ({ page }) => {
      await page.goto("/it/tv/1396");
      await page.getByRole("link", { name: "Guarda S1:E1" }).click();
      const { seek, frame } = playerOf(page);
      await expect(frame.getByRole("button", { name: "Pausa" })).toBeVisible();
      await seek.press("End");
      // With the focus on the card the countdown waits.
      await page.getByRole("button", { name: "Guarda ora" }).focus();
      await expect(frame.getByRole("button", { name: "Rivedi" })).toBeVisible();
      await check(page);
    });

    test("user list", async ({ page }) => {
      await signInAsAdmin(page, "/admin/users");
      await expect(page.getByRole("table")).toBeVisible();
      await check(page);
    });
  });
}

test("player pages by themselves", async ({ page }) => {
  await page.goto("/embed/movie/27205?lang=en");
  // As above: the video can start by itself.
  await expect(page.getByRole("button", { name: /^(Play|Pause)$/ }).first()).toBeVisible();
  await check(page);
  await page.goto("/embed/tv/1396/2/1?lang=it");
  await expect(page.getByRole("heading", { name: "Non ancora disponibile" })).toBeVisible();
  await check(page);
});
