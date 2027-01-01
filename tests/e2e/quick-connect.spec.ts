import type { Page } from "@playwright/test";
import {
  ADMIN_TOKEN,
  expect,
  JELLYFIN_URL,
  reachAdminLogin,
  test,
  USER_TOKEN,
  waitForPageTransition,
} from "./fixtures";

function quickConnectCode(page: Page) {
  return page.getByRole("button", { name: /^\d{6}$/ });
}

async function enterServerUrl(page: Page, serverUrl = JELLYFIN_URL) {
  await page.locator('input[name="serverUrl"]').pressSequentially(serverUrl);
}

async function readSession(page: Page) {
  return await page.evaluate(() =>
    JSON.parse(localStorage.getItem("session") ?? "{}")
  ) as {
    token?: string;
    url?: string;
    targetUserToken?: string;
  };
}

test.describe("Quick Connect", () => {
  test("logs in as admin with a Quick Connect code", async ({ page, jellyfinServer }) => {
    jellyfinServer.devices = [];
    await page.goto("/login");
    await enterServerUrl(page);

    const codeButton = quickConnectCode(page);
    await expect(codeButton).toBeVisible({ timeout: 10_000 });
    const finampLink = page.getByRole("link", { name: "Authorize in Finamp" });
    await expect(finampLink).toHaveAttribute(
      "href",
      "finamp://internal/settings",
    );
    const colorfulLogo = finampLink.locator(
      'img[src="/media/finamp_cropped.svg"]',
    );
    const whiteLogo = finampLink.locator('img[src="/media/finamp_white.svg"]');
    await expect(colorfulLogo).toBeVisible();
    await expect(whiteLogo).toBeHidden();
    await finampLink.hover();
    await expect(whiteLogo).toBeVisible();
    await expect(colorfulLogo).toBeHidden();
    const code = (await codeButton.textContent())!.trim();
    expect(code).toMatch(/^\d{6}$/);

    expect(jellyfinServer.authorizeQuickConnect(code, true)).toBe(true);
    await expect(page).toHaveURL(/\/importLastYearsReport$/, {
      timeout: 15_000,
    });

    const session = await readSession(page);
    expect(session.token).toBe(ADMIN_TOKEN);
    expect(session.url).toBe(JELLYFIN_URL);
    expect(
      jellyfinServer.requests.some((request) =>
        request.method === "POST" &&
        request.path === "/Users/AuthenticateByName"
      ),
    ).toBe(false);
  });

  test("redirects non-admin Quick Connect logins to the admin login", async ({ page, jellyfinServer }) => {
    jellyfinServer.devices = [];
    await page.goto("/login");
    await enterServerUrl(page);

    const codeButton = quickConnectCode(page);
    await expect(codeButton).toBeVisible({ timeout: 10_000 });
    const code = (await codeButton.textContent())!.trim();
    expect(jellyfinServer.authorizeQuickConnect(code, false)).toBe(true);

    await expect(page).toHaveURL(/\/adminLogin$/, { timeout: 15_000 });
    expect((await readSession(page)).token).toBe(USER_TOKEN);

    await expect(page.getByRole("heading", { name: "Admin Login" }))
      .toBeVisible();
    await waitForPageTransition(page);
    await expect(quickConnectCode(page)).toBeVisible({ timeout: 10_000 });
    await expect(page.getByRole("link", { name: "Authorize in Finamp" }))
      .toHaveCount(0);
  });

  test("shows when Quick Connect is disabled on the server", async ({ page, jellyfinServer }) => {
    jellyfinServer.quickConnectEnabled = false;
    await page.goto("/login");
    await enterServerUrl(page);

    await expect(
      page.getByText("Quick Connect is disabled on this server."),
    ).toBeVisible({ timeout: 10_000 });
    await expect(quickConnectCode(page)).toHaveCount(0);
    expect(
      jellyfinServer.requests.some((request) =>
        request.path === "/QuickConnect/Initiate"
      ),
    ).toBe(false);
  });

  test("offers a new code when the current one expires", async ({ page, jellyfinServer }) => {
    await page.goto("/login");
    await enterServerUrl(page);

    const codeButton = quickConnectCode(page);
    await expect(codeButton).toBeVisible({ timeout: 10_000 });
    const firstCode = (await codeButton.textContent())!.trim();

    jellyfinServer.expireQuickConnect();
    const newCodeButton = page.getByRole("button", { name: "Get a new code" });
    await expect(newCodeButton).toBeVisible({ timeout: 5_000 });
    await newCodeButton.click();

    await expect(codeButton).toBeVisible({ timeout: 5_000 });
    await expect(codeButton).not.toHaveText(firstCode);
  });

  test("copies the Quick Connect code to the clipboard", async ({ page, context }) => {
    await context.grantPermissions(["clipboard-read", "clipboard-write"]);
    await page.goto("/login");
    await enterServerUrl(page);

    const codeButton = quickConnectCode(page);
    await expect(codeButton).toBeVisible({ timeout: 10_000 });
    const code = (await codeButton.textContent())!.trim();
    await codeButton.click();

    await expect(page.getByText("Copied to clipboard!")).toBeVisible();
    const clipboard = await page.evaluate(() => navigator.clipboard.readText());
    expect(clipboard).toBe(code);
  });

  test("copies the code with execCommand when Clipboard API is unavailable", async ({ page }) => {
    await page.addInitScript(() => {
      Object.defineProperty(navigator, "clipboard", {
        value: undefined,
        configurable: true,
      });
      const originalExecCommand = document.execCommand.bind(document);
      document.execCommand = (command, ...args) => {
        const active = document.activeElement;
        if (
          command === "copy" &&
          active instanceof HTMLTextAreaElement
        ) {
          document.body.dataset.copiedCode = active.value;
          return true;
        }
        return originalExecCommand(command, ...args);
      };
    });
    await page.goto("/login");
    await enterServerUrl(page);

    const codeButton = quickConnectCode(page);
    await expect(codeButton).toBeVisible({ timeout: 10_000 });
    const code = (await codeButton.textContent())!.trim();
    await codeButton.click();

    await expect(page.getByText("Copied to clipboard!")).toBeVisible();
    await expect(page.locator("body")).toHaveAttribute(
      "data-copied-code",
      code,
    );
  });

  test("admin login supports Quick Connect", async ({ page, jellyfinServer }) => {
    jellyfinServer.devices = [];
    await reachAdminLogin(page);

    const codeButton = quickConnectCode(page);
    await expect(codeButton).toBeVisible({ timeout: 10_000 });
    await expect(page.getByRole("link", { name: "Authorize in Finamp" }))
      .toBeVisible();
    const code = (await codeButton.textContent())!.trim();
    expect(jellyfinServer.authorizeQuickConnect(code, true)).toBe(true);

    await expect(page).toHaveURL(/\/importLastYearsReport$/, {
      timeout: 15_000,
    });
    const session = await readSession(page);
    expect(session.token).toBe(ADMIN_TOKEN);
    expect(session.targetUserToken).toBe(USER_TOKEN);
  });

  test("admin login rejects non-admin Quick Connect accounts", async ({ page, jellyfinServer }) => {
    jellyfinServer.devices = [];
    await reachAdminLogin(page);

    const codeButton = quickConnectCode(page);
    await expect(codeButton).toBeVisible({ timeout: 10_000 });
    const code = (await codeButton.textContent())!.trim();
    expect(jellyfinServer.authorizeQuickConnect(code, false)).toBe(true);

    await expect(page.getByText("This account is not an administrator."))
      .toBeVisible({ timeout: 10_000 });
    await expect(page).toHaveURL(/\/adminLogin$/);
    const rejectedSession = await readSession(page);
    expect(rejectedSession.token).toBe(USER_TOKEN);
    expect(rejectedSession.targetUserToken).toBeUndefined();

    await page.getByRole("button", { name: "Get a new code" }).click();
    await expect(codeButton).toBeVisible({ timeout: 5_000 });
    await expect(codeButton).not.toHaveText(code);
    const adminCode = (await codeButton.textContent())!.trim();
    expect(jellyfinServer.authorizeQuickConnect(adminCode, true)).toBe(true);

    await expect(page).toHaveURL(/\/importLastYearsReport$/, {
      timeout: 15_000,
    });
    const session = await readSession(page);
    expect(session.token).toBe(ADMIN_TOKEN);
    expect(session.targetUserToken).toBe(USER_TOKEN);
  });
});
