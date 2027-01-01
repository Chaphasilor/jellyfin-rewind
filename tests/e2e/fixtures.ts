import {
  expect,
  type Page,
  type Response,
  test as base,
} from "@playwright/test";
import {
  ADMIN_CREDENTIALS,
  ADMIN_TOKEN,
  USER_CREDENTIALS,
  USER_TOKEN,
} from "./mock-jellyfin/data";
import { MockJellyfin } from "./mock-jellyfin/server";

export const JELLYFIN_URL = "https://jellyfin.test";

export { ADMIN_CREDENTIALS, ADMIN_TOKEN, USER_CREDENTIALS, USER_TOKEN };

type Fixtures = {
  jellyfinServer: MockJellyfin;
  pageErrors: Error[];
};

export const test = base.extend<Fixtures>({
  jellyfinServer: async ({ context }, use) => {
    const server = new MockJellyfin();
    await context.route(
      `${JELLYFIN_URL}/**`,
      (route) => server.handle(route),
    );
    await use(server);
  },
  // Make the mock server part of every test, even when the test doesn't need
  // direct access to its state.
  page: async ({ page, jellyfinServer }, use) => {
    void jellyfinServer;
    await use(page);
  },
  pageErrors: async ({ page }, use) => {
    const errors: Error[] = [];
    page.on("pageerror", (error) => errors.push(error));
    await use(errors);
  },
});

export { expect };

/**
 * Tracks completed responses for a path suffix and allows tests to wait until
 * a known number of calls has finished before changing mock state.
 */
export function trackResponses(page: Page, pathSuffix: string) {
  const responses: Promise<unknown>[] = [];
  page.on("response", (response) => {
    if (response.url().endsWith(pathSuffix)) {
      responses.push(response.finished());
    }
  });
  return {
    waitFor: async (count: number) => {
      await expect.poll(() => responses.length).toBeGreaterThanOrEqual(count);
      await Promise.all(responses);
    },
  };
}

export async function signInWithStoredSession(page: Page, token: string) {
  await page.addInitScript(
    (session) => {
      window.localStorage.setItem("session", JSON.stringify(session));
    },
    { token, url: JELLYFIN_URL },
  );
}

export async function startAsAdmin(page: Page) {
  await signInWithStoredSession(page, ADMIN_TOKEN);
  await page.goto("/welcome");
  await page.getByRole("button", { name: "Continue as admin" }).click();
}

export async function submitLogin(
  page: Page,
  username: string,
  password: string,
  serverUrl = JELLYFIN_URL,
) {
  await page.locator('input[name="serverUrl"]').fill(serverUrl);
  await page.locator('input[name="username"]').fill(username);
  await page.locator('input[name="password"]').fill(password);
  await page.getByRole("button", { name: "Log In" }).click();
}

export async function submitAdminLogin(
  page: Page,
  username: string,
  password: string,
) {
  await page.locator('input[name="username"]').fill(username);
  await page.locator('input[name="password"]').fill(password);
  await page.getByRole("button", { name: "Log In" }).click();
}

/**
 * PageTransition keeps the previous page in the DOM while it animates out,
 * which briefly leaves two `.content` containers in the layout.
 */
export async function waitForPageTransition(page: Page) {
  await expect(page.locator("main > .content")).toHaveCount(1);
}

/** Logs in with a non-admin account, which redirects to /adminLogin. */
export async function reachAdminLogin(page: Page) {
  // The admin login page restores the existing session on mount before its
  // form can be used, which triggers two /Users/Me requests.
  const sessionLoads: Promise<unknown>[] = [];
  const onResponse = (response: Response) => {
    if (response.url().endsWith("/Users/Me")) {
      sessionLoads.push(response.finished());
    }
  };
  page.on("response", onResponse);

  await page.goto("/login");
  await submitLogin(page, USER_CREDENTIALS.username, USER_CREDENTIALS.password);
  await expect(page).toHaveURL(/\/adminLogin$/);
  await expect(page.getByRole("heading", { name: "Admin Login" }))
    .toBeVisible();
  await waitForPageTransition(page);
  await expect.poll(() => sessionLoads.length).toBeGreaterThanOrEqual(2);
  await Promise.all(sessionLoads);

  page.off("response", onResponse);
}

export async function listFeatureIds(page: Page) {
  return await page.locator('[id^="feature-"]').evaluateAll((elements) =>
    elements.map((element) => element.id)
  );
}

export async function clickNextSlide(page: Page) {
  const viewport = page.viewportSize()!;
  await page.mouse.click(5, viewport.height - 5);
}

export async function clickPreviousSlide(page: Page) {
  await page.mouse.click(5, 5);
}

export async function nextSlide(page: Page, expectedId: string) {
  await clickNextSlide(page);
  await expect(page.locator(`#${expectedId}`)).toBeInViewport({ ratio: 0.6 });
}

export async function previousSlide(page: Page, expectedId: string) {
  await clickPreviousSlide(page);
  await expect(page.locator(`#${expectedId}`)).toBeInViewport({ ratio: 0.6 });
}

/** Returns the index of the feature nearest to the top of the viewport. */
export async function currentFeatureIndex(page: Page) {
  const ids = await listFeatureIds(page);
  const currentId = await page.evaluate(() => {
    const elements = [...document.querySelectorAll('[id^="feature-"]')];
    let best = elements[0];
    let bestDistance = Infinity;
    for (const element of elements) {
      const distance = Math.abs(element.getBoundingClientRect().top);
      if (distance < bestDistance) {
        bestDistance = distance;
        best = element;
      }
    }
    return best?.id ?? "";
  });
  return ids.indexOf(currentId);
}

/** Clicks through the rewind until the given feature is on screen. */
export async function advanceToFeature(page: Page, targetId: string) {
  const ids = await listFeatureIds(page);
  const targetIndex = ids.indexOf(targetId);
  if (targetIndex === -1) {
    throw new Error(
      `Feature ${targetId} is not rendered. Rendered features: ${
        ids.join(", ")
      }`,
    );
  }
  const currentIndex = await currentFeatureIndex(page);
  if (currentIndex > targetIndex) {
    throw new Error(
      `Feature ${targetId} is behind the current feature ${ids[currentIndex]}`,
    );
  }
  for (let i = currentIndex; i < targetIndex; i++) {
    await nextSlide(page, ids[i + 1]);
  }
}

/** Waits for the launch page's story preview card to render. */
export async function expectLaunchPageReady(page: Page) {
  await expect(page.getByRole("button", { name: /Launch Jellyfin Rewind/ }))
    .toBeVisible();
  await expect(page.getByText(/minutes listened in/)).toBeVisible();
}

export async function processReportAndReachLaunch(page: Page) {
  await expect(page).toHaveURL(/\/importLastYearsReport$/);
  await page.getByRole("button", {
    name: "Continue without last year's report",
  })
    .click();
  await expect(page).toHaveURL(/\/launch$/);
  await expectLaunchPageReady(page);
}

export async function launchRewind(page: Page) {
  await page.getByRole("button", { name: /Launch Jellyfin Rewind/ }).click();
  await expect(page).toHaveURL(/\/rewind$/);
  await expect(page.locator("#feature-0")).toBeInViewport({ ratio: 0.6 });
}
