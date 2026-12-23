import type { Page } from "@playwright/test";
import { expect, openSearch, playerOf, saveProgress, signUp, tabTo, test } from "./fixtures";

const isFullscreen = (page: Page) => page.evaluate(() => document.fullscreenElement?.matches("[data-player-screen]") ?? false);

/** Opens an episode from the page of its show: the browser lets a video start by itself only after a click. */
async function openEpisode(page: Page, name: RegExp) {
  await page.goto("/it/tv/1396");
  await page.getByRole("link", { name }).click();
  await playerOf(page).expectPlaying();
}

test("watches, closes and resumes from the same point", async ({ page }) => {
  await signUp(page, "/tv/1396");
  await page.getByRole("link", { name: "Guarda S1:E1" }).click();
  await playerOf(page).expectPlaying();
  // The keys work at once: the focus is already in the player.
  await page.keyboard.press("ArrowRight");
  await expect.poll(playerOf(page).currentTime).toBeGreaterThanOrEqual(10);
  const saved = page.waitForResponse((response) => response.request().method() === "PUT" && response.url().includes("/me/progress/"));
  await page.getByRole("link", { name: "Chiudi il player" }).click();
  expect((await saved).status()).toBe(204);

  await page.goto("/it");
  const continueWatching = page.getByRole("region", { name: "Continua a guardare" });
  await expect(continueWatching).toContainText("S1:E1");
  await continueWatching.getByRole("link", { name: "Breaking Bad" }).click();
  await playerOf(page).expectPlaying();
  expect(await playerOf(page).currentTime()).toBeGreaterThanOrEqual(10);

  await page.goto("/it/tv/1396");
  await page.getByRole("link", { name: /^Riprendi S1:E1 da 0:1/ }).click();
  await playerOf(page).expectPlaying();
  expect(await playerOf(page).currentTime()).toBeGreaterThanOrEqual(10);
});

test("asks where to start from only when the address does not say it", async ({ page }) => {
  await signUp(page);
  await saveProgress(page, "movie/27205", { positionSeconds: 12, durationSeconds: 30 });
  await page.goto("/it/movies/27205?play=1");
  await page.getByRole("group", { name: "Riprendi da 0:12?" }).getByRole("button", { name: "Dall'inizio" }).click();
  await playerOf(page).expectPlaying();
  expect(await playerOf(page).currentTime()).toBeLessThan(10);

  await page.goto("/it/movies/27205");
  await page.getByRole("link", { name: "Riprendi da 0:12" }).click();
  await playerOf(page).expectPlaying();
  expect(await playerOf(page).currentTime()).toBeGreaterThanOrEqual(12);
  await expect(page.getByRole("group", { name: /Riprendi da/ })).toBeHidden();
});

test("the next episode starts by itself, still in full screen", async ({ page }) => {
  await openEpisode(page, /^S1:E1/);
  await playerOf(page).frame.getByRole("button", { name: "Schermo intero" }).click();
  await expect.poll(() => isFullscreen(page)).toBe(true);

  await playerOf(page).seek.press("End");
  const card = page.getByRole("group", { name: /^Prossimo episodio/ });
  await expect(card).toContainText("S1:E2");
  await expect(page).toHaveURL("/it/tv/1396?season=1&episode=2", { timeout: 15_000 });
  await playerOf(page).expectPlaying();
  expect(await isFullscreen(page)).toBe(true);
});

test("the next episode can start at once, and nothing starts by itself when the next one has no video", async ({ page }) => {
  await openEpisode(page, /^S1:E2/);
  const { seek, frame } = playerOf(page);
  await frame.getByRole("button", { name: "Schermo intero" }).click();
  await seek.press("End");
  await page.getByRole("button", { name: "Guarda ora" }).click();
  await expect(page).toHaveURL("/it/tv/1396?season=1&episode=3");
  await playerOf(page).expectPlaying();
  expect(await isFullscreen(page)).toBe(true);

  // In the mock the second season has no video.
  await seek.press("End");
  await expect(frame.getByRole("button", { name: "Rivedi" })).toBeVisible();
  await expect(page.getByRole("group", { name: /^Prossimo episodio/ })).toHaveCount(0);
  await frame.getByRole("button", { name: "Esci da schermo intero" }).click();
  await page.getByRole("link", { name: "Episodio successivo, S2:E1" }).click();
  await expect(page).toHaveURL("/it/tv/1396?season=2&episode=1");
  await expect(page.getByRole("heading", { name: "Non ancora disponibile" })).toBeVisible();
});

for (const isFull of [true, false]) {
  test(`after three episodes by themselves, into the next season, it asks if anyone is watching, ${isFull ? "in full screen" : "in the page"}`, async ({ page }) => {
    test.setTimeout(90_000);
    /** To the end without touching anything, as when nobody is there. */
    const fastForward = () => playerOf(page).frame.locator("video").evaluate((video: HTMLVideoElement) => void (video.playbackRate = 16));
    await page.goto("/it/tv/1399");
    await page.getByRole("link", { name: "Guarda S1:E1" }).click();
    await playerOf(page).expectPlaying();
    if (isFull) await playerOf(page).frame.getByRole("button", { name: "Schermo intero" }).click();
    for (const next of ["season=1&episode=2", "season=1&episode=3", "season=2&episode=1"]) {
      await fastForward();
      await expect(page).toHaveURL(`/it/tv/1399?${next}`, { timeout: 25_000 });
      await playerOf(page).expectPlaying();
      expect(await isFullscreen(page)).toBe(isFull);
    }

    await fastForward();
    const question = page.getByRole("group", { name: "Stai ancora guardando?" });
    await expect(question.getByRole("button", { name: "Continua" })).toBeFocused({ timeout: 25_000 });
    await page.keyboard.press("Enter");
    await expect(page).toHaveURL("/it/tv/1399?season=2&episode=2");
    expect(await isFullscreen(page)).toBe(isFull);
  });
}

