import { expect, openSearch, tabTo, test } from "./fixtures";

test("moves between episodes without closing the player, and going back leads out of it", async ({ page, isMobile }) => {
  await page.goto("/it/tv/1396");
  await page.getByRole("link", { name: /^S1:E1/ }).click();
  const others = page.getByRole("navigation", { name: "Altri episodi" });
  await others.getByRole("link", { name: "Episodio successivo, S1:E2" }).click();
  await expect(page).toHaveURL("/it/tv/1396?season=1&episode=2");
  await others.getByRole("link", { name: "Episodio precedente, S1:E1" }).click();
  await expect(page).toHaveURL("/it/tv/1396?season=1&episode=1");

  // Beside the player on wide screens, below it on the others.
  const list = page.getByRole("region", { name: "Episodi", exact: true });
  await expect(list).toHaveCount(1);
  await expect(list.getByRole("link", { name: /S1:E1/ })).toHaveAttribute("aria-current", "true");
  await list.getByRole("link", { name: /S1:E3/ }).click();
  await expect(page).toHaveURL("/it/tv/1396?season=1&episode=3");
  expect(isMobile || (await page.evaluate(() => window.scrollY)) === 0).toBe(true);

  await page.goBack();
  await expect(page).toHaveURL("/it/tv/1396");
  await expect(page.getByRole("link", { name: "Chiudi il player" })).toHaveCount(0);
});

test("another season can be looked at, and opened, from the page of an episode", async ({ page }) => {
  await page.goto("/it/tv/1399");
  await page.getByRole("link", { name: /^S1:E1/ }).click();
  // The page of the show has a list of its own, where another season changes the address.
  await expect(page.getByRole("link", { name: "Chiudi il player" })).toBeVisible();
  const list = page.getByRole("region", { name: "Episodi", exact: true });
  await list.getByRole("combobox", { name: "Stagione" }).click();
  await page.getByRole("option", { name: /^Stagione 2/ }).click();
  await expect(list.getByRole("link", { name: /S2:E1/ })).toBeVisible();
  await expect(page).toHaveURL("/it/tv/1399?season=1&episode=1");

  await list.getByRole("link", { name: /S2:E1/ }).click();
  await expect(page).toHaveURL("/it/tv/1399?season=2&episode=1");
  await expect(page.getByRole("heading", { name: "Non ancora disponibile" })).toBeVisible();
});

test("without an external player a title says so, in the page and in the player", async ({ page }) => {
  await page.goto("/it/movies/603");
  await expect(page.locator("main").getByText("Non ancora disponibile")).toBeVisible();
  await page.goto("/it/movies/603?play=1");
  await expect(page.getByRole("heading", { name: "Non ancora disponibile" })).toBeVisible();
  await expect(page.locator("iframe")).toHaveCount(0);
});

test("from the home page to a title by keyboard only", async ({ page, isMobile }) => {
  await page.goto("/it");
  await page.keyboard.press("Tab");
  await expect(page.getByRole("link", { name: "Vai al contenuto" })).toBeFocused();
  if (isMobile) {
    await openSearch(page);
  } else {
    await tabTo(page, page.getByRole("button", { name: "Cerca un titolo" }));
    await page.keyboard.press("Enter");
    await expect(page.getByRole("combobox", { name: "Cerca film e serie TV" })).toBeFocused();
  }
  await page.keyboard.type("inception");
  const result = page.getByRole("option", { name: /^Inception/ });
  await expect(result).toBeVisible();
  await page.keyboard.press("ArrowDown");
  await expect(result).toHaveAttribute("aria-selected", "true");
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL("/it/movies/27205");
});
