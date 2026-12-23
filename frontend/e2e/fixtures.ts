import { test as base, expect, type Locator, type Page } from "@playwright/test";
import { ADMIN_EMAIL, ADMIN_PASSWORD } from "../src/mocks/accounts";

const PIXEL = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPj/HwADBwIAMCbHYQAAAABJRU5ErkJggg==",
  "base64",
);

export const test = base.extend<{ errors: string[] }>({
  // The tests do not need TMDB images: a coloured dot avoids the network.
  page: async ({ page }, provide) => {
    await page.route("**/_next/image?**", (route) => route.fulfill({ contentType: "image/png", body: PIXEL }));
    await provide(page);
  },
  /**
   * Any page error, anything the security policy blocks and any request to another site fails the test. The contract gives a 401
   * to guests and to wrong passwords.
   */
  errors: [
    async ({ page, baseURL }, provide) => {
      const errors: string[] = [];
      page.on("pageerror", (error) => errors.push(String(error)));
      page.on("console", (message) => {
        const isExpected401 =
          message.text().includes("401") && /\/(me|me\/deletion|auth\/refresh|auth\/login)$/.test(message.location().url);
        const isMissingPage = message.text().includes("404");
        if (message.type() === "error" && !isExpected401 && !isMissingPage) errors.push(`${message.text()} ${message.location().url}`);
      });
      // Code that tries what the policy forbids and then does without says nothing in the console.
      await page.addInitScript(() =>
        document.addEventListener("securitypolicyviolation", ({ violatedDirective, blockedURI, sourceFile }) =>
          console.error(`Blocked by the security policy: ${violatedDirective} ${blockedURI} in ${sourceFile}`),
        ),
      );
      page.on("request", (request) => {
        const { protocol, origin } = new URL(request.url());
        if (protocol.startsWith("http") && origin !== baseURL) errors.push(`Request to another site: ${request.url()}`);
      });
      await provide(errors);
      expect(errors).toEqual([]);
    },
    { auto: true },
  ],
});

export { expect };

async function fillLogin(page: Page, email: string, password: string) {
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password", { exact: true }).fill(password);
  await page.locator("main").getByRole("button", { name: "Accedi" }).click();
}

/** From the login page, in Italian. */
export async function logIn(page: Page, { email, password }: { email: string; password: string }) {
  await fillLogin(page, email, password);
  await expect(page).not.toHaveURL(/login/);
}

/** The mock's administrator: exists only there. */
export async function signInAsAdmin(page: Page, next: string) {
  await page.goto(`/it/login?next=${encodeURIComponent(next)}`);
  await logIn(page, { email: ADMIN_EMAIL, password: ADMIN_PASSWORD });
}

const PASSWORD = "test-e2e-password";
const newEmail = () => `e2e-${crypto.randomUUID()}@example.com`;

async function csrfHeaders(page: Page) {
  const cookies = await page.context().cookies();
  return { "X-XSRF-TOKEN": cookies.find(({ name }) => name === "XSRF-TOKEN")?.value ?? "" };
}

/** Each test uses a new user, so they can run together. Without the form, which has tests of its own; then it opens `path`, if given. */
export async function signUp(page: Page, path?: string): Promise<{ email: string; password: string }> {
  const account = { email: newEmail(), password: PASSWORD };
  await page.request.get("/api/v1/auth/csrf");
  const response = await page.request.post("/api/v1/auth/signup", {
    headers: await csrfHeaders(page),
    data: { ...account, firstName: "Ada", lastName: "Example", preferredLocale: "it" },
  });
  expect(response.status()).toBe(201);
  if (path) await page.goto(`/it${path}`);
  return account;
}

/** From the sign-up page, in Italian. */
export async function fillSignUp(page: Page) {
  await page.getByLabel("Nome", { exact: true }).fill("Ada");
  await page.getByLabel("Cognome").fill("Example");
  await page.getByLabel("Email").fill(newEmail());
  await page.getByLabel("Password", { exact: true }).fill(PASSWORD);
  await page.getByRole("button", { name: "Crea account" }).click();
  await expect(page).not.toHaveURL(/signup/);
}

/**
 * Opens the search dialog: with its button, or with the keyboard on phones, where the bar at the bottom leads to the search page
 * instead. The menu beside it is there once the page listens to the keys.
 */
export async function openSearch(page: Page) {
  await expect(page.getByRole("button", { name: /^Lingua e tema$|account di/ })).toBeVisible();
  const button = page.getByRole("button", { name: "Cerca un titolo" });
  if (await button.isVisible()) await button.click();
  else await page.keyboard.press("ControlOrMeta+k");
  const field = page.getByRole("combobox", { name: "Cerca film e serie TV" });
  await expect(field).toBeFocused();
  return field;
}

/** Leave the page first: removing the cookies during a load would cause a 401 that no user sees. */
export async function dropSession(page: Page) {
  await page.goto("about:blank");
  await page.context().clearCookies();
}

type SavedPosition = { positionSeconds: number; durationSeconds: number; seasonNumber?: number; episodeNumber?: number };

/** Saves a position as the player does, without the time it takes to watch. `title` is such as "movie/27205". */
export async function saveProgress(page: Page, title: string, data: SavedPosition) {
  const response = await page.request.put(`/api/v1/me/progress/${title}`, { headers: await csrfHeaders(page), data });
  expect(response.status()).toBe(204);
}

/** The player is a page of its own, shown in a frame. */
export function playerOf(page: Page) {
  const frame = page.frameLocator("iframe");
  const video = frame.locator("video");
  return {
    frame,
    seek: frame.getByRole("slider", { name: "Posizione" }),
    currentTime: () => video.evaluate((element: HTMLVideoElement) => element.currentTime),
    /** Playing for real: the time goes on. */
    async expectPlaying() {
      await expect(frame.getByRole("button", { name: "Pausa" })).toBeAttached();
      const start = await this.currentTime();
      await expect.poll(this.currentTime).toBeGreaterThan(start);
    },
  };
}

/** Presses the key until the element has the focus, as anyone without a mouse has to. */
export async function tabTo(page: Page, target: Locator, key: "Tab" | "Shift+Tab" = "Tab") {
  const MAX_STOPS = 40;
  await expect(target).toBeVisible();
  for (let stop = 0; stop < MAX_STOPS; stop++) {
    await page.keyboard.press(key);
    if (await target.evaluate((element) => element === element.ownerDocument.activeElement)) return;
  }
  await expect(target).toBeFocused();
}
