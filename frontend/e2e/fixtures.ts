import { test as base, expect, type APIRequestContext, type Locator, type Page } from "@playwright/test";
import { ADMIN_EMAIL, ADMIN_PASSWORD, SUPERADMIN_EMAIL, SUPERADMIN_PASSWORD } from "../src/mocks/accounts";

const PIXEL = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPj/HwADBwIAMCbHYQAAAABJRU5ErkJggg==",
  "base64",
);

type Account = { email: string; password: string };

/** The mock's administrators: they exist only there. */
export const ADMIN: Account = { email: ADMIN_EMAIL, password: ADMIN_PASSWORD };
export const SUPERADMIN: Account = { email: SUPERADMIN_EMAIL, password: SUPERADMIN_PASSWORD };

type Fixtures = { visitor: "guest" | "user" | "admin" | "superadmin"; account: Account; errors: string[] };

export const test = base.extend<Fixtures>({
  /** Who opens the pages. Only the login page is open to a guest. */
  visitor: ["user", { option: true }],
  /** A new one for each test, so they can run together. A guest has it too, to log in with. */
  account: async ({ visitor, playwright, baseURL }, provide) => {
    if (visitor === "admin" || visitor === "superadmin") return provide(visitor === "admin" ? ADMIN : SUPERADMIN);
    const administration = await playwright.request.newContext({ baseURL });
    await openSession(administration, ADMIN);
    await provide(await createUser(administration));
    await administration.dispose();
  },
  page: async ({ page, visitor, account }, provide) => {
    // The tests do not need TMDB images: a coloured dot avoids the network.
    await page.route("**/_next/image?**", (route) => route.fulfill({ contentType: "image/png", body: PIXEL }));
    if (visitor !== "guest") await openSession(page.request, account);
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
export async function logIn(page: Page, { email, password }: Account) {
  await fillLogin(page, email, password);
  await expect(page).not.toHaveURL(/login/);
}

async function csrfHeaders(request: APIRequestContext) {
  const { cookies } = await request.storageState();
  return { "X-XSRF-TOKEN": cookies.find(({ name }) => name === "XSRF-TOKEN")?.value ?? "" };
}

/** Without the form, which has tests of its own. */
async function openSession(request: APIRequestContext, account: Account) {
  await request.get("/api/v1/auth/csrf");
  const response = await request.post("/api/v1/auth/login", { headers: await csrfHeaders(request), data: { ...account, rememberMe: false } });
  expect(response.status()).toBe(200);
}

/** `request` has the session of an administrator. */
async function createUser(request: APIRequestContext): Promise<Account> {
  const account = { email: `e2e-${crypto.randomUUID()}@example.com`, password: "test-e2e-password" };
  const data = { ...account, firstName: "Ada", lastName: "Example", preferredLocale: "it" };
  const response = await request.post("/api/v1/admin/users", { headers: await csrfHeaders(request), data });
  expect(response.status()).toBe(201);
  return account;
}

/** The access lasts a few minutes, then only the browser can renew it. */
export const expireAccess = (page: Page) => page.context().clearCookies({ name: "ciolaflix_access" });

/**
 * Opens the search dialog: with its button, or with the keyboard on phones, where the bar at the bottom leads to the search page
 * instead. The menu beside it is there once the page listens to the keys.
 */
export async function openSearch(page: Page) {
  await expect(page.getByRole("button", { name: /account di/ })).toBeVisible();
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
  const response = await page.request.put(`/api/v1/me/progress/${title}`, { headers: await csrfHeaders(page.request), data });
  expect(response.status()).toBe(204);
}

/** Presses Tab until the element has the focus, as anyone without a mouse has to. */
export async function tabTo(page: Page, target: Locator) {
  const MAX_STOPS = 40;
  await expect(target).toBeVisible();
  for (let stop = 0; stop < MAX_STOPS; stop++) {
    await page.keyboard.press("Tab");
    if (await target.evaluate((element) => element === element.ownerDocument.activeElement)) return;
  }
  await expect(target).toBeFocused();
}
