import {
  ADMIN_TOKEN,
  expect,
  processReportAndReachLaunch,
  signInWithStoredSession,
  startAsAdmin,
  test,
} from "./fixtures";

test.describe("loading page", () => {
  test("redirects to welcome when there is no session", async ({ page }) => {
    await page.goto("/loading");
    await expect(page).toHaveURL(/\/welcome$/);
  });

  test("processes the data and redirects to the launch page", async ({ page, jellyfinServer }) => {
    jellyfinServer.devices = [];
    await startAsAdmin(page);
    await processReportAndReachLaunch(page);
    await expect(
      page.getByRole("heading", { name: "Your Rewind Report is ready!" }),
    ).toBeVisible();
    expect(jellyfinServer.unexpectedRequests).toEqual([]);
  });

  test("shows each pipeline step, including report generation, before launching", async ({ page, jellyfinServer }) => {
    jellyfinServer.devices = [];
    await startAsAdmin(page);
    await expect(page).toHaveURL(/\/importLastYearsReport$/);
    await page
      .getByRole("button", { name: "Continue without last year's report" })
      .click();

    // Every step stays visible long enough to be read, and the final one is
    // only started once the pipeline finished, right before the redirect.
    const generating = page.getByRole("heading", {
      name: /Generating your Personal Rewind Report/,
    });
    await expect(generating).toBeVisible();
    await expect(generating.locator("xpath=..").locator(".animate-spin svg"))
      .toBeVisible();
    await expect(page.locator(".step-title.completed")).toHaveCount(4);
    await expect(page).toHaveURL(/\/launch$/);
  });

  test("shows an error when no music library exists", async ({ page, jellyfinServer }) => {
    jellyfinServer.devices = [];
    jellyfinServer.libraries = [];
    await startAsAdmin(page);
    await expect(page).toHaveURL(/\/importLastYearsReport$/);
    await page
      .getByRole("button", { name: "Continue without last year's report" })
      .click();

    await expect(page).toHaveURL(/\/loading$/);
    await expect(page.getByText("An error occurred!")).toBeVisible();
    await expect(page.getByText("No libraries found")).toBeVisible();
  });

  test("restores the session when reloading the page", async ({ page, jellyfinServer }) => {
    jellyfinServer.devices = [];
    jellyfinServer.libraries = [];
    await signInWithStoredSession(page, ADMIN_TOKEN);
    await page.goto("/loading");
    await expect(page).toHaveURL(/\/loading$/);
    await expect(page.getByText("No libraries found")).toBeVisible();
  });
});
