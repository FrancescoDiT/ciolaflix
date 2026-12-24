import type { Page } from "@playwright/test";
import { ADMIN, dropSession, expect, logIn, test } from "./fixtures";

/** Addresses opened from now on, without the reloads of the same one. */
function recordVisits(page: Page) {
  const visits: string[] = [];
  let current = new URL(page.url()).pathname;
  page.on("framenavigated", (frame) => {
    const { pathname } = new URL(frame.url());
    // Next.js writes the same address again when the page becomes interactive.
    if (frame !== page.mainFrame() || pathname === current) return;
    current = pathname;
    visits.push(pathname);
  });
  return visits;
}

test("a row held with the mouse follows the pointer and opens nothing, a click opens the title", async ({ page, isMobile }) => {
  test.skip(isMobile, "On touch screens the browser scrolls the row.");
  await page.goto("/it/movies");
  const row = page.getByRole("region", { name: "Al cinema ora" });
  const track = row.getByRole("list");
  const box = await track.boundingBox();
  if (!box) throw new Error("The row is not on the page.");
  const [x, y] = [box.x + box.width * 0.6, box.y + box.height / 3];
  const visits = recordVisits(page);

  await page.mouse.move(x, y);
  await page.mouse.down();
  for (const distance of [40, 173, 420, 260]) {
    await page.mouse.move(x - distance, y);
    await expect.poll(() => track.evaluate((element) => element.scrollLeft)).toBeCloseTo(distance, 0);
  }
  await page.mouse.up();

  const card = row.getByRole("link").nth(3);
  await card.click();
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  await expect(page).toHaveURL(/\/movies\/\d+$/);
  expect(visits).toHaveLength(1);
});

test("going back finds a row where it was", async ({ page }) => {
  await page.goto("/it/movies");
  const row = page.getByRole("region", { name: "Film popolari" }).getByRole("list");
  const position = () => row.evaluate((track) => Math.round(track.scrollLeft));
  await row.scrollIntoViewIfNeeded();
  await row.evaluate((track) => track.scrollTo({ left: 300 }));
  await expect.poll(position).toBe(300);
  // The place is remembered with the scroll event, which comes one frame later.
  await page.evaluate(() => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))));
  await row.getByRole("link").nth(3).click();
  await expect(page).toHaveURL(/\/movies\/\d+$/);
  await page.goBack();
  await expect(page).toHaveURL("/it/movies");
  await expect.poll(position).toBe(300);
});

test("the featured title changes with a drag that starts on its link, without opening it, and with the arrow keys", async ({ page }) => {
  await page.goto("/it");
  const picker = page.getByRole("group", { name: "Titoli in evidenza" });
  const current = picker.locator("[aria-current=true]");
  await expect(current).toBeVisible();
  const names = await picker.getByRole("button").evaluateAll((marks) => marks.map((mark) => mark.getAttribute("aria-label") ?? ""));
  const [last = "", lastButOne = ""] = names.reverse();
  const visits = recordVisits(page);

  // Dragging to the right goes back: before the first title comes the last one.
  const link = await page.getByRole("link", { name: "Scopri di più" }).boundingBox();
  if (!link) throw new Error("The featured title has no link.");
  const [x, y] = [link.x + link.width / 2, link.y + link.height / 2];
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x + (page.viewportSize()?.width ?? 0) * 0.4, y, { steps: 4 });
  await page.mouse.up();
  await expect(current).toHaveAccessibleName(last);
  await expect(page.getByRole("heading", { level: 2, name: last })).toBeVisible();

  await current.focus();
  await page.keyboard.press("ArrowLeft");
  await expect(current).toHaveAccessibleName(lastButOne);
  await expect(current).toBeFocused();
  await expect(page.getByRole("heading", { level: 2, name: lastButOne })).toBeVisible();
  expect(visits).toEqual([]);
});

