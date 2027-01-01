import {
  ADMIN_TOKEN,
  expect,
  launchRewind,
  processReportAndReachLaunch,
  signInWithStoredSession,
  startAsAdmin,
  test,
} from "./fixtures";

test.describe("launch page", () => {
  test("redirects to welcome when there is no report", async ({ page }) => {
    await page.goto("/launch");
    await expect(page).toHaveURL(/\/welcome$/);
  });

  test("restores the session when reloading without a report", async ({ page, jellyfinServer }) => {
    jellyfinServer.libraries = [];
    await signInWithStoredSession(page, ADMIN_TOKEN);
    await page.goto("/launch");
    await expect(page).toHaveURL(/\/loading$/);
  });

  test("reuses the stored report when reloading the launch page", async ({ page, jellyfinServer }) => {
    jellyfinServer.devices = [];
    await startAsAdmin(page);
    await processReportAndReachLaunch(page);

    jellyfinServer.libraries = [];
    await page.reload();
    await page.waitForLoadState("networkidle");

    await expect(page).toHaveURL(/\/launch$/);
    await expect(
      page.getByRole("heading", { name: "Your Rewind Report is ready!" }),
    ).toBeVisible();
  });

  test("ignores a stored report from a different year", async ({ page, jellyfinServer }) => {
    jellyfinServer.devices = [];
    await startAsAdmin(page);
    await processReportAndReachLaunch(page);

    await page.evaluate(() => {
      const stored = JSON.parse(localStorage.getItem("rewindReport")!);
      stored.jellyfinRewindReport.year -= 1;
      localStorage.setItem("rewindReport", JSON.stringify(stored));
    });
    jellyfinServer.libraries = [];

    await page.reload();
    await expect(page).toHaveURL(/\/loading$/);
    await expect(page.getByText("No libraries found")).toBeVisible();
  });

  test("shows the report ready screen and launches the rewind", async ({ page, jellyfinServer }) => {
    jellyfinServer.devices = [];
    await startAsAdmin(page);
    await processReportAndReachLaunch(page);
    await expect(
      page.getByRole("heading", { name: "Your Rewind Report is ready!" }),
    ).toBeVisible();

    await launchRewind(page);
    await expect(page.locator("#feature-0")).toContainText("Welcome to");
  });

  test("launches even when fullscreen is unavailable", async ({ page, jellyfinServer }) => {
    await page.addInitScript(() => {
      Object.defineProperty(Element.prototype, "requestFullscreen", {
        value: undefined,
        configurable: true,
      });
    });
    jellyfinServer.devices = [];
    await startAsAdmin(page);
    await processReportAndReachLaunch(page);

    await launchRewind(page);
    await expect(page.locator("#feature-0")).toContainText("Welcome to");
  });
});
