import {
  advanceToFeature,
  expect,
  launchRewind,
  processReportAndReachLaunch,
  startAsAdmin,
  test,
} from "./fixtures";

test.describe("import last year's report page", () => {
  test.beforeEach(async ({ page, jellyfinServer }) => {
    jellyfinServer.devices = [];
    await startAsAdmin(page);
    await expect(page).toHaveURL(/\/importLastYearsReport$/);
  });

  test("shows the import options", async ({ page }) => {
    await expect(
      page.getByText(
        "You can now import last year's Jellyfin Rewind report, if you have one.",
      ),
    ).toBeVisible();
    await expect(page.locator('label[for="import-file"]')).toHaveText(
      "Import Rewind Report 2025",
    );
    await expect(
      page.getByRole("button", { name: "Continue without last year's report" }),
    ).toBeVisible();
    await expect(
      page.getByRole("button", { name: /Using Finamp\?/ }),
    ).toContainText("Import offline playback now!");
  });

  test("continues without last year's report and generates the rewind", async ({ page }) => {
    await processReportAndReachLaunch(page);
    await expect(
      page.getByRole("button", { name: /Launch Jellyfin Rewind 2026/ }),
    ).toBeVisible();
    await expect(page.getByText("minutes listened in 2026")).toBeVisible();
  });

  test("imports last year's report and feeds it into the delta", async ({ page }) => {
    await page.locator("#import-file").setInputFiles(
      "tests/e2e/fixtures/old-report-2025.json",
    );
    await expect(page).toHaveURL(/\/launch$/, { timeout: 15_000 });
    await launchRewind(page);

    await advanceToFeature(page, "feature-11");
    const delta = page.locator("#feature-11");
    await expect(
      delta.getByRole("heading", { name: "Your Listening Habits" }),
    ).toBeVisible();
    await expect(delta).toContainText("than in 2025");
    await expect(delta).not.toContainText("???");
  });

  test("imports a report downloaded by the 2025 release without the outer wrapper", async ({ page }) => {
    await page.locator("#import-file").setInputFiles(
      "tests/e2e/fixtures/old-report-2025-unwrapped.json",
    );
    await expect(page).toHaveURL(/\/launch$/, { timeout: 15_000 });
    await launchRewind(page);

    await advanceToFeature(page, "feature-11");
    const delta = page.locator("#feature-11");
    await expect(delta).toContainText("than in 2025");
    await expect(delta).not.toContainText("???");
  });

  test("links to the offline playback import", async ({ page }) => {
    await page.getByRole("button", { name: /Using Finamp\?/ }).click();
    await expect(page).toHaveURL(/\/importOfflinePlayback$/);
  });
});