test("a swipe moves the row, the featured title or the page, whichever it is meant for", async ({ page, isMobile }) => {
  test.skip(!isMobile, "It needs a touch screen.");
  await page.goto("/it");
  const mark = page.getByRole("group", { name: "Titoli in evidenza" }).locator("[aria-current=true]");
  const first = (await mark.getAttribute("aria-label")) ?? "";
  const track = page.getByRole("region", { name: "Di tendenza questa settimana" }).getByRole("list");
  const pageScroll = () => page.evaluate(() => Math.round(window.scrollY));
  const rowScroll = () => track.evaluate((element) => Math.round(element.scrollLeft));

  // Playwright has taps but no swipes, and the swipe of the browser protocol does nothing on Linux: a finger, one touch at a time.
  const browser = await page.context().newCDPSession(page);
  const swipe = async (x: number, y: number, xDistance: number, yDistance: number) => {
    await browser.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x, y }] });
    for (let share = 0.1; share < 1.05; share += 0.1) {
      const touchPoints = [{ x: x + xDistance * share, y: y + yDistance * share }];
      await browser.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints });
    }
    // Still for a moment before letting go: otherwise the page would go on by itself.
    await page.waitForTimeout(100);
    await browser.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
  };

  await swipe(300, 350, -220, 0);
  await expect(mark).not.toHaveAccessibleName(first);
  expect(await pageScroll()).toBe(0);
  await swipe(200, 500, 0, -300);
  await expect.poll(pageScroll).toBeGreaterThan(250);

  const scrolled = await pageScroll();
  const y = ((await track.boundingBox())?.y ?? 0) + 80;
  await swipe(300, y, -220, 0);
  await expect.poll(rowScroll).toBeGreaterThan(200);
  expect(await pageScroll()).toBe(scrolled);
  await swipe(200, y, 0, -200);
  await expect.poll(pageScroll).toBeGreaterThan(scrolled + 150);
  await expect(page).toHaveURL("/it");
});

const TAGLINES = {
  it: "La piattaforma streaming illegale come la 💩 ma bella come il ☀️.",
  en: "The streaming platform as illegal as 💩 but as beautiful as the ☀️.",
};

for (const locale of ["it", "en"] as const) {
  test(`the original footer is on every page in ${locale}, except the login`, async ({ page }) => {
    const footer = page.getByRole("contentinfo");
    for (const path of ["", "/movies", "/tv?genre=18", "/search?q=matrix", "/movies/27205", "/tv/1396?season=1&episode=1", "/nothing"]) {
      await page.goto(`/${locale}${path}`);
      await expect(footer, path).toContainText(TAGLINES[locale]);
      await expect(footer, path).toContainText("Made with 💜 by Ciolaflix Team");
    }
    await dropSession(page);
    await page.goto(`/${locale}/login`);
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    await expect(footer).toHaveCount(0);
  });
}

test.describe("on the narrowest phones", () => {
  test.use({ viewport: { width: 320, height: 640 } });
  test.skip(({ isMobile }) => !isMobile, "It does not depend on the project.");

  const expectNoSidewaysScroll = async (page: Page, path: string) => {
    await page.goto(path);
    await expect(page.locator("h1").first()).toBeAttached();
    // As far as the page can be scrolled, whatever the zoom that the browser has chosen to fit it.
    expect.soft(await page.evaluate(() => document.documentElement.scrollWidth), path).toBe(320);
  };

  for (const locale of ["it", "en"] as const) {
    test(`no page in ${locale} scrolls sideways`, async ({ page }) => {
      for (const path of [
        "",
        "/movies",
        "/tv?genre=10765",
        "/search",
        "/search?q=matrix",
        "/movies/120",
        "/movies/27205?play=1",
        "/tv/1396",
        "/tv/1396?season=1&episode=2",
        "/nothing",
      ]) {
        await expectNoSidewaysScroll(page, `/${locale}${path}`);
      }
    });

    test.describe("for an administrator", () => {
      test.use({ visitor: "admin" });

      test(`nor do the pages of the account in ${locale}`, async ({ page }) => {
        for (const path of ["/profile", "/settings", "/admin/users"]) await expectNoSidewaysScroll(page, `/${locale}${path}`);
      });
    });

    test.describe("for a guest", () => {
      test.use({ visitor: "guest" });

      test(`nor does the login page in ${locale}`, async ({ page }) => {
        await expectNoSidewaysScroll(page, `/${locale}/login`);
        await expect(page.getByLabel("Email")).toBeVisible();
      });
    });
  }

  test.describe("the superadmin", () => {
    test.use({ visitor: "superadmin" });

    test("manages the users, with dialogs as wide as the screen allows", async ({ page }) => {
      await expectNoSidewaysScroll(page, "/it/admin/users?q=demo");
      const expectInside = async (role: "dialog" | "alertdialog" | "menu") => {
        const box = await page.getByRole(role).boundingBox();
        expect(box!.x).toBeGreaterThanOrEqual(0);
        expect(box!.x + box!.width).toBeLessThanOrEqual(320);
      };
      await page.getByRole("button", { name: "Nuovo utente" }).click();
      await expect(page.getByRole("dialog")).toBeVisible();
      await expectInside("dialog");
      await page.getByRole("dialog").getByRole("button", { name: "Annulla" }).click();
      for (const [action, role] of [["Modifica nome", "dialog"], ["Nuova password", "dialog"], ["Elimina", "alertdialog"]] as const) {
        await page.getByRole("button", { name: "Azioni per Demo User" }).click();
        await expectInside("menu");
        await page.getByRole("menuitem", { name: action }).click();
        await expectInside(role);
        await page.getByRole("button", { name: "Annulla" }).click();
      }
    });
  });
});

