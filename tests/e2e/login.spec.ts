import type { BrowserContext } from "@playwright/test";
import {
  ADMIN_CREDENTIALS,
  ADMIN_TOKEN,
  expect,
  JELLYFIN_URL,
  submitLogin,
  test,
  USER_CREDENTIALS,
} from "./fixtures";
import type { MockJellyfin } from "./mock-jellyfin/server";

const CORS_HEADERS = {
  "access-control-allow-origin": "*",
  "access-control-allow-methods": "GET, POST, OPTIONS",
  "access-control-allow-headers": "Authorization, Content-Type",
};

async function routeAlternateJellyfinOrigins(
  context: BrowserContext,
  mock: MockJellyfin,
  successOrigin: string,
) {
  const attempts: string[] = [];
  await context.route(
    /^https?:\/\/jellyfin\.test(?::\d+)?\//,
    async (route) => {
      const request = route.request();
      const url = new URL(request.url());
      if (
        request.method() === "GET" && url.pathname === "/System/Info/Public"
      ) {
        attempts.push(url.origin);
      }
      if (url.origin === successOrigin) {
        await mock.handle(route);
        return;
      }
      if (request.method() === "OPTIONS") {
        await route.fulfill({ status: 204, headers: CORS_HEADERS });
        return;
      }
      await route.abort();
    },
  );
  return attempts;
}

