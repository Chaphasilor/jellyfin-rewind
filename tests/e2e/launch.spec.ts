import {
  expect,
  launchRewind,
  processReportAndReachLaunch,
  startAsAdmin,
  test,
} from "./fixtures";

test.describe("launch page", () => {
  test("redirects to welcome when there is no report", async ({ page }) => {
    await page.goto("/launch");
    await expect(page).toHaveURL(/\/welcome$/);
  });

  test("shows the report ready screen and launches the rewind", async ({ page, jellyfinServer }) => {
    jellyfinServer.devices = [];
    await startAsAdmin(page);
    await processReportAndReachLaunch(page);
    await expect(
      page.getByRole("heading", { name: "Your Rewind Report is ready!" }),
    ).toBeVisible();
    await expect(page.getByText("Before You Launch...")).toBeVisible();

    await launchRewind(page);
    await expect(page.locator("#feature-0")).toContainText("Welcome to");
  });
});