/** Words of the title that a line break has cut in two. */
const cutWords = (page: Page) =>
  page.getByRole("heading", { level: 1 }).evaluate(async (heading) => {
    await document.fonts.ready;
    const cut: string[] = [];
    const texts = document.createTreeWalker(heading, NodeFilter.SHOW_TEXT);
    while (texts.nextNode()) {
      const text = texts.currentNode as Text;
      for (const { 0: word, index } of text.data.matchAll(/\S+/g)) {
        const range = document.createRange();
        range.setStart(text, index);
        range.setEnd(text, index + word.length);
        if (new Set([...range.getClientRects()].map(({ top }) => Math.round(top))).size > 1) cut.push(word);
      }
    }
    return cut;
  });

for (const width of [320, 375]) {
  test.describe(`titles on a phone ${width} px wide`, () => {
    test.use({ viewport: { width, height: 740 } });
    test.skip(({ isMobile }) => !isMobile, "It does not depend on the project.");

    for (const section of ["/it/movies", "/it/tv", "/en/movies", "/en/tv"]) {
      test(`no genre of ${section} has a word cut in two`, async ({ page }) => {
        await page.goto(section);
        const genres = page.getByRole("navigation", { name: /^Gen/ }).getByRole("link");
        await expect(genres.first()).toBeVisible();
        const names = await genres.allTextContents();
        expect(names.length).toBeGreaterThan(15);
        // From one genre to the next the page stays, and so does the row of the links.
        for (const [index, name] of names.entries()) {
          if (index > 0) await genres.nth(index).press("Enter");
          await expect(genres.nth(index)).toHaveAttribute("aria-current", "page");
          if (index > 0) await expect(page.getByRole("heading", { level: 1, name, exact: true })).toBeVisible();
          expect.soft(await cutWords(page), name).toEqual([]);
        }
      });
    }
  });
}

test("the title of a search takes two lines at most, whatever its length", async ({ page }) => {
  for (const query of ["matrix", "w".repeat(100), "il signore degli anelli la compagnia dell'anello ".repeat(2).trim()]) {
    await page.goto(`/it/search?${new URLSearchParams({ q: query })}`);
    const lines = await page.getByRole("heading", { level: 1 }).evaluate((title) => title.clientHeight / parseFloat(getComputedStyle(title).lineHeight));
    expect(Math.round(lines), query).toBeLessThanOrEqual(2);
  }
});