test("moves between episodes without closing the player, and going back leads out of it", async ({ page, isMobile }) => {
  await openEpisode(page, /^S1:E1/);
  const others = page.getByRole("navigation", { name: "Altri episodi" });
  await others.getByRole("link", { name: "Episodio successivo, S1:E2" }).click();
  await expect(page).toHaveURL("/it/tv/1396?season=1&episode=2");
  await playerOf(page).expectPlaying();
  await others.getByRole("link", { name: "Episodio precedente, S1:E1" }).click();
  await expect(page).toHaveURL("/it/tv/1396?season=1&episode=1");

  // Beside the player on wide screens, below it on the others.
  const list = page.getByRole("region", { name: "Episodi", exact: true });
  await expect(list).toHaveCount(1);
  await expect(list.getByRole("link", { name: /S1:E1/ })).toHaveAttribute("aria-current", "true");
  await list.getByRole("link", { name: /S1:E3/ }).click();
  await expect(page).toHaveURL("/it/tv/1396?season=1&episode=3");
  await playerOf(page).expectPlaying();
  expect(isMobile || (await page.evaluate(() => window.scrollY)) === 0).toBe(true);

  await page.goBack();
  await expect(page).toHaveURL("/it/tv/1396");
  await expect(page.locator("iframe")).toHaveCount(0);
});

test("another season can be looked at, and started, while an episode plays", async ({ page }) => {
  await page.goto("/it/tv/1399");
  await page.getByRole("link", { name: "Guarda S1:E1" }).click();
  await playerOf(page).expectPlaying();
  const before = await playerOf(page).currentTime();
  const list = page.getByRole("region", { name: "Episodi", exact: true });
  await list.getByRole("combobox", { name: "Stagione" }).click();
  await page.getByRole("option", { name: /^Stagione 2/ }).click();
  await expect(list.getByRole("link", { name: /S2:E1/ })).toBeVisible();
  await expect(page).toHaveURL("/it/tv/1399?season=1&episode=1");
  await expect.poll(() => playerOf(page).currentTime()).toBeGreaterThan(before);

  await list.getByRole("link", { name: /S2:E1/ }).click();
  await expect(page).toHaveURL("/it/tv/1399?season=2&episode=1");
  await playerOf(page).expectPlaying();
});

test("a title without a video says so, in the page and in the player", async ({ page }) => {
  await page.goto("/it/movies/603");
  await expect(page.locator("main").getByText("Non ancora disponibile")).toBeVisible();
  await page.goto("/it/movies/603?play=1");
  await expect(page.getByRole("heading", { name: "Non ancora disponibile" })).toBeVisible();
  await expect(page.locator("iframe")).toHaveCount(0);
});

test("a title starts from the home page, where the position to resume is asked for only once it is on show", async ({ page }) => {
  await signUp(page);
  await saveProgress(page, "movie/27205", { positionSeconds: 12, durationSeconds: 30 });
  const asked: string[] = [];
  page.on("request", (request) => {
    const [, title] = /\/me\/progress\/(.+)/.exec(request.url()) ?? [];
    if (title) asked.push(title);
  });
  await page.goto("/it");
  const featured = page.getByRole("region", { name: "In evidenza" });
  const mark = (name: string) => featured.getByRole("group", { name: "Titoli in evidenza" }).getByRole("button", { name });
  await mark("Inception").click();
  const resume = featured.getByRole("link", { name: "Riprendi da 0:12" });
  await expect(resume).toBeVisible();
  expect(asked).toEqual(["movie/27205"]);
  await resume.click();
  await expect(page).toHaveURL("/it/movies/27205?play=1");
  await playerOf(page).expectPlaying();
  expect(await playerOf(page).currentTime()).toBeGreaterThanOrEqual(12);

  await page.goBack();
  await expect(page).toHaveURL("/it");
  await mark("Il Trono di Spade").click();
  await featured.getByRole("link", { name: "Guarda S1:E1" }).click();
  await expect(page).toHaveURL("/it/tv/1399?season=1&episode=1");
  await playerOf(page).expectPlaying();
});

test("from the home page to a playing video by keyboard only", async ({ page, isMobile }) => {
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

  await tabTo(page, page.getByRole("link", { name: "Guarda", exact: true }));
  await page.keyboard.press("Enter");
  const player = playerOf(page);
  await player.expectPlaying();
  await page.keyboard.press("Space");
  await expect(player.frame.getByRole("button", { name: "Riproduci" })).toBeAttached();
  await page.keyboard.press("Space");
  await expect(player.frame.getByRole("button", { name: "Pausa" })).toBeAttached();

  // Backwards from the video come first its own controls.
  await tabTo(page, page.getByRole("link", { name: "Chiudi il player" }), "Shift+Tab");
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL("/it/movies/27205");
  await expect(page.getByRole("article", { name: "Inception" })).toBeFocused();
});
