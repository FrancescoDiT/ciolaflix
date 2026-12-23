import { defineConfig, devices } from "@playwright/test";

const PORT = Number(process.env.E2E_PORT ?? 3210);
const MOCK_PORT = Number(process.env.E2E_MOCK_PORT ?? 4020);
const env = {
  API_REWRITE: "1",
  NEXT_DIST_DIR: ".next-e2e",
  BACKEND_INTERNAL_URL: `http://localhost:${MOCK_PORT}`,
};

/** Tests the production build against the mock, without an external network. */
export default defineConfig({
  testDir: "./e2e",
  fullyParallel: true,
  forbidOnly: Boolean(process.env.CI),
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [["list"], ["html", { open: "never" }]] : "list",
  use: {
    baseURL: `http://localhost:${PORT}`,
    locale: "it-IT",
    trace: "retain-on-failure",
    // As in the browsers people use: a video starts by itself only after a click.
    launchOptions: { args: ["--autoplay-policy=document-user-activation-required"] },
  },
  projects: [
    { name: "desktop", use: { ...devices["Desktop Chrome"], viewport: { width: 1440, height: 900 } } },
    { name: "mobile", use: { ...devices["Desktop Chrome"], viewport: { width: 375, height: 812 }, hasTouch: true, isMobile: true } },
  ],
  webServer: [
    { command: "npm run mock", port: MOCK_PORT, env: { MOCK_PORT: String(MOCK_PORT) } },
    { command: `npm run build && npm run start -- -p ${PORT}`, port: PORT, env, timeout: 240_000 },
  ],
});