test("on touch screens the whole title of a card opens it, also where it runs under the area to press of the icon", async ({ page, isMobile }) => {
  test.skip(!isMobile, "with a mouse the icons are on the image");
  await page.setViewportSize({ width: 320, height: 640 });
  await page.goto("/it/movies?genre=35");
  await expect(page.locator("main li h3").first()).toBeVisible();
  const pressed = await page.locator("main li h3").evaluateAll((titles) =>
    titles.flatMap((title) => {
      const link = title.querySelector("a")!;
      const text = document.createRange();
      text.selectNodeContents(link);
      title.scrollIntoView({ block: "center" });
      return [...text.getClientRects()]
        // The lines after the third are cut.
        .filter(({ width, bottom }) => width > 0 && bottom < title.getBoundingClientRect().bottom + 1)
        .map(({ right, top, bottom }) => ({
          title: link.textContent,
          opens: [top + 3, bottom - 3].every((y) => link.contains(document.elementFromPoint(right - 2, y))),
        }));
    }),
  );
  expect(pressed.length).toBeGreaterThan(5);
  expect(pressed.filter(({ opens }) => !opens)).toEqual([]);
});

test("the search has a single way in: a button in the top bar, on phones a link in the one at the bottom", async ({ page, isMobile }) => {
  await page.goto("/it/movies");
  const button = page.getByRole("button", { name: "Cerca un titolo" });
  const link = page.getByRole("link", { name: "Cerca", exact: true });
  await expect(button).toBeVisible({ visible: !isMobile });
  await expect(link).toBeVisible({ visible: isMobile });
  if (!isMobile) return;
  await link.click();
  await expect(page).toHaveURL("/it/search");
  await expect(page.getByRole("searchbox", { name: "Cerca film e serie TV" })).toBeVisible();
});

test("the top bar is see-through at the top of the page, and has a solid strip behind it while the page is scrolled", async ({ page }) => {
  await page.goto("/it/movies");
  /** What is on the screen between the blocks of the bar, in the middle of its height. */
  const behind = () =>
    page.getByRole("banner").evaluate((bar) => {
      const { width, height } = bar.getBoundingClientRect();
      const element = document.elementFromPoint(width / 2, height / 2);
      return element && bar.contains(element) ? getComputedStyle(element).backgroundColor : "page";
    });
  const INK = "rgb(21, 14, 56)";
  expect(await behind()).toBe("page");
  await page.evaluate(() => window.scrollTo(0, 1));
  await expect.poll(behind).toBe(INK);
  await page.evaluate(() => window.scrollTo(0, 700));
  expect(await behind()).toBe(INK);
  await page.evaluate(() => window.scrollTo(0, 0));
  await expect.poll(behind).toBe("page");
});

test("on a tablet the whole featured scene is on the first screen", async ({ page }) => {
  await page.setViewportSize({ width: 768, height: 1024 });
  await page.goto("/it");
  const bar = await page.getByRole("navigation", { name: "Navigazione principale" }).boundingBox();
  const marks = await page.getByRole("group", { name: "Titoli in evidenza" }).boundingBox();
  expect(marks!.y + marks!.height).toBeLessThan(bar!.y);
});

test("a poster in place of the backdrop is shown whole", async ({ page }) => {
  for (const [width, height] of [[375, 812], [844, 390], [768, 1024], [1440, 900]] as const) {
    await page.setViewportSize({ width, height });
    await page.goto("/it/movies/120");
    const box = await page.locator("main img").first().boundingBox();
    expect(box!.width / box!.height, `${width}x${height}`).toBeCloseTo(2 / 3, 1);
    expect(box!.x + box!.width).toBeLessThan(width);
  }
});

test.describe("on a phone held sideways", () => {
  test.use({ viewport: { width: 844, height: 390 } });
  test.skip(({ isMobile }) => !isMobile, "It needs a touch screen.");

  const navigation = (page: Page) => page.getByRole("navigation", { name: "Navigazione principale" });

  test("the marks of the featured titles are above the bar at the bottom", async ({ page }) => {
    await page.goto("/it");
    const bar = await page.getByRole("navigation", { name: "Navigazione principale" }).boundingBox();
    const marks = await page.getByRole("group", { name: "Titoli in evidenza" }).boundingBox();
    if (!bar || !marks) throw new Error("The bar or the marks are not on the page.");
    expect(marks.y + marks.height).toBeLessThanOrEqual(bar.y);
  });

  test("the title and what it offers are on the first screen, on the home page too", async ({ page }) => {
    for (const [path, level] of [["/it", 2], ["/it/movies/27205", 1]] as const) {
      await page.goto(path);
      const scene = page.getByRole(path === "/it" ? "region" : "article", { name: path === "/it" ? "In evidenza" : "Inception" });
      const offer = path === "/it" ? scene.getByRole("link", { name: "Scopri di più" }) : scene.getByText("Non ancora disponibile");
      const bar = await navigation(page).boundingBox();
      expect(bar?.y, path).toBeGreaterThan(300);
      for (const part of [scene.getByRole("heading", { level }), offer]) {
        const box = await part.boundingBox();
        expect((box?.y ?? 0) + (box?.height ?? 390), path).toBeLessThanOrEqual(bar?.y ?? 0);
      }
    }
  });
});

