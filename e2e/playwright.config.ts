import { defineConfig, devices } from "@playwright/test";

export default defineConfig({
  testDir: "./tests",
  fullyParallel: true,
  forbidOnly: true,
  workers: 4,
  // An intermittent failure here is a flaw to understand, not to retry.
  retries: 0,
  reporter: [["list"], ["html", { open: "never" }]],
  use: {
    ...devices["Desktop Chrome"],
    baseURL: process.env.BASE_URL,
    locale: "it-IT",
    // The simulated platform for the videos signs its own certificate.
    ignoreHTTPSErrors: true,
    trace: "retain-on-failure",
  },
});
