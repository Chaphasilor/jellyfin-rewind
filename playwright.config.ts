import { defineConfig, devices } from "@playwright/test";

const baseURL = process.env.E2E_BASE_URL ?? "http://localhost:4173";

export default defineConfig({
  testDir: "./tests/e2e",
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 2 : 0,
  workers: process.env.CI ? 2 : undefined,
  reporter: process.env.CI ? [["list"], ["html", { open: "never" }]] : "list",
  // Defaults are too tight when the real-Jellyfin spec runs alongside the
  // mock suite on a busy machine.
  timeout: 60_000,
  expect: { timeout: 10_000 },
  use: {
    baseURL,
    trace: "on-first-retry",
    screenshot: "only-on-failure",
  },
  projects: [
    {
      name: "chromium",
      use: { ...devices["Desktop Chrome"] },
    },
  ],
  // Builds the app and serves the static output. Set E2E_BASE_URL to test
  // against an already running (or deployed) instance instead.
  webServer: process.env.E2E_BASE_URL ? undefined : {
    command: "npm run build && npm run preview",
    url: "http://localhost:4173/welcome",
    reuseExistingServer: !process.env.CI,
    timeout: 180_000,
  },
});
