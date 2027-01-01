import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { expect, type Page, test as base } from "@playwright/test";
import {
  advanceToFeature,
  expectLaunchPageReady,
  listFeatureIds,
  trackResponses,
  waitForPageTransition,
} from "./fixtures.ts";
import {
  type RealJellyfinServer,
  startRealJellyfin,
} from "./real-jellyfin/server.ts";

const test = base.extend<{ pageErrors: Error[] }>({
  pageErrors: async ({ page }, use) => {
    const errors: Error[] = [];
    page.on("pageerror", (error) => errors.push(error));
    await use(errors);
  },
});

test.describe.configure({ mode: "serial" });
test.setTimeout(15 * 60_000);

const skipReasonEnv = process.env.E2E_SKIP_REAL_JELLYFIN
  ? "E2E_SKIP_REAL_JELLYFIN is set"
  : undefined;

let server: RealJellyfinServer | undefined;
let startupError: string | undefined;

test.beforeAll(async ({}, testInfo) => {
  testInfo.setTimeout(10 * 60_000);
  if (skipReasonEnv) return;
  try {
    server = await startRealJellyfin();
  } catch (error) {
    startupError = error instanceof Error ? error.message : String(error);
    console.error("[real-jellyfin] startup failed:", startupError);
  }
});

test.afterAll(async () => {
  await server?.stop();
  server = undefined;
});

function requireServer(): RealJellyfinServer {
  test.skip(
    skipReasonEnv !== undefined || !server,
    skipReasonEnv ??
      `Real Jellyfin server unavailable: ${startupError ?? "unknown error"}`,
  );
  return server as RealJellyfinServer;
}

async function login(
  page: Page,
  serverUrl: string,
  username: string,
  password: string,
) {
  await page.goto("/login");
  await page.locator('input[name="serverUrl"]').fill(serverUrl);
  await page.locator('input[name="username"]').fill(username);
  await page.locator('input[name="password"]').fill(password);
  await page.getByRole("button", { name: "Log In" }).click();
}

test("logs in as admin against a real Jellyfin server and renders the full report", async ({ page, pageErrors }) => {
  const jellyfin = requireServer();
  const { expectations } = jellyfin;

  await login(
    page,
    jellyfin.url,
    jellyfin.admin.name,
    jellyfin.admin.password,
  );
  await expect(page).toHaveURL(/\/importLastYearsReport$/, { timeout: 30_000 });
  await expect(
    page.getByText(
      "You can now import last year's Jellyfin Rewind report, if you have one.",
    ),
  ).toBeVisible();

  await page.getByRole("button", {
    name: "Continue without last year's report",
  })
    .click();
  await expect(page).toHaveURL(/\/launch$/, { timeout: 300_000 });
  await expectLaunchPageReady(page);

  await page.getByRole("button", { name: /Launch Jellyfin Rewind/ }).click();
  await expect(page).toHaveURL(/\/rewind$/);
  await expect(page.locator("#feature-0")).toBeInViewport({ ratio: 0.6 });

  // Playback report data is present and complete, so the disclaimer is skipped.
  const ids = await listFeatureIds(page);
  expect(ids).toEqual([
    "feature-0",
    "feature-2",
    "feature-3",
    "feature-4",
    "feature-5",
    "feature-6",
    "feature-7",
    "feature-8",
    "feature-9",
    "feature-10",
    "feature-11",
    "feature-12",
    "feature-13",
    "feature-14",
    "feature-15",
    "feature-16",
    "feature-17",
  ]);

  await advanceToFeature(page, "feature-3");
  const topTrack = page.locator("#feature-3");
  await expect(topTrack).toContainText("Your Top Track");
  await expect(topTrack).toContainText(expectations.topTrackName);
  await expect(topTrack).toContainText(expectations.topTrackArtist);

  await advanceToFeature(page, "feature-16");
  const summary = page.locator("#feature-16");
  await expect(summary).toContainText("admin");
  await expect(summary).toContainText("Jellyfin Rewind 2026 Report");

  await advanceToFeature(page, "feature-17");
  const downloadPromise = page.waitForEvent("download");
  await page.getByRole("button", { name: /Download Your\s+Rewind Report/ })
    .click();
  const download = await downloadPromise;
  expect(download.suggestedFilename()).toMatch(
    /^jellyfin-rewind-report-2026_for-admin_\d{4}-\d{2}-\d{2}\.json$/,
  );
  const report = JSON.parse(
    readFileSync(await download.path(), "utf8"),
  ).jellyfinRewindReport;

  expect(report.year).toBe(2026);
  expect(report.user.name).toBe("admin");
  expect(report.playbackReportAvailable).toBe(true);
  expect(report.playbackReportComplete).toBe(true);
  expect(report.libraryStats.tracks.total).toBe(expectations.trackCount);
  expect(report.libraryStats.albums.total).toBe(expectations.albumCount);
  expect(report.libraryStats.artists.total).toBe(expectations.artistCount);
  expect(report.generalStats.uniqueTracksPlayed).toBe(expectations.trackCount);
  expect(report.generalStats.uniqueAlbumsPlayed).toBe(expectations.albumCount);
  expect(report.generalStats.uniqueArtistsPlayed).toBe(
    expectations.artistCount,
  );
  expect(report.generalStats.totalPlays.playbackReport).toBe(
    expectations.listenCount,
  );
  expect(report.tracks.playCount.playbackReport[0].name).toBe(
    expectations.topTrackName,
  );
  expect(report.tracks.playCount.playbackReport[0].artistsBaseInfo[0].name)
    .toBe(expectations.topTrackArtist);
  expect(report.tracks.leastSkipped.playbackReport.length).toBe(
    Math.min(20, expectations.leastSkippedTrackIds.length),
  );
  expect(report.tracks.mostSkipped.playbackReport.length).toBeGreaterThan(0);
  expect(
    report.tracks.forgottenFavoriteTracks.playbackReport.length,
  ).toBeGreaterThan(0);
  expect(report.genres.duration.playbackReport.length).toBeGreaterThan(5);

  expect(pageErrors).toEqual([]);
});