test("the keyboard can skip the bar", async ({ page }) => {
  await page.goto("/it/movies");
  await page.keyboard.press("Tab");
  await expect(page.getByRole("link", { name: "Vai al contenuto" })).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(page.locator("#content")).toBeFocused();
});

/** Goes through the whole page with Tab. Returns what took the focus, and whether all of it could be seen. */
async function walk(page: Page) {
  const MAX_STOPS = 200;
  const stops: { name: string | null; isInView: boolean }[] = [];
  await page.locator("#content").focus();
  while (stops.length < MAX_STOPS) {
    await page.keyboard.press("Tab");
    const stop = await page.evaluate(() => {
      const element = document.activeElement;
      if (!element || element === document.body) return null;
      const { left, right, top, bottom } = element.getBoundingClientRect();
      const isInside = left >= 0 && right <= window.innerWidth && top >= 0 && bottom <= window.innerHeight;
      const bar = document.elementFromPoint((left + right) / 2, (top + bottom) / 2)?.closest("body > header, body > nav");
      return { name: element.getAttribute("aria-label") ?? element.textContent, isInView: isInside && (!bar || bar.contains(element)) };
    });
    if (!stop) return stops;
    stops.push(stop);
  }
  throw new Error("The keyboard never gets to the end of the page.");
}

for (const [path, sections] of [
  ["/it", ["In evidenza questa settimana", "Di tendenza questa settimana", "Film di tendenza", "Serie TV di tendenza", "Serie TV per genere"]],
  ["/it/movies?genre=18", ["Drammatico"]],
] as const) {
  test(`in ${path} whatever takes the keyboard focus comes into view, clear of the bars`, async ({ page }) => {
    await page.goto(path);
    // The page arrives in pieces: the keyboard would get to the end before the end is there.
    for (const name of sections) await expect(page.getByRole("heading", { name, exact: true }).first()).toBeAttached();
    const stops = await walk(page);
    expect(stops.length).toBeGreaterThan(20);
    expect(stops.filter(({ isInView }) => !isInView)).toEqual([]);
  });
}

/** The page has arrived and an animated scroll, if there were one, would be over. */
async function expectAtTheTop(page: Page) {
  await expect(page.getByRole("heading", { level: 1 })).toBeInViewport();
  const positions = await page.evaluate(async () => {
    const seen = new Set<number>();
    const start = performance.now();
    while (performance.now() - start < 700) {
      seen.add(window.scrollY);
      await new Promise(requestAnimationFrame);
    }
    return [...seen];
  });
  expect(positions).toEqual([0]);
}

test.describe("after login", () => {
  test.use({ visitor: "guest" });

  for (const path of ["/profile", "/settings", "/admin/users"]) {
    test(`${path} opens at the top`, async ({ page }) => {
      await page.goto(`/it${path}`);
      await logIn(page, ADMIN);
      await expectAtTheTop(page);
    });
  }
});

test("the navigation leads to the top of another page", async ({ page }) => {
  await page.goto("/it");
  await page.evaluate(() => window.scrollTo(0, 900));
  const navigation = page.getByRole("navigation", { name: "Navigazione principale" });
  await expect(navigation).toHaveCount(1);
  await navigation.getByRole("link", { name: "Film", exact: true }).click();
  await expect(page).toHaveURL("/it/movies");
  await expect(navigation.getByRole("link", { name: "Film", exact: true })).toHaveAttribute("aria-current", "page");
  await expect(page.getByRole("heading", { level: 1, name: "Film" })).toBeInViewport();
  await expectAtTheTop(page);
});
