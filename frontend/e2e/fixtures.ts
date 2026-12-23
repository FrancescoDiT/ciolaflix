import { test as base, expect, type Page } from "@playwright/test";
import { ADMIN_EMAIL, ADMIN_PASSWORD } from "../src/mocks/accounts";

const PIXEL = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPj/HwADBwIAMCbHYQAAAABJRU5ErkJggg==",
  "base64",
);

export const test = base.extend<{ errors: string[] }>({
  // Le immagini di TMDB non servono alle prove: un punto colorato evita la rete.
  page: async ({ page }, provide) => {
    await page.route("**/_next/image?**", (route) => route.fulfill({ contentType: "image/png", body: PIXEL }));
    await provide(page);
  },
  /** Ogni errore della pagina fa fallire la prova. I 401 di un ospite sono previsti dal contratto. */
  errors: [
    async ({ page }, provide) => {
      const errors: string[] = [];
      page.on("pageerror", (error) => errors.push(String(error)));
      page.on("console", (message) => {
        const isGuest401 = message.text().includes("401") && /\/(me|auth\/refresh)$/.test(message.location().url);
        const isMissingPage = message.text().includes("404");
        if (message.type() === "error" && !isGuest401 && !isMissingPage) errors.push(message.text());
      });
      await provide(errors);
      expect(errors).toEqual([]);
    },
    { auto: true },
  ],
});

export { expect };

/** Amministratore del mock: esiste solo lì. */
export async function signInAsAdmin(page: Page, next: string) {
  await page.goto(`/it/login?next=${encodeURIComponent(next)}`);
  await page.getByLabel("Email").fill(ADMIN_EMAIL);
  await page.getByLabel("Password", { exact: true }).fill(ADMIN_PASSWORD);
  await page.locator("main").getByRole("button", { name: "Accedi" }).click();
  await expect(page).not.toHaveURL(/login/);
}

const PASSWORD = "prova-e2e-password";

/** Ogni prova usa un utente nuovo, così possono girare insieme. */
export async function signUp(page: Page, next = "/"): Promise<{ email: string; password: string }> {
  const email = `e2e-${crypto.randomUUID()}@example.com`;
  await page.goto(`/it/signup?next=${encodeURIComponent(next)}`);
  await page.getByLabel("Nome", { exact: true }).fill("Ada");
  await page.getByLabel("Cognome").fill("Esempio");
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password", { exact: true }).fill(PASSWORD);
  await page.getByRole("button", { name: "Crea account" }).click();
  await expect(page).not.toHaveURL(/signup/);
  return { email, password: PASSWORD };
}

export async function openMenuOnMobile(page: Page) {
  const menu = page.getByRole("button", { name: /Apri il menu|Open menu/ });
  if (await menu.isVisible()) await menu.click();
}

/** Prima si lascia la pagina: togliere i cookie durante un caricamento produrrebbe un 401 che nessun utente vede. */
export async function dropSession(page: Page) {
  await page.goto("about:blank");
  await page.context().clearCookies();
}
