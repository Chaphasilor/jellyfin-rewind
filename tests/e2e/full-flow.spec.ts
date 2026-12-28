import { readFileSync } from "node:fs";
import {
  ADMIN_CREDENTIALS,
  expect,
  listFeatureIds,
  submitLogin,
  test,
} from "./fixtures";

test.describe("full user flow", () => {
  test("admin imports offline plays and last year's report, then explores and downloads the rewind", async ({ page, jellyfinServer, pageErrors }) => {
    await page.goto("/login");
    await submitLogin(
      page,
      ADMIN_CREDENTIALS.username,
      ADMIN_CREDENTIALS.password,
    );
    await expect(page).toHaveURL(/\/importOfflinePlayback$/);

    await page.locator("#import-file").setInputFiles(
      "tests/e2e/fixtures/finamp-offline-history.jsonl",
    );
    await expect(page).toHaveURL(/\/importLastYearsReport$/);
    await expect(page.locator("main > .content")).toHaveCount(1);
    expect(jellyfinServer.offlinePlaybackUploads).toHaveLength(1);

    await page.locator("#import-file").setInputFiles(
      "tests/e2e/fixtures/old-report-2025.json",
    );
    await expect(page).toHaveURL(/\/launch$/, { timeout: 15_000 });
    await expect(page.locator("main > .content")).toHaveCount(1);

    await page.getByRole("button", { name: /Launch Jellyfin Rewind/ }).click();
    await expect(page).toHaveURL(/\/rewind$/);
    await expect(page.locator("#feature-0")).toBeInViewport({ ratio: 0.6 });

    const ids = await listFeatureIds(page);
    expect(ids.length).toBeGreaterThan(10);
    const viewport = page.viewportSize()!;
    for (let i = 0; i < ids.length; i++) {
      const slide = page.locator(`#${ids[i]}`);
      await expect(slide).toBeInViewport({ ratio: 0.6 });
      if (ids[i] === "feature-11") {
        await expect(slide).toContainText("Your Listening Habits");
        await expect(slide).toContainText("than in 2025");
        await expect(slide).not.toContainText("???");
      }
      if (i < ids.length - 1) {
        await page.mouse.click(5, viewport.height - 5);
      }
    }
    await expect(page.locator("#feature-17")).toBeInViewport({ ratio: 0.6 });
    await expect(page.locator("#feature-17")).toContainText(
      "See you next year!",
    );

    const downloadPromise = page.waitForEvent("download");
    await page.getByRole("button", { name: /Download Your\s+Rewind Report/ })
      .click();
    const download = await downloadPromise;
    const report = JSON.parse(readFileSync(await download.path(), "utf8"));
    expect(report.jellyfinRewindReport.year).toBe(2026);
    expect(report.jellyfinRewindReport.user.name).toBe("admin");
    expect(report.jellyfinRewindReport.playbackReportAvailable).toBe(true);
    expect(report.jellyfinRewindReport.playbackReportComplete).toBe(true);
    expect(report.jellyfinRewindReport.featureDelta.year).toBe(2025);
    expect(
      report.jellyfinRewindReport.featureDelta.listeningActivityDifference
        .totalPlaytime.playbackReport,
    ).not.toBe(0);

    expect(jellyfinServer.unexpectedRequests).toEqual([]);
    expect(pageErrors).toEqual([]);
  });
});
