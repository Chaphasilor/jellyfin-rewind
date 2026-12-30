import {
  ADMIN_CREDENTIALS,
  expect,
  reachAdminLogin,
  submitAdminLogin,
  test,
} from "./fixtures";

test.describe("admin login page", () => {
  test("admin login continues to the report import", async ({ page, jellyfinServer }) => {
    jellyfinServer.devices = [];
    await reachAdminLogin(page);
    await submitAdminLogin(
      page,
      ADMIN_CREDENTIALS.username,
      ADMIN_CREDENTIALS.password,
    );
    await expect(page).toHaveURL(/\/importLastYearsReport$/);

    const session = await page.evaluate(() =>
      JSON.parse(localStorage.getItem("session") ?? "{}")
    ) as { targetUserToken?: string };
    expect(session.targetUserToken).toBe("user-token");
  });

  test("shows the connected server info", async ({ page }) => {
    await reachAdminLogin(page);
    await expect(page.getByText("Test Jellyfin")).toBeVisible();
    await expect(page.getByText("v10.10.7")).toBeVisible();
    await expect(page.getByRole("img", { name: "Jellyfin Logo" }))
      .toBeVisible();
  });

  test("can continue without administrator access", async ({ page }) => {
    await reachAdminLogin(page);
    await page
      .getByRole("button", { name: /Continue without administrator access/ })
      .click();
    await expect(page).toHaveURL(/\/importLastYearsReport$/);
  });

  test("shows an error for a wrong admin password", async ({ page }) => {
    await reachAdminLogin(page);
    await submitAdminLogin(page, ADMIN_CREDENTIALS.username, "wrong-password");
    await expect(
      page.getByText("There was an error while connecting to the server."),
    ).toBeVisible();
    await expect(page.getByText(/Authentication Failed/)).toBeVisible();
  });
});