test.describe("login page", () => {
  test("validates the server URL and shows a checkmark once it responds", async ({ page }) => {
    await page.goto("/login");
    const serverInput = page.locator('input[name="serverUrl"]');
    await serverInput.pressSequentially(JELLYFIN_URL);
    await expect(page.locator(".animate-spin")).toBeVisible();
    await expect(page.locator("svg.icon-tabler-check")).toBeVisible({
      timeout: 8_000,
    });
  });

  test("validates the server URL when it is autofilled", async ({ page }) => {
    await page.goto("/login");
    await page.locator('input[name="serverUrl"]').fill(JELLYFIN_URL);
    await expect(page.locator("svg.icon-tabler-check")).toBeVisible({
      timeout: 8_000,
    });
    await expect(page.getByText("Test Jellyfin")).toBeVisible();
  });

  test("does not re-check when session restore finishes after editing the URL", async ({ page, jellyfinServer }) => {
    await page.addInitScript(
      (session) => {
        window.localStorage.setItem("session", JSON.stringify(session));
      },
      { token: ADMIN_TOKEN, url: JELLYFIN_URL },
    );
    let userMeRequests = 0;
    await page.route("**/Users/Me", async (route) => {
      userMeRequests += 1;
      if (userMeRequests === 1) {
        await new Promise((resolve) => setTimeout(resolve, 3_000));
      }
      await jellyfinServer.handle(route);
    });

    await page.goto("/login");
    const serverInput = page.locator('input[name="serverUrl"]');
    await serverInput.fill("jellyfin.test");
    await expect(page.getByText("Test Jellyfin")).toBeVisible({
      timeout: 8_000,
    });
    await page.waitForTimeout(1_200);
    await serverInput.blur();

    await expect(page.getByText("Connecting to server...")).toHaveCount(0);
    await expect(page.locator(".animate-spin")).toHaveCount(0);
    await expect(serverInput).toHaveValue("jellyfin.test");
  });

  test("shows a loading state while connecting to the server", async ({ page, jellyfinServer }) => {
    await page.route("**/System/Info/Public", async (route) => {
      if (route.request().method() === "GET") {
        await new Promise((resolve) => setTimeout(resolve, 1000));
      }
      await jellyfinServer.handle(route);
    });
    await page.goto("/login");
    await page.locator('input[name="serverUrl"]').fill(JELLYFIN_URL);

    await expect(page.getByText("Connecting to server...")).toBeVisible({
      timeout: 5_000,
    });
    await expect(page.locator(".animate-spin")).toBeVisible();
    await expect(page.getByText("Test Jellyfin")).toBeVisible({
      timeout: 8_000,
    });
    await expect(page.getByText("Connecting to server...")).toHaveCount(0);
  });

  test("keeps one spinner in place while connecting and loading Quick Connect", async ({ page, jellyfinServer }) => {
    await page.route("**/QuickConnect/Enabled", async (route) => {
      if (route.request().method() !== "OPTIONS") {
        await new Promise((resolve) => setTimeout(resolve, 1_500));
      }
      await jellyfinServer.handle(route);
    });

    await page.goto("/login");
    await page.locator('input[name="serverUrl"]').fill(JELLYFIN_URL);

    const spinner = page.locator(".animate-spin");
    await expect(spinner).toHaveCount(1);
    const spinnerCenter = async () => {
      const box = (await spinner.boundingBox())!;
      return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
    };
    const before = await spinnerCenter();

    // The server answered, but Quick Connect hasn't settled yet.
    await page.waitForRequest("**/QuickConnect/Enabled");
    await expect(spinner).toHaveCount(1);
    await expect(page.getByText("Test Jellyfin")).toHaveCount(0);
    const during = await spinnerCenter();
    expect(Math.abs(during.x - before.x)).toBeLessThan(2);
    expect(Math.abs(during.y - before.y)).toBeLessThan(2);

    await expect(page.getByText("Use Quick Connect code")).toBeVisible(
      { timeout: 10_000 },
    );
    await expect(spinner).toHaveCount(0);
  });

  test("shows server info once connected", async ({ page }) => {
    await page.goto("/login");
    await expect(page.getByText("Test Jellyfin")).toHaveCount(0);
    await page.locator('input[name="serverUrl"]').pressSequentially(
      JELLYFIN_URL,
    );
    await expect(page.getByText("Test Jellyfin")).toBeVisible({
      timeout: 8_000,
    });
    await expect(page.getByText("v10.10.7")).toBeVisible();
    await expect(page.getByRole("img", { name: "Jellyfin Logo" }))
      .toBeVisible();
  });

  test("does not validate an empty server URL", async ({ page }) => {
    await page.goto("/login");
    const serverInput = page.locator('input[name="serverUrl"]');
    await serverInput.pressSequentially("abc");
    await serverInput.fill("");
    await serverInput.blur();
    await page.waitForTimeout(2600);
    await page.getByRole("button", { name: "Log In" }).click();
    await expect(page.locator(".warning")).toHaveCount(0);
  });

  test("shows an error for a malformed server URL", async ({ page }) => {
    await page.goto("/login");
    await submitLogin(page, "admin", "whatever", "http://");
    await expect(page.getByText("Enter a valid server address."))
      .toBeVisible();
  });

  test("falls back to http and default port for host-only server URLs", async ({ page, context, jellyfinServer }) => {
    jellyfinServer.devices = [];
    const attempts = await routeAlternateJellyfinOrigins(
      context,
      jellyfinServer,
      "http://jellyfin.test:8096",
    );
    await page.goto("/login");
    await submitLogin(
      page,
      ADMIN_CREDENTIALS.username,
      ADMIN_CREDENTIALS.password,
      "jellyfin.test",
    );
    await expect(page).toHaveURL(/\/importLastYearsReport$/, {
      timeout: 10_000,
    });
    expect(attempts.slice(0, 3)).toEqual([
      "https://jellyfin.test",
      "http://jellyfin.test",
      "http://jellyfin.test:8096",
    ]);
    const session = await page.evaluate(() =>
      JSON.parse(localStorage.getItem("session") ?? "{}")
    ) as { token?: string; url?: string };
    expect(session.token).toBe(ADMIN_TOKEN);
    expect(session.url).toBe("http://jellyfin.test:8096");
  });

  test("accepts host and port without scheme", async ({ page, context, jellyfinServer }) => {
    jellyfinServer.devices = [];
    const attempts = await routeAlternateJellyfinOrigins(
      context,
      jellyfinServer,
      "http://jellyfin.test:8096",
    );
    await page.goto("/login");
    await submitLogin(
      page,
      ADMIN_CREDENTIALS.username,
      ADMIN_CREDENTIALS.password,
      "jellyfin.test:8096",
    );
    await expect(page).toHaveURL(/\/importLastYearsReport$/, {
      timeout: 10_000,
    });
    expect(attempts.slice(0, 2)).toEqual([
      "https://jellyfin.test:8096",
      "http://jellyfin.test:8096",
    ]);
    const session = await page.evaluate(() =>
      JSON.parse(localStorage.getItem("session") ?? "{}")
    ) as { url?: string };
    expect(session.url).toBe("http://jellyfin.test:8096");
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
    await expect(page.getByText("Server responded with HTTP 500."))
      .toBeVisible();
  });

  test("shows a short error when the server is unreachable", async ({ page }) => {
    await page.goto("/login");
    await page.route("**/System/Info/Public", (route) => route.abort());
    await submitLogin(
      page,
      ADMIN_CREDENTIALS.username,
      ADMIN_CREDENTIALS.password,
    );
    await expect(
      page.getByText(
        "Could not reach the server. Check the address and network.",
      ),
    ).toBeVisible();
  });

  test("shows an error for wrong credentials", async ({ page }) => {
    await page.goto("/login");
    await submitLogin(page, ADMIN_CREDENTIALS.username, "wrong-password");
    await expect(page.getByText("Incorrect username or password."))
      .toBeVisible();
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