test("a non-admin login is redirected through the admin login to the target user's report", async ({ page, pageErrors }) => {
  const jellyfin = requireServer();

  const sessionLoads = trackResponses(page, "/Users/Me");
  await login(
    page,
    jellyfin.url,
    jellyfin.alice.name,
    jellyfin.alice.password,
  );
  await expect(page).toHaveURL(/\/adminLogin$/, { timeout: 30_000 });
  await expect(page.getByRole("heading", { name: "Admin Login" }))
    .toBeVisible();
  await waitForPageTransition(page);
  // The admin login page restores the alice session on mount first.
  await sessionLoads.waitFor(2);

  await page.locator('input[name="username"]').fill(jellyfin.admin.name);
  await page.locator('input[name="password"]').fill(jellyfin.admin.password);
  await page.getByRole("button", { name: "Log In" }).click();
  await expect(page).toHaveURL(/\/importLastYearsReport$/, { timeout: 30_000 });

  await page.getByRole("button", {
    name: "Continue without last year's report",
  })
    .click();
  await expect(page).toHaveURL(/\/launch$/, { timeout: 300_000 });
  await page.getByRole("button", { name: /Launch Jellyfin Rewind/ }).click();
  await expect(page).toHaveURL(/\/rewind$/);
  await expect(page.locator("#feature-0")).toBeInViewport({ ratio: 0.6 });

  await advanceToFeature(page, "feature-16");
  const summary = page.locator("#feature-16");
  await expect(summary).toContainText("alice");
  await expect(summary).toContainText("Jellyfin Rewind 2026 Report");

  expect(pageErrors).toEqual([]);
});

test("reports and fixes a short playback reporting retention window", async ({ page, pageErrors }) => {
  const jellyfin = requireServer();
  const settings = await jellyfin.api.json<Record<string, unknown>>(
    "GET",
    "/System/Configuration/playback_reporting",
    [200],
    { token: jellyfin.admin.token },
  );
  await jellyfin.api.expect(
    "POST",
    "/System/Configuration/playback_reporting",
    [204],
    { token: jellyfin.admin.token, body: { ...settings, MaxDataAge: 3 } },
  );

  await login(
    page,
    jellyfin.url,
    jellyfin.admin.name,
    jellyfin.admin.password,
  );
  await expect(page).toHaveURL(/\/playbackReportingIssues$/, {
    timeout: 30_000,
  });
  await expect(
    page.getByText(/retention interval is short \(3 months\)/),
  ).toBeVisible();

  await page
    .getByRole("button", { name: "Set retention interval to forever" })
    .click();
  await expect(page).toHaveURL(/\/importLastYearsReport$/, { timeout: 30_000 });

  const updated = await jellyfin.api.json<{ MaxDataAge: number }>(
    "GET",
    "/System/Configuration/playback_reporting",
    [200],
    { token: jellyfin.admin.token },
  );
  expect(updated.MaxDataAge).toBe(-1);
  expect(pageErrors).toEqual([]);
});

