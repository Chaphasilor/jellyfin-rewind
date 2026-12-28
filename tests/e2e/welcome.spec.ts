import {
  ADMIN_TOKEN,
  expect,
  JELLYFIN_URL,
  signInWithStoredSession,
  test,
  USER_TOKEN,
} from "./fixtures";

test.describe("welcome page", () => {
  test("redirects the root URL to the welcome page", async ({ page }) => {
    await page.goto("/");
    await expect(page).toHaveURL(/\/welcome$/);
    await expect(page.getByRole("heading", { name: "Welcome!" }))
      .toBeVisible();
    await expect(page.getByRole("heading", { name: /to Jellyfin Rewind/ }))
      .toBeVisible();
    await expect(page.getByRole("button", { name: "Proceed to Login" }))
      .toBeVisible();
  });

  test("links to the login page", async ({ page }) => {
    await page.goto("/welcome");
    await page.getByRole("button", { name: "Proceed to Login" }).click();
    await expect(page).toHaveURL(/\/login$/);
    await expect(page.getByRole("heading", { name: "Login" })).toBeVisible();
  });

  test("shows the stored session and allows logging out", async ({ page }) => {
    await signInWithStoredSession(page, ADMIN_TOKEN);
    await page.goto("/welcome");
    await expect(page.getByText("You are currently logged in to"))
      .toBeVisible();
    await expect(page.getByText(JELLYFIN_URL)).toBeVisible();
    await expect(page.getByRole("button", { name: "Continue as admin" }))
      .toBeVisible();

    await page.getByRole("button", { name: "Log out" }).click();
    await expect(page.getByRole("button", { name: "Proceed to Login" }))
      .toBeVisible();
    const session = await page.evaluate(() => localStorage.getItem("session"));
    expect(session).toBeNull();
  });

  test("continues to offline playback import when Finamp is available", async ({ page }) => {
    await signInWithStoredSession(page, ADMIN_TOKEN);
    await page.goto("/welcome");
    await page.getByRole("button", { name: "Continue as admin" }).click();
    await expect(page).toHaveURL(/\/importOfflinePlayback$/);
  });

  test("continues to old report import when no Finamp beta device exists", async ({ page, jellyfinServer }) => {
    jellyfinServer.devices = [];
    await signInWithStoredSession(page, ADMIN_TOKEN);
    await page.goto("/welcome");
    await page.getByRole("button", { name: "Continue as admin" }).click();
    await expect(page).toHaveURL(/\/importLastYearsReport$/);
  });

  test("continues to playback reporting issues when the plugin is missing", async ({ page, jellyfinServer }) => {
    jellyfinServer.playbackReporting.installed = false;
    await signInWithStoredSession(page, ADMIN_TOKEN);
    await page.goto("/welcome");
    await page.getByRole("button", { name: "Continue as admin" }).click();
    await expect(page).toHaveURL(/\/playbackReportingIssues$/);
  });

  test("sends non-admin users to the admin login", async ({ page }) => {
    await signInWithStoredSession(page, USER_TOKEN);
    await page.goto("/welcome");
    await expect(page.getByRole("button", { name: "Continue as alice" }))
      .toBeVisible();
    await page.getByRole("button", { name: "Continue as alice" }).click();
    await expect(page).toHaveURL(/\/adminLogin$/);
  });
});
