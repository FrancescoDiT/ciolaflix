import AxeBuilder from "@axe-core/playwright";
import type { Page } from "@playwright/test";
import { expect, openMenuOnMobile, signInAsAdmin, signUp, test } from "./fixtures";

async function check(page: Page) {
  await expect(page.locator("main h1, main h2").first()).toBeVisible();
  const { violations } = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa", "best-practice"]).analyze();
  const summary = violations.map(({ id, impact, nodes }) => `${impact} ${id}: ${nodes.map((node) => node.target.join(" ")).join(" | ")}`);
  expect.soft(summary, page.url()).toEqual([]);
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  expect.soft(overflow, `scorrimento orizzontale in ${page.url()}`).toBe(0);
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
  "/it/search?q=errore502",
  "/it/movies/27205",
  "/it/movies/999001",
  "/it/movies/27205?play=1",
  "/it/movies/603?play=1",
  "/it/movies/550?play=1",
  "/it/tv/1396?season=1&episode=1",
  "/it/login",
  "/en/signup",
  "/it/non-esiste",
];

for (const theme of ["dark", "light"]) {
  test.describe(`tema ${theme}`, () => {
    test.beforeEach(({ page }) => page.addInitScript((value) => localStorage.setItem("theme", value), theme));

    for (const path of PUBLIC_PAGES) {
      test(path, async ({ page }) => {
        await page.goto(path);
        await expect(page.locator("html")).toHaveClass(new RegExp(theme));
        await check(page);
      });
    }

    test("moduli con errori", async ({ page }) => {
      await page.goto("/it/signup");
      await page.getByRole("button", { name: "Crea account" }).click();
      await expect(page.getByText("Campo obbligatorio.").first()).toBeVisible();
      await check(page);
    });

    test("menu aperti", async ({ page }) => {
      await page.goto("/it/movies");
      await openMenuOnMobile(page);
      await page.waitForTimeout(400);
      const { violations } = await new AxeBuilder({ page }).analyze();
      expect(violations.map(({ id }) => id)).toEqual([]);
    });

    test("profilo e impostazioni", async ({ page }) => {
      await signUp(page, "/profile");
      await expect(page.getByText("Non hai ancora preferiti")).toBeVisible();
      await check(page);
      await page.goto("/it/settings");
      await expect(page.getByLabel("Nome", { exact: true })).toHaveValue("Ada");
      await check(page);
    });

    test("elenco degli utenti", async ({ page }) => {
      await signInAsAdmin(page, "/admin/users");
      await expect(page.getByRole("table")).toBeVisible();
      await check(page);
    });
  });
}
