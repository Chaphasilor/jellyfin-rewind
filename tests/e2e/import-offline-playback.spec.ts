import {
  ADMIN_TOKEN,
  expect,
  signInWithStoredSession,
  startAsAdmin,
  submitLogin,
  test,
  USER_CREDENTIALS,
} from "./fixtures";

test.describe("import offline playback page", () => {
  test("shows the Finamp import options for admins", async ({ page }) => {
    await startAsAdmin(page);
    await expect(page).toHaveURL(/\/importOfflinePlayback$/);
    await expect(
      page.getByText("Are you using Finamp's beta version to listen to music?"),
    ).toBeVisible();
    await expect(
      page.getByRole("link", { name: "Open Finamp's Playback History" }),
    ).toHaveAttribute("href", "finamp://internal/playbackhistory");
    await expect(page.locator('label[for="import-file"]')).toContainText(
      "Import Offline Playback History",
    );
    await expect(
      page.getByRole("button", { name: "Continue without importing" }),
    ).toBeVisible();
  });

  test("restores the admin session when the page is reloaded", async ({ page }) => {
    await signInWithStoredSession(page, ADMIN_TOKEN);
    await page.goto("/importOfflinePlayback");
    await expect(page.locator('label[for="import-file"]')).toBeVisible();
    await expect(
      page.getByText("Importing offline playback is only available"),
    ).toHaveCount(0);
  });

  test("continues without importing to the old report import", async ({ page }) => {
    await startAsAdmin(page);
    await expect(page).toHaveURL(/\/importOfflinePlayback$/);
    await page.getByRole("button", { name: "Continue without importing" })
      .click();
    await expect(page).toHaveURL(/\/importLastYearsReport$/);
  });

  test("uploads Finamp offline plays to the Playback Reporting plugin", async ({ page, jellyfinServer }) => {
    await startAsAdmin(page);
    await expect(page).toHaveURL(/\/importOfflinePlayback$/);
    await page.locator("#import-file").setInputFiles(
      "tests/e2e/fixtures/finamp-offline-history.jsonl",
    );
    await expect(page).toHaveURL(/\/importLastYearsReport$/);

    expect(jellyfinServer.offlinePlaybackUploads).toHaveLength(1);
    const upload = jellyfinServer.offlinePlaybackUploads[0];
    expect(upload).toContain("INSERT INTO PlaybackActivity");
    expect(upload).toContain("track-midnight");
    expect(upload).toContain("track-everlong");
    expect(upload).toContain("'2026-01-01 00:00:00");
    expect(upload).toContain("'OfflinePlay'");
    expect(upload).toContain("alice-phone");
    expect(upload).toContain("Kitchen Speaker");
    expect(upload).not.toContain("undefined");
  });

  test("asks non-admin users to log in as admin", async ({ page }) => {
    await page.goto("/login");
    await submitLogin(
      page,
      USER_CREDENTIALS.username,
      USER_CREDENTIALS.password,
    );
    await expect(page).toHaveURL(/\/adminLogin$/);
    await page
      .getByRole("button", { name: /Continue without administrator access/ })
      .click();
    await expect(page).toHaveURL(/\/importLastYearsReport$/);

    await page.getByRole("button", { name: /Using Finamp's beta\?/ }).click();
    await expect(page).toHaveURL(/\/importOfflinePlayback$/);
    await expect(
      page.getByText(
        "Importing offline playback is only available when logged in with administrator access.",
      ),
    ).toBeVisible();

    await page.getByRole("button", { name: "Log In As Admin" }).click();
    await expect(page).toHaveURL(/\/adminLogin$/);
  });
});
