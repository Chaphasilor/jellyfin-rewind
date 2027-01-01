import {
  ADMIN_CREDENTIALS,
  ADMIN_TOKEN,
  expect,
  JELLYFIN_URL,
  processReportAndReachLaunch,
  signInWithStoredSession,
  startAsAdmin,
  submitLogin,
  test,
  USER_TOKEN,
} from "./fixtures";

test.describe("welcome page", () => {
  test("redirects the root URL to the welcome page", async ({ page }) => {
    await page.goto("/");
    await expect(page).toHaveURL(/\/welcome$/);
    await expect(page.getByRole("heading", { name: "Welcome to" }))
      .toBeVisible();
    await expect(
      page.getByRole("img", { name: "Jellyfin Rewind Logo" }),
    ).toBeVisible();
    await expect(page.getByRole("button", { name: "Proceed to Login" }))
      .toBeVisible();
  });

  test("links to the login page", async ({ page }) => {
    await page.goto("/welcome");
    await page.getByRole("button", { name: "Proceed to Login" }).click();
    await expect(page).toHaveURL(/\/login$/);
    await expect(page.getByRole("heading", { name: "Login" })).toBeVisible();
  });

  test("shows the onboarding steps in the sidebar and allows going back", async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 900 });
    await page.goto("/login");
    const sidebar = page.getByRole("navigation", { name: "Setup" });

    await expect(sidebar).toBeVisible();
    await expect(sidebar.locator('[aria-current="step"]')).toHaveText("Login");
    // Steps further ahead can't be skipped, and say why on hover
    const launch = sidebar.getByRole("button", { name: /Launch/ });
    await expect(launch).toBeDisabled();
    await expect(launch.locator("..")).toHaveAttribute(
      "title",
      /previous steps/,
    );

    await sidebar.getByRole("button", { name: "Welcome" }).click();
    await expect(page).toHaveURL(/\/welcome$/);
    await expect(sidebar.locator('[aria-current="step"]')).toHaveText("Welcome");
  });

  test("collapses the setup substeps when everything is already set up", async ({ page, jellyfinServer }) => {
    jellyfinServer.devices = [];
    await startAsAdmin(page);
    await processReportAndReachLaunch(page);

    const sidebar = page.getByRole("navigation", { name: "Setup" });
    await expect(sidebar.locator("ol ol")).toHaveCount(0);
    await expect(sidebar.locator('[aria-current="step"]')).toHaveText("Launch");

    await sidebar.getByRole("button", { name: "Show substeps" }).click();
    await expect(sidebar.locator("ol ol")).toHaveCount(1);
    await expect(
      sidebar.getByRole("button", { name: "Login", exact: true }),
    ).toBeVisible();

    await sidebar.getByRole("button", { name: "Hide substeps" }).click();
    await expect(sidebar.locator("ol ol")).toHaveCount(0);
  });

  test("marks the setup steps as done and enables the launch step when a report exists", async ({ page, jellyfinServer }) => {
    jellyfinServer.devices = [];
    await startAsAdmin(page);
    await processReportAndReachLaunch(page);
    await page.goto("/welcome");

    const sidebar = page.getByRole("navigation", { name: "Setup" });
    await sidebar.getByRole("button", { name: "Show substeps" }).click();
    await expect(
      sidebar.getByRole("button", { name: "Login", exact: true }),
    ).toBeEnabled();

    const launch = sidebar.getByRole("button", { name: "Launch" });
    await expect(launch).toBeEnabled();
    await launch.click();
    await expect(page).toHaveURL(/\/launch$/);
  });

  test("hides the onboarding sidebar on mobile", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/login");

    await expect(page.getByRole("navigation", { name: "Setup" })).toBeHidden();
  });

  test("does not show a scrollbar while transitioning to the login page", async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 900 });
    await page.goto("/welcome");

    type TransitionMetrics = {
      maxScrollHeight: number;
      minClientWidth: number;
      sawTransition: boolean;
      done: boolean;
    };
    await page.evaluate(() => {
      const html = document.documentElement;
      const state: TransitionMetrics = {
        maxScrollHeight: html.scrollHeight,
        minClientWidth: html.clientWidth,
        sawTransition: false,
        done: false,
      };
      (window as unknown as { __transitionMetrics: TransitionMetrics })
        .__transitionMetrics = state;
      const start = performance.now();
      const sample = () => {
        state.maxScrollHeight = Math.max(state.maxScrollHeight, html.scrollHeight);
        state.minClientWidth = Math.min(state.minClientWidth, html.clientWidth);
        const contentCount = document.querySelectorAll("main > .content")
          .length;
        if (contentCount > 1) state.sawTransition = true;
        if (
          (state.sawTransition && contentCount === 1) ||
          performance.now() - start > 5000
        ) {
          state.done = true;
          return;
        }
        requestAnimationFrame(sample);
      };
      requestAnimationFrame(sample);
    });

    await page.getByRole("button", { name: "Proceed to Login" }).click();
    await expect(page).toHaveURL(/\/login$/);

    const metrics = await page.evaluate(async () => {
      const state = (window as unknown as {
        __transitionMetrics: TransitionMetrics;
      }).__transitionMetrics;
      while (!state.done) {
        await new Promise((resolve) => setTimeout(resolve, 50));
      }
      return {
        maxScrollHeight: state.maxScrollHeight,
        minClientWidth: state.minClientWidth,
        sawTransition: state.sawTransition,
        viewportWidth: window.innerWidth,
        viewportHeight: window.innerHeight,
      };
    });

    expect(metrics.sawTransition).toBe(true);
    expect(metrics.maxScrollHeight).toBeLessThanOrEqual(metrics.viewportHeight);
    expect(metrics.minClientWidth).toBe(metrics.viewportWidth);
  });

  test("shows the stored session and allows logging out", async ({ page }) => {
    await signInWithStoredSession(page, ADMIN_TOKEN);
    await page.goto("/welcome");
    await expect(page.getByText("You are currently logged into"))
      .toBeVisible();
    await expect(page.getByText("Test Jellyfin")).toBeVisible();
    await expect(page.getByText("v10.10.7")).toBeVisible();
    await expect(page.getByRole("button", { name: "Continue as admin" }))
      .toBeVisible();

    await page.getByRole("button", { name: "Log out" }).click();
    await expect(page.getByRole("button", { name: "Proceed to Login" }))
      .toBeVisible();
    const session = await page.evaluate(() => localStorage.getItem("session"));
    expect(session).toBeNull();
  });

  test("clears the stored report when logging out", async ({ page, jellyfinServer }) => {
    jellyfinServer.devices = [];
    await page.goto("/login");
    await submitLogin(
      page,
      ADMIN_CREDENTIALS.username,
      ADMIN_CREDENTIALS.password,
    );
    await processReportAndReachLaunch(page);
    expect(await page.evaluate(() => localStorage.getItem("rewindReport")))
      .toBeTruthy();

    await page.goto("/welcome");
    await page.getByRole("button", { name: "Log out" }).click();
    await expect(page.getByRole("button", { name: "Proceed to Login" }))
      .toBeVisible();
    expect(await page.evaluate(() => localStorage.getItem("rewindReport")))
      .toBeNull();

    await page.goto("/launch");
    await expect(page).toHaveURL(/\/welcome$/);
  });

  test("shows the saved report with account info on welcome", async ({ page, jellyfinServer }) => {
    jellyfinServer.devices = [];
    await page.goto("/login");
    await submitLogin(
      page,
      ADMIN_CREDENTIALS.username,
      ADMIN_CREDENTIALS.password,
    );
    await processReportAndReachLaunch(page);

    await page.goto("/welcome");
    await expect(page.getByRole("heading", { name: "Welcome back" }))
      .toBeVisible();
    await expect(page.getByText(/Your 2026 Rewind Report is still saved/))
      .toBeVisible();
    await expect(page.getByText("You are currently logged into"))
      .toBeVisible();
    await expect(page.getByRole("button", { name: "Log out" })).toBeVisible();

    await page.getByRole("button", { name: "View your Rewind" }).click();
    await expect(page).toHaveURL(/\/launch$/);
  });

  test("formats Jellyfin 12 versions without trailing .0", async ({ page, jellyfinServer }) => {
    jellyfinServer.serverInfo.Version = "12.4.0";
    await signInWithStoredSession(page, ADMIN_TOKEN);
    await page.goto("/welcome");

    await expect(page.getByText("v12.4", { exact: true })).toBeVisible();
    await expect(page.getByText("v12.4.0")).toHaveCount(0);
  });

  test("shows both logged in accounts and their roles", async ({ page }) => {
    await page.addInitScript(
      (session) => {
        window.localStorage.setItem("session", JSON.stringify(session));
      },
      { token: ADMIN_TOKEN, url: JELLYFIN_URL, targetUserToken: USER_TOKEN },
    );
    await page.goto("/welcome");

    await expect(page.getByText("alice", { exact: true })).toBeVisible();
    await expect(page.getByText("admin", { exact: true })).toBeVisible();
    await expect(page.getByText(/main account, source for stats/))
      .toBeVisible();
    await expect(page.getByText(/admin account/)).toBeVisible();
  });

  test("shows the user avatar next to the name when available", async ({ page }) => {
    await page.route(
      /\/Users\/user-admin\/Images\/Primary/,
      (route) =>
        route.fulfill({
          status: 200,
          contentType: "image/png",
          body: Buffer.from(
            "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=",
            "base64",
          ),
        }),
    );
    await signInWithStoredSession(page, ADMIN_TOKEN);
    await page.goto("/welcome");

    const avatar = page.getByRole("img", { name: "User avatar" });
    await expect(avatar).toBeVisible();
    await expect(avatar).toHaveAttribute(
      "src",
      /\/Users\/user-admin\/Images\/Primary\?.*tag=admin-image-tag/,
    );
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