test("logs in via Quick Connect against the real Jellyfin server", async ({ page, pageErrors }) => {
  const jellyfin = requireServer();

  await page.goto("/login");
  await page.locator('input[name="serverUrl"]').pressSequentially(jellyfin.url);
  const codeButton = page.getByRole("button", { name: /^\d{6}$/ });
  await expect(codeButton).toBeVisible({ timeout: 30_000 });
  const code = ((await codeButton.textContent()) ?? "").trim();
  expect(code).toMatch(/^\d{6}$/);

  // Authorize the code the same way the Jellyfin UI does.
  await jellyfin.api.expect(
    "POST",
    `/QuickConnect/Authorize?code=${code}&userId=${jellyfin.admin.id}`,
    [200],
    { token: jellyfin.admin.token },
  );

  await expect(page).toHaveURL(/\/importLastYearsReport$/, { timeout: 30_000 });
  const session = await page.evaluate(() =>
    JSON.parse(localStorage.getItem("session") ?? "{}")
  ) as { token?: string; url?: string };
  expect(session.token).toBeTruthy();
  expect(session.url).toBe(jellyfin.url);
  expect(pageErrors).toEqual([]);
});

test("admin login rejects non-admin Quick Connect accounts on the real server", async ({ page, pageErrors }) => {
  const jellyfin = requireServer();

  await login(
    page,
    jellyfin.url,
    jellyfin.alice.name,
    jellyfin.alice.password,
  );
  await expect(page).toHaveURL(/\/adminLogin$/, { timeout: 30_000 });
  await expect(page.getByRole("heading", { name: "Admin Login" }))
    .toBeVisible();
  await waitForPageTransition(page);

  const codeButton = page.getByRole("button", { name: /^\d{6}$/ });
  await expect(codeButton).toBeVisible({ timeout: 30_000 });
  const code = ((await codeButton.textContent()) ?? "").trim();

  await jellyfin.api.expect(
    "POST",
    `/QuickConnect/Authorize?code=${code}&userId=${jellyfin.alice.id}`,
    [200],
    { token: jellyfin.admin.token },
  );

  await expect(page.getByText("This account is not an administrator."))
    .toBeVisible({ timeout: 15_000 });
  await expect(page).toHaveURL(/\/adminLogin$/);
  expect(pageErrors).toEqual([]);
});

test("imports offline playback through the real Playback Reporting plugin", async ({ page, pageErrors }) => {
  const jellyfin = requireServer();
  await jellyfin.registerFinampDevice();

  // Pick two real library tracks for the offline history file.
  const playedTracks = jellyfin.catalog.tracks.slice(0, 2);
  const lines = playedTracks.map((track, index) =>
    JSON.stringify({
      timestamp: 1781500000 + index * 86400, // 2026-06-15 and 2026-06-16 UTC
      item_id: jellyfin.trackItemIds.get(track.id),
      title: track.title,
      artist: track.artist,
      album: track.albumTitle,
      user_id: jellyfin.admin.id,
      device: { name: "Finamp Test Phone" },
      client: "Finamp",
    })
  );
  const filePath = join(jellyfin.workDir, "finamp-offline-history.jsonl");
  writeFileSync(filePath, `${lines.join("\n")}\n`);

  await login(
    page,
    jellyfin.url,
    jellyfin.admin.name,
    jellyfin.admin.password,
  );
  await expect(page).toHaveURL(/\/importOfflinePlayback$/, { timeout: 30_000 });

  await page.locator("#import-file").setInputFiles(filePath);
  await expect(page).toHaveURL(/\/importLastYearsReport$/, { timeout: 60_000 });

  const result = await jellyfin.api.queryPlaybackReporting(
    `SELECT COUNT(*) FROM PlaybackActivity WHERE UserId = '${jellyfin.admin.id}' AND PlaybackMethod = 'OfflinePlay'`,
    jellyfin.admin.token,
  );
  expect(Number(result.results[0][0])).toBe(playedTracks.length);
  const itemIds = await jellyfin.api.queryPlaybackReporting(
    `SELECT ItemId FROM PlaybackActivity WHERE UserId = '${jellyfin.admin.id}' AND PlaybackMethod = 'OfflinePlay' ORDER BY ItemId`,
    jellyfin.admin.token,
  );
  expect(itemIds.results.map((row) => row[0])).toEqual(
    playedTracks.map((track) => jellyfin.trackItemIds.get(track.id)).sort(),
  );

  expect(pageErrors).toEqual([]);
});
