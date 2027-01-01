import {
  ADMIN_TOKEN,
  expect,
  signInWithStoredSession,
  startAsAdmin,
  test,
  trackResponses,
  waitForPageTransition,
} from "./fixtures";

test.describe("playback reporting issues page", () => {
  test("installs a missing Playback Reporting plugin", async ({ page, jellyfinServer }) => {
    jellyfinServer.playbackReporting.installed = false;
    await startAsAdmin(page);
    await expect(page).toHaveURL(/\/playbackReportingIssues$/);
    await expect(
      page.getByText("The Playback Reporting plugin is not installed."),
    ).toBeVisible();

    await page
      .getByRole("button", { name: "Install Playback Reporting Plugin!" })
      .click();
    await expect(page).toHaveURL(/\/importLastYearsReport$/);
    expect(jellyfinServer.playbackReporting.installed).toBe(true);
    expect(
      jellyfinServer.requests.some((request) =>
        request.method === "POST" &&
        request.path === "/Packages/Installed/Playback Reporting"
      ),
    ).toBe(true);
  });

  test("enables a disabled Playback Reporting plugin", async ({ page, jellyfinServer }) => {
    jellyfinServer.playbackReporting.status = "Disabled";
    await startAsAdmin(page);
    await expect(page).toHaveURL(/\/playbackReportingIssues$/);
    await expect(
      page.getByText(
        "The Playback Reporting plugin is installed, but disabled.",
      ),
    ).toBeVisible();

    await page
      .getByRole("button", { name: "Enable Playback Reporting Plugin!" })
      .click();
    await expect(page).toHaveURL(/\/importLastYearsReport$/);
    expect(jellyfinServer.playbackReporting.status).toBe("Active");
  });

  test("restarts the server when the plugin requires a restart", async ({ page, jellyfinServer }) => {
    jellyfinServer.playbackReporting.status = "Restart";
    await startAsAdmin(page);
    await expect(page).toHaveURL(/\/playbackReportingIssues$/);
    await expect(page.getByText(/needs to be restarted/)).toBeVisible();

    await page.getByRole("button", { name: "Restart Jellyfin Server" })
      .click();
    await expect(
      page.getByRole("button", { name: "Server is restarting..." }),
    ).toBeVisible();
    expect(
      jellyfinServer.requests.some((request) =>
        request.method === "POST" && request.path === "/System/Restart"
      ),
    ).toBe(true);
  });

  test("offers an update for outdated plugins and re-checks", async ({ page, jellyfinServer }) => {
    jellyfinServer.playbackReporting.version = "12";
    const checks = trackResponses(page, "/user_usage_stats/user_list");
    await startAsAdmin(page);
    await expect(page).toHaveURL(/\/playbackReportingIssues$/);
    await checks.waitFor(2);
    await waitForPageTransition(page);
    await expect(page.getByText(/newer version available/)).toBeVisible();
    await expect(
      page.getByRole("link", { name: "Update Playback Reporting Plugin!" }),
    ).toHaveAttribute(
      "href",
      /\/web\/#\/dashboard\/plugins\/5c53438191a343cb907a35aa02eb9d2c/,
    );

    jellyfinServer.playbackReporting.version = "16";
    await page.getByRole("button", { name: "Check Again" }).click();
    await expect(page).toHaveURL(/\/importLastYearsReport$/);
  });

  test("extends a short retention interval to forever", async ({ page, jellyfinServer }) => {
    jellyfinServer.playbackReporting.maxDataAge = 3;
    await startAsAdmin(page);
    await expect(page).toHaveURL(/\/playbackReportingIssues$/);
    await expect(
      page.getByText(/retention interval is short \(3 months\)/),
    ).toBeVisible();

    await page
      .getByRole("button", { name: "Set retention interval to forever" })
      .click();
    await expect(page).toHaveURL(/\/importLastYearsReport$/);
    expect(jellyfinServer.playbackReporting.maxDataAge).toBe(-1);
  });

  test("extends a short retention interval to two years", async ({ page, jellyfinServer }) => {
    jellyfinServer.playbackReporting.maxDataAge = 3;
    await startAsAdmin(page);
    await expect(page).toHaveURL(/\/playbackReportingIssues$/);

    await page
      .getByRole("button", { name: "Set retention interval to 2 years" })
      .click();
    await expect(page).toHaveURL(/\/importLastYearsReport$/);
    expect(jellyfinServer.playbackReporting.maxDataAge).toBe(24);
  });

  test("warns when the current user is ignored by Playback Reporting", async ({ page, jellyfinServer }) => {
    jellyfinServer.playbackReporting.ignoredUserIds = ["user-admin"];
    const checks = trackResponses(page, "/user_usage_stats/user_list");
    await startAsAdmin(page);
    await expect(page).toHaveURL(/\/playbackReportingIssues$/);
    await checks.waitFor(2);
    await waitForPageTransition(page);
    await expect(page.getByText(/your user account is ignored/))
      .toBeVisible();
    await expect(
      page.getByRole("link", { name: "Open Playback Reporting Settings!" }),
    ).toHaveAttribute(
      "href",
      /configurationpage\?name=playback_report_settings/,
    );

    jellyfinServer.playbackReporting.ignoredUserIds = [];
    await page.getByRole("button", { name: "Check Again" }).click();
    await expect(page).toHaveURL(/\/importLastYearsReport$/);
  });

  test("allows continuing anyway", async ({ page, jellyfinServer }) => {
    jellyfinServer.playbackReporting.installed = false;
    await startAsAdmin(page);
    await expect(page).toHaveURL(/\/playbackReportingIssues$/);

    await page
      .getByRole("button", { name: "Continue anyway (not recommended!)" })
      .click();
    await expect(page).toHaveURL(/\/importLastYearsReport$/);
  });

  test("shows more information about the plugin in a modal", async ({ page, jellyfinServer }) => {
    jellyfinServer.playbackReporting.installed = false;
    await startAsAdmin(page);
    await expect(page).toHaveURL(/\/playbackReportingIssues$/);

    await page
      .getByRole("button", {
        name: "More Information about why this is important",
      })
      .click();
    await expect(
      page.getByRole("heading", { name: "Setting up Playback Reporting" }),
    ).toBeVisible();
    await expect(page.getByRole("link", { name: "Open Plugins Page!" }))
      .toBeVisible();

    await page.getByRole("button", { name: "Okay!" }).click();
    await expect(
      page.getByRole("heading", { name: "Setting up Playback Reporting" }),
    ).toBeHidden();
  });

  test("automatically continues when the setup is fine", async ({ page }) => {
    await signInWithStoredSession(page, ADMIN_TOKEN);
    await page.goto("/playbackReportingIssues");
    await expect(page).toHaveURL(/\/importLastYearsReport$/);
  });

  test("restores the admin session after a reload", async ({ page, jellyfinServer }) => {
    jellyfinServer.playbackReporting.installed = false;
    await signInWithStoredSession(page, ADMIN_TOKEN);
    await page.goto("/playbackReportingIssues");
    await expect(page).toHaveURL(/\/playbackReportingIssues$/);
    await expect(
      page.getByRole("button", { name: "Install Playback Reporting Plugin!" }),
    ).toBeVisible();
  });
});
