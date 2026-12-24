import AxeBuilder from "@axe-core/playwright";
import type { Page } from "@playwright/test";
import { expect, openSearch, saveProgress, test } from "./fixtures";

const TAGS = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa", "best-practice"];

// Without animations the colours are the final ones as soon as something appears.
test.use({ contextOptions: { reducedMotion: "reduce" } });

type CheckOptions = {
  /** An open menu. Radix puts it at the end of the body, outside the landmarks, and moves the focus into it. */
  isMenuOpen?: boolean;
  /** Only this part of the page. */
  within?: string;
};

/** Every rule on the page, then its width. */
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

const PAGES = [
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
  "/it/tv/1396?season=1&episode=1",
  "/it/does-not-exist",
];

for (const theme of ["dark", "light"]) {
  test.describe(`${theme} theme`, () => {
    test.beforeEach(({ page }) => page.addInitScript((value) => localStorage.setItem("theme", value), theme));

    for (const path of PAGES) {
      test(path, async ({ page }) => {
        await page.goto(path);
        await expect(page.locator("html")).toHaveClass(new RegExp(theme));
        await expect(page.getByRole("heading", { level: 1 })).toBeAttached();
        await check(page);
      });
    }

    test.describe("login page", () => {
      test.use({ visitor: "guest" });

      test("as it opens, with its menu, and with errors", async ({ page }) => {
        await page.goto("/it/login");
        await expect(page.getByLabel("Email")).toBeVisible();
        await check(page);
        await page.getByRole("button", { name: "Lingua e tema" }).click();
        await expect(page.getByRole("menu")).toBeVisible();
        await check(page, { isMenuOpen: true });
        await page.keyboard.press("Escape");
        await page.locator("main").getByRole("button", { name: "Accedi" }).click();
        await expect(page.getByText("Campo obbligatorio.").first()).toBeVisible();
        await check(page);
      });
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

    test("menu of a user", async ({ page }) => {
      await page.goto("/it/movies");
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
      await page.goto("/it/profile");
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
      await saveProgress(page, "movie/27205", { positionSeconds: 12, durationSeconds: 30 });
      await saveProgress(page, "tv/1396", { positionSeconds: 30, durationSeconds: 30, seasonNumber: 1, episodeNumber: 1 });
      await page.goto("/it/profile?tab=progress");
      await expect(page.getByRole("article")).toHaveCount(2);
      await check(page);
      await page.goto("/it/tv/1396");
      await expect(page.getByRole("region", { name: "Episodi" })).toContainText("Visto");
      await check(page);
      await page.goto("/it");
      await expect(page.getByRole("heading", { level: 1 })).toBeAttached();
      await page.getByRole("button", { name: "Togli Inception da Continua a guardare" }).click();
      await expect(page.getByRole("button", { name: "Annulla" })).toBeVisible();
      await check(page);
    });

    test.describe("user list", () => {
      test.use({ visitor: "superadmin" });

      test("with its dialogs", async ({ page }) => {
        await page.goto("/it/admin/users?q=demo");
        await expect(page.getByRole("table")).toBeVisible();
        await check(page);

        await page.getByRole("button", { name: "Nuovo utente" }).click();
        const dialog = page.getByRole("dialog", { name: "Nuovo utente" });
        await dialog.getByRole("button", { name: "Crea account" }).click();
        await expect(dialog.getByText("Campo obbligatorio.")).toHaveCount(4);
        await check(page);
        await dialog.getByRole("combobox", { name: "Ruolo" }).click();
        await checkOpenList(page);
        await page.keyboard.press("Escape");
        await dialog.getByRole("button", { name: "Annulla" }).click();

        for (const [action, role] of [["Modifica nome", "dialog"], ["Nuova password", "dialog"], ["Elimina", "alertdialog"]] as const) {
          await page.getByRole("button", { name: "Azioni per Demo User" }).click();
          await expect(page.getByRole("menu")).toBeVisible();
          await check(page, { isMenuOpen: true });
          await page.getByRole("menuitem", { name: action }).click();
          await expect(page.getByRole(role)).toBeVisible();
          await check(page);
          await page.getByRole("button", { name: "Annulla" }).click();
          await expect(page.getByRole(role)).toBeHidden();
        }
      });
    });
  });
}
