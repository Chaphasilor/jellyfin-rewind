import {
  ADMIN_CREDENTIALS,
  ADMIN_TOKEN,
  expect,
  JELLYFIN_URL,
  submitLogin,
  test,
  USER_CREDENTIALS,
} from "./fixtures";

test.describe("login page", () => {
  test("validates the server URL and shows a checkmark once it responds", async ({ page }) => {
    await page.goto("/login");
    const serverInput = page.locator('input[name="serverUrl"]');
    await serverInput.pressSequentially(JELLYFIN_URL);
    await expect(page.locator("svg.icon-tabler-x")).toBeVisible();
    await expect(page.locator("svg.icon-tabler-check")).toBeVisible({
      timeout: 8_000,
    });
  });

  test("shows an error for a malformed server URL", async ({ page }) => {
    await page.goto("/login");
    await submitLogin(page, "admin", "whatever", "not-a-url");
    await expect(page.getByText("The Given URL is invalid")).toBeVisible();
  });

  test("shows an error when the server cannot be reached", async ({ page }) => {
    await page.goto("/login");
    await page.route("**/System/Info/Public", (route) => {
      if (route.request().method() === "OPTIONS") {
        return route.fallback();
      }
      return route.fulfill({
        status: 500,
        headers: { "access-control-allow-origin": "*" },
        body: "",
      });
    });
    await submitLogin(
      page,
      ADMIN_CREDENTIALS.username,
      ADMIN_CREDENTIALS.password,
    );
    await expect(
      page.getByText("There was an error while connecting to the server."),
    ).toBeVisible();
    await expect(page.getByText(/Server didnt respond with code 200/))
      .toBeVisible();
  });

  test("shows an error for wrong credentials", async ({ page }) => {
    await page.goto("/login");
    await submitLogin(page, ADMIN_CREDENTIALS.username, "wrong-password");
    await expect(
      page.getByText("There was an error while connecting to the server."),
    ).toBeVisible();
    await expect(page.getByText(/Authentication Failed/)).toBeVisible();
  });

  test("logs in as admin and continues to the report import", async ({ page, jellyfinServer }) => {
    jellyfinServer.devices = [];
    await page.goto("/login");
    await submitLogin(
      page,
      ADMIN_CREDENTIALS.username,
      ADMIN_CREDENTIALS.password,
    );
    await expect(page).toHaveURL(/\/importLastYearsReport$/);
    await expect(
      page.getByText(
        "You can now import last year's Jellyfin Rewind report, if you have one.",
      ),
    ).toBeVisible();

    const session = await page.evaluate(() =>
      JSON.parse(localStorage.getItem("session") ?? "{}")
    ) as { token?: string; url?: string };
    expect(session.token).toBe(ADMIN_TOKEN);
    expect(session.url).toBe(JELLYFIN_URL);
  });

  test("redirects non-admin users to the admin login", async ({ page }) => {
    await page.goto("/login");
    await submitLogin(
      page,
      USER_CREDENTIALS.username,
      USER_CREDENTIALS.password,
    );
    await expect(page).toHaveURL(/\/adminLogin$/);
    await expect(page.getByRole("heading", { name: "Admin Login" }))
      .toBeVisible();
  });
});
