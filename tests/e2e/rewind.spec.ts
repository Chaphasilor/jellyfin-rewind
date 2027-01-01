import { readFileSync, writeFileSync } from "node:fs";
import type { Page } from "@playwright/test";
import {
  advanceToFeature,
  expect,
  launchRewind,
  listFeatureIds,
  nextSlide,
  previousSlide,
  processReportAndReachLaunch,
  signInWithStoredSession,
  startAsAdmin,
  test,
  USER_TOKEN,
  waitForPageTransition,
} from "./fixtures";
import type { MockJellyfin } from "./mock-jellyfin/server";

async function reachRewind(page: Page, jellyfinServer: MockJellyfin) {
  jellyfinServer.devices = [];
  await startAsAdmin(page);
  await processReportAndReachLaunch(page);
  await launchRewind(page);
}

test.describe("rewind", () => {
  test("renders all the report features in order with the expected data", async ({ page, jellyfinServer }) => {
    await reachRewind(page, jellyfinServer);
    const ids = await listFeatureIds(page);
    expect(ids).toEqual([
      "feature-0",
      "feature-2",
      "feature-3",
      "feature-4",
      "feature-5",
      "feature-6",
      "feature-7",
      "feature-8",
      "feature-9",
      "feature-10",
      "feature-11",
      "feature-12",
      "feature-13",
      "feature-14",
      "feature-15",
      "feature-16",
      "feature-17",
    ]);

    const expectedContent: Record<string, string[]> = {
      "feature-0": ["Welcome to", "Jellyfin Rewind 2026!", "Let's Go!"],
      "feature-2": [
        "Your Total Playtime",
        "of 2026:",
        "total streams.",
        "unique tracks.",
        "unique artists.",
        "unique albums.",
      ],
      "feature-3": [
        "Your Top Track",
        "of 2026:",
        "Foo Fighters -",
        "Everlong",
        "Streamed",
        "minutes.",
      ],
      "feature-4": ["Your Top Tracks", "of the year"],
      "feature-5": [
        "That's on how many days you listened to music through Jellyfin this year.",
      ],
      "feature-6": [
        "Your Top Artist",
        "of 2026:",
        "Foo Fighters",
        "Streamed",
      ],
      "feature-7": ["Your Top Artists", "of the year"],
      "feature-8": [
        "Your Library & You",
        "favorite tracks.",
        "unique tracks.",
        "albums.",
        "artists.",
      ],
      "feature-9": ["Your Top Album", "of 2026:", "The Colour and the Shape"],
      "feature-10": ["Your Top Albums", "of the year"],
      "feature-11": [
        "Your Listening Habits",
        "...compared to last year!",
        "This year, you listened to",
        "???",
        "than in 2025.",
      ],
      "feature-12": [
        "Remember These Forgotten Favorites?",
        "Here are 3 tracks you loved earlier this year",
        "Midnight City",
        "Skipped Song",
        "Blinding Lights",
      ],
      "feature-13": ["Your Top Genres", "of the year", "Rock", "Pop"],
      "feature-14": [
        "Til the end:",
        "Tracks you never skipped",
        "Everlong",
        "Blinding Lights",
      ],
      "feature-15": [
        "Sick of it:",
        "Tracks you skipped the most",
        "Skipped Song",
      ],
      "feature-16": [
        "admin",
        "Report",
        "2026",
        "minutes listened",
        "Top Track",
        "Top Artist",
        "Everlong",
        "Foo Fighters",
      ],
      "feature-17": [
        "That was",
        "Download Your",
        "Rewind Report",
        "See you next year!",
      ],
    };

    for (let i = 0; i < ids.length; i++) {
      const id = ids[i];
      const slide = page.locator(`#${id}`);
      await expect(slide).toBeInViewport({ ratio: 0.6 });
      for (const text of expectedContent[id]) {
        await expect(slide, `Expected #${id} to contain "${text}"`)
          .toContainText(text);
      }
      if (i < ids.length - 1) {
        await nextSlide(page, ids[i + 1]);
      }
    }
  });

  test("navigates forward and backward with clicks and the mouse wheel", async ({ page, jellyfinServer }) => {
    await reachRewind(page, jellyfinServer);
    const ids = await listFeatureIds(page);

    await nextSlide(page, ids[1]);
    await nextSlide(page, ids[2]);
    await previousSlide(page, ids[1]);
    await previousSlide(page, ids[0]);

    await page.mouse.wheel(0, 200);
    await expect(page.locator(`#${ids[1]}`)).toBeInViewport({ ratio: 0.6 });
    await page.mouse.wheel(0, -200);
    await expect(page.locator(`#${ids[0]}`)).toBeInViewport({ ratio: 0.6 });
  });

  test("jumps to any feature from the sidebar", async ({ page, jellyfinServer }) => {
    await reachRewind(page, jellyfinServer);
    const sidebar = page.getByRole("navigation", { name: /Rewind 2026/ });

    await expect(sidebar.locator('[aria-current="step"]')).toHaveText("Intro");

    await sidebar.getByRole("button", { name: "Outro", exact: true }).click();
    await expect(page.locator("#feature-17")).toBeInViewport({ ratio: 0.6 });
    await expect(sidebar.locator('[aria-current="step"]')).toHaveText("Outro");

    await sidebar.getByRole("button", { name: "Top Track", exact: true })
      .click();
    await expect(page.locator("#feature-3")).toBeInViewport({ ratio: 0.6 });
    await expect(sidebar.locator('[aria-current="step"]')).toHaveText(
      "Top Track",
    );
  });

  test("navigates forward and backward with the arrow keys", async ({ page, jellyfinServer }) => {
    await reachRewind(page, jellyfinServer);
    const ids = await listFeatureIds(page);

    await page.keyboard.press("ArrowRight");
    await expect(page.locator(`#${ids[1]}`)).toBeInViewport({ ratio: 0.6 });
    await page.keyboard.press("ArrowDown");
    await expect(page.locator(`#${ids[2]}`)).toBeInViewport({ ratio: 0.6 });

    await page.keyboard.press("ArrowLeft");
    await expect(page.locator(`#${ids[1]}`)).toBeInViewport({ ratio: 0.6 });
    await page.keyboard.press("ArrowUp");
    await expect(page.locator(`#${ids[0]}`)).toBeInViewport({ ratio: 0.6 });

    await page.keyboard.press("Control+ArrowRight");
    await expect(page.locator(`#${ids[0]}`)).toBeInViewport({ ratio: 0.6 });
  });

  test("ignores arrow keys while the accuracy disclaimer is open", async ({ page, jellyfinServer }) => {
    await reachRewind(page, jellyfinServer);
    const ids = await listFeatureIds(page);

    await page.getByRole("button", { name: "Accuracy Disclaimer" }).click();
    await expect(page.getByText("not possible to limit the data to 2026"))
      .toBeVisible();

    await page.keyboard.press("ArrowRight");
    await expect(page.locator(`#${ids[0]}`)).toBeInViewport({ ratio: 0.6 });
    await expect(page.locator(`#${ids[1]}`)).not.toBeInViewport({ ratio: 0.6 });
  });

  test("opens and closes the accuracy disclaimer from the intro", async ({ page, jellyfinServer }) => {
    await reachRewind(page, jellyfinServer);
    await page.getByRole("button", { name: "Accuracy Disclaimer" }).click();
    await expect(page.getByText("not possible to limit the data to 2026"))
      .toBeVisible();
    await page.getByTitle("Close dialog").click();
    await expect(page.getByText("not possible to limit the data to 2026"))
      .toBeHidden();
  });

  test("hides Playback Reporting setup links when the plugin is configured correctly", async ({ page, jellyfinServer }) => {
    await reachRewind(page, jellyfinServer);
    await page.getByRole("button", { name: "Accuracy Disclaimer" }).click();

    await expect(
      page.getByText(
        /Playback Reporting is installed and configured correctly/,
      ),
    ).toBeVisible();
    await expect(page.getByRole("link", { name: "Open Plugins Page!" }))
      .toHaveCount(0);
    await expect(page.getByRole("link", { name: "Open Settings" }))
      .toHaveCount(0);
  });

  test("shows the plugin setup link when Playback Reporting is missing", async ({ page, jellyfinServer }) => {
    jellyfinServer.devices = [];
    jellyfinServer.playbackReporting.installed = false;
    await startAsAdmin(page);
    await expect(page).toHaveURL(/\/playbackReportingIssues$/);
    await page
      .getByRole("button", { name: "Continue anyway (not recommended!)" })
      .click();
    await expect(page).toHaveURL(/\/importLastYearsReport$/);
    await processReportAndReachLaunch(page);
    await launchRewind(page);
    await page.getByRole("button", { name: "Accuracy Disclaimer" }).click();

    await expect(
      page.getByText(/The Playback Reporting plugin isn't installed yet/),
    ).toBeVisible();
    await expect(page.getByRole("link", { name: "Open Plugins Page!" }))
      .toBeVisible();
    await expect(page.getByRole("link", { name: "Open Settings" }))
      .toHaveCount(0);
  });

  test("shows the admin requirement when Playback Reporting cannot be checked", async ({ page, jellyfinServer }) => {
    jellyfinServer.devices = [];
    await signInWithStoredSession(page, USER_TOKEN);
    await page.goto("/welcome");
    await page.getByRole("button", { name: "Continue as alice" }).click();
    await expect(page).toHaveURL(/\/adminLogin$/);
    await page
      .getByRole("button", { name: /Continue without administrator access/ })
      .click();
    await expect(page).toHaveURL(/\/importLastYearsReport$/);
    await processReportAndReachLaunch(page);
    await launchRewind(page);
    await page.getByRole("button", { name: "Accuracy Disclaimer" }).click();

    await expect(
      page.getByText(/Playback Reporting needs an administrator account/),
    ).toBeVisible();
    await expect(page.getByRole("link", { name: "Open Plugins Page!" }))
      .toHaveCount(0);
    await expect(page.getByRole("link", { name: "Open Settings" }))
      .toHaveCount(0);
  });

  test("toggles the sound and remembers it across reloads", async ({ page, jellyfinServer }) => {
    await reachRewind(page, jellyfinServer);
    const volumeToggle = page.locator("#volumeToggle button");
    await expect(volumeToggle.locator("svg.icon-tabler-volume")).toBeVisible();
    await volumeToggle.click();
    await expect(volumeToggle.locator("svg.icon-tabler-volume-off"))
      .toBeVisible();

    await page.reload();
    await expect(volumeToggle.locator("svg.icon-tabler-volume-off"))
      .toBeVisible();

    await volumeToggle.click();
    await expect(volumeToggle.locator("svg.icon-tabler-volume")).toBeVisible();
  });

  test("pauses playback while the window is unfocused and resumes after", async ({ page, jellyfinServer }) => {
    await reachRewind(page, jellyfinServer);
    await nextSlide(page, "feature-2");
    await nextSlide(page, "feature-3");

    const anyPlaying = () =>
      page.evaluate(() =>
        [...document.querySelectorAll<HTMLAudioElement>("audio")].some((
          audio,
        ) => !audio.paused)
      );
    await expect.poll(anyPlaying).toBe(true);

    // A synthetic blur leaves document.hasFocus() true, so a stray real focus
    // event from the browser would resume early; report focus loss faithfully.
    await page.evaluate(() => {
      const focused = document.hasFocus.bind(document);
      (window as any).__restoreHasFocus = () => {
        document.hasFocus = focused;
      };
      document.hasFocus = () => false;
      window.dispatchEvent(new Event("blur"));
    });
    await expect.poll(anyPlaying, { timeout: 3000 }).toBe(false);

    // navigating while unfocused must not start playback
    await page.evaluate(() =>
      document.dispatchEvent(
        new KeyboardEvent("keydown", { key: "ArrowDown", bubbles: true }),
      )
    );
    await expect(page.locator("#feature-4")).toBeInViewport({ ratio: 0.6 });
    await page.waitForTimeout(1500);
    expect(await anyPlaying()).toBe(false);

    await page.evaluate(() => {
      (window as any).__restoreHasFocus();
      window.dispatchEvent(new Event("focus"));
    });
    await expect.poll(anyPlaying).toBe(true);
  });

  test("closes the rewind with the toolbar button", async ({ page, jellyfinServer }) => {
    await reachRewind(page, jellyfinServer);
    await nextSlide(page, "feature-2");

    await page.locator("#closeRewind button").click();
    await expect(page).toHaveURL(/\/welcome$/);
    await waitForPageTransition(page);
  });

  test("keeps the rewind after a page reload", async ({ page, jellyfinServer }) => {
    await reachRewind(page, jellyfinServer);

    jellyfinServer.libraries = [];
    await page.reload();

    await expect(page).toHaveURL(/\/rewind$/);
    await expect(page.locator("#feature-0")).toContainText("Welcome to");
  });

  test("downloads the generated report from the outro", async ({ page, jellyfinServer }) => {
    await reachRewind(page, jellyfinServer);
    await advanceToFeature(page, "feature-17");

    const downloadPromise = page.waitForEvent("download");
    await page.getByRole("button", { name: /Download Your\s+Rewind Report/ })
      .click();
    const download = await downloadPromise;
    expect(download.suggestedFilename()).toMatch(
      /^jellyfin-rewind-report-2026_for-admin_\d{4}-\d{2}-\d{2}\.json$/,
    );

    const path = await download.path();
    const report = JSON.parse(readFileSync(path, "utf8"));
    expect(report.jellyfinRewindReport.year).toBe(2026);
    expect(report.jellyfinRewindReport.user.name).toBe("admin");
    expect(report.jellyfinRewindReport.playbackReportAvailable).toBe(true);
    expect(report.jellyfinRewindReport.playbackReportComplete).toBe(true);
    expect(
      report.jellyfinRewindReport.generalStats.totalPlays.playbackReport,
    ).toBeGreaterThan(0);
    expect(report.jellyfinRewindReport.tracks.playCount.playbackReport[0].name)
      .toBe("Everlong");
  });

  test("round-trips the downloaded report into next year's delta", async ({ page, jellyfinServer }) => {
    await reachRewind(page, jellyfinServer);
    await advanceToFeature(page, "feature-17");

    const downloadPromise = page.waitForEvent("download");
    await page.getByRole("button", { name: /Download Your\s+Rewind Report/ })
      .click();
    const reportPath = await (await downloadPromise).path();
    const report = JSON.parse(readFileSync(reportPath, "utf8"));
    // simulate importing the report next year
    report.jellyfinRewindReport.year -= 1;
    writeFileSync(reportPath, JSON.stringify(report));

    // Start over, as a user would when coming back the next year.
    await page.goto("/welcome");
    await page.getByRole("button", {
      name: "Delete saved report and start over",
    }).click();
    await expect(page).toHaveURL(/\/importLastYearsReport$/);
    await waitForPageTransition(page);
    await page.locator("#import-file").setInputFiles(reportPath);
    await expect(page).toHaveURL(/\/launch$/, { timeout: 15_000 });
    await waitForPageTransition(page);

    await page.getByRole("button", { name: /Launch Jellyfin Rewind/ }).click();
    await expect(page).toHaveURL(/\/rewind$/);
    await expect(page.locator("#feature-0")).toBeInViewport({ ratio: 0.6 });

    await advanceToFeature(page, "feature-11");
    const delta = page.locator("#feature-11");
    await expect(delta).toContainText("than in 2025");
    await expect(delta).not.toContainText("???");
  });

  test("falls back to Jellyfin data when there is no playback report data", async ({ page, jellyfinServer }) => {
    jellyfinServer.devices = [];
    jellyfinServer.listens = [];
    await startAsAdmin(page);
    await processReportAndReachLaunch(page);
    await launchRewind(page);

    const ids = await listFeatureIds(page);
    expect(ids).toContain("feature-12");
    expect(ids).not.toContain("feature-14");
    expect(ids).toContain("feature-1");

    await nextSlide(page, "feature-1");
    const disclaimer = page.locator("#feature-1");
    await expect(disclaimer).toContainText("sourced from Jellyfin directly");
    await expect(
      disclaimer.getByRole("button", { name: "Log in as admin" }),
    ).toHaveCount(0);

    await disclaimer.getByRole("button", { name: "Understood, continue!" })
      .click();
    await expect(page.locator("#feature-2")).toBeInViewport({ ratio: 0.6 });
    await expect(page.locator("#feature-2")).toContainText(
      "Your Total Playtime",
    );
    await expect(
      page.locator("#feature-2").getByTitle("Learn about data accuracy"),
    ).toBeVisible();

    await page.locator("#feature-2").getByTitle("Learn about data accuracy")
      .click();
    await expect(page.getByText("not possible to limit the data to 2026"))
      .toBeVisible();
    await page.getByTitle("Close dialog").click();
  });
});

test.describe("rewind touch gestures", () => {
  test.use({ hasTouch: true, viewport: { width: 390, height: 844 } });

  test("navigates with vertical swipes", async ({ page, jellyfinServer }) => {
    await reachRewind(page, jellyfinServer);
    const ids = await listFeatureIds(page);

    await swipe(page, 600, 400);
    await expect(page.locator(`#${ids[1]}`)).toBeInViewport({ ratio: 0.6 });

    await swipe(page, 400, 600);
    await expect(page.locator(`#${ids[0]}`)).toBeInViewport({ ratio: 0.6 });
  });

  test("navigates with a slow swipe", async ({ page, jellyfinServer }) => {
    await reachRewind(page, jellyfinServer);
    const ids = await listFeatureIds(page);

    await swipe(page, 600, 400, { durationMs: 700 });
    await expect(page.locator(`#${ids[1]}`)).toBeInViewport({ ratio: 0.6 });
  });

  test("ignores multi-touch gestures", async ({ page, jellyfinServer }) => {
    await reachRewind(page, jellyfinServer);

    await swipe(page, 600, 400, { touchCount: 2 });
    await expect(page.locator("#feature-0")).toBeInViewport({ ratio: 0.6 });
    await expect(page.locator("#feature-2")).not.toBeInViewport({ ratio: 0.6 });
  });

  test("does not navigate when swiping inside a modal", async ({ page, jellyfinServer }) => {
    await reachRewind(page, jellyfinServer);
    await page.getByRole("button", { name: "Accuracy Disclaimer" }).click();
    await expect(page.getByText("not possible to limit the data to 2026"))
      .toBeVisible();

    await swipe(page, 600, 400, { targetSelector: ".fixed.z-50" });
    await expect(page.locator("#feature-0")).toBeInViewport({ ratio: 0.6 });
    await expect(page.locator("#feature-2")).not.toBeInViewport({ ratio: 0.6 });
  });
});

test.describe("rewind on a short desktop viewport", () => {
  test.use({ viewport: { width: 1280, height: 520 } });

  test("fits every slide into the viewport", async ({ page, jellyfinServer }) => {
    await reachRewind(page, jellyfinServer);
    const overflowing = await page.evaluate(() =>
      [...document.querySelectorAll<HTMLElement>('[id^="feature-"]')]
        .filter((slide) => slide.scrollHeight > slide.clientHeight + 1)
        .map((slide) => slide.id)
    );
    expect(overflowing).toEqual([]);
  });
});

test.describe("rewind summary on a phone", () => {
  test.use({ viewport: { width: 375, height: 667 } });

  test("keeps the header clear of the close and mute buttons", async ({ page, jellyfinServer }) => {
    await reachRewind(page, jellyfinServer);
    await advanceToFeature(page, "feature-16");

    const overlaps = await page.evaluate(() => {
      const rect = (selector: string) =>
        document.querySelector(selector)!.getBoundingClientRect();
      const fixed = {
        close: rect("#closeRewind button"),
        mute: rect("#volumeToggle button"),
      };
      const summary = "#feature-16";
      const header = {
        avatar: rect(`${summary} .rounded-full`),
        download: rect(`${summary} [aria-label="Download Summary as image"]`),
        share: rect(`${summary} [aria-label="Share Summary image"]`),
      };
      const hits: string[] = [];
      for (const [fixedName, a] of Object.entries(fixed)) {
        for (const [headerName, b] of Object.entries(header)) {
          if (
            a.left < b.right && b.left < a.right && a.top < b.bottom &&
            b.top < a.bottom
          ) {
            hits.push(`${fixedName}/${headerName}`);
          }
        }
      }
      return hits;
    });
    expect(overlaps).toEqual([]);
  });
});

test.describe("rewind wheel and scroll handling", () => {
  test.use({ viewport: { width: 375, height: 667 } });

  test("collapses rapid wheel bursts and ignores pinch zoom or horizontal scrolling", async ({ page, jellyfinServer }) => {
    await reachRewind(page, jellyfinServer);
    const ids = await listFeatureIds(page);

    await page.evaluate(() => {
      for (let i = 0; i < 5; i++) {
        document.dispatchEvent(
          new WheelEvent("wheel", {
            deltaY: 100,
            bubbles: true,
            cancelable: true,
          }),
        );
      }
    });
    await expect(page.locator(`#${ids[1]}`)).toBeInViewport({ ratio: 0.6 });
    await expect(page.locator(`#${ids[2]}`)).not.toBeInViewport({ ratio: 0.6 });

    await page.waitForTimeout(200);
    await page.evaluate(() => {
      document.dispatchEvent(
        new WheelEvent("wheel", {
          deltaY: 100,
          ctrlKey: true,
          bubbles: true,
        }),
      );
      document.dispatchEvent(
        new WheelEvent("wheel", { deltaX: 100, deltaY: 0, bubbles: true }),
      );
    });
    await expect(page.locator(`#${ids[1]}`)).toBeInViewport({ ratio: 0.6 });
    await expect(page.locator(`#${ids[2]}`)).not.toBeInViewport({ ratio: 0.6 });

    await page.evaluate(() => {
      document.dispatchEvent(
        new WheelEvent("wheel", { deltaY: 100, bubbles: true }),
      );
    });
    await expect(page.locator(`#${ids[2]}`)).toBeInViewport({ ratio: 0.6 });
  });

  test("scrolls overflowing slides before navigating to the next one", async ({ page, jellyfinServer }) => {
    await reachRewind(page, jellyfinServer);
    await advanceToFeature(page, "feature-5");
    const slide = page.locator("#feature-5");

    // Slides are laid out to fit the viewport, so force an overflow to exercise
    // the fallback for content that still doesn't fit (e.g. very long names).
    await slide.evaluate((element) => {
      const filler = document.createElement("div");
      filler.style.height = "150vh";
      element.appendChild(filler);
    });

    const metrics = await slide.evaluate((element) => ({
      scrollHeight: element.scrollHeight,
      clientHeight: element.clientHeight,
    }));
    expect(metrics.scrollHeight).toBeGreaterThan(metrics.clientHeight);

    await page.mouse.move(180, 400);
    await page.mouse.wheel(0, 120);
    await expect.poll(() => slide.evaluate((element) => element.scrollTop))
      .toBeGreaterThan(0);
    await expect(slide).toBeInViewport({ ratio: 0.6 });

    await slide.evaluate((element) => {
      element.scrollTop = element.scrollHeight;
    });
    await page.waitForTimeout(150);
    await page.mouse.wheel(0, 120);
    await expect(page.locator("#feature-6")).toBeInViewport({ ratio: 0.6 });
  });
});

type SwipeOptions = {
  durationMs?: number;
  touchCount?: number;
  targetSelector?: string;
};

async function swipe(
  page: Page,
  fromY: number,
  toY: number,
  { durationMs = 0, touchCount = 1, targetSelector }: SwipeOptions = {},
) {
  await page.evaluate(
    async (
      { fromY, toY, durationMs, touchCount, targetSelector },
    ) => {
      const target = targetSelector
        ? document.querySelector(targetSelector)
        : document.body;
      if (!target) throw new Error(`Swipe target not found: ${targetSelector}`);
      const makeTouch = (identifier: number, clientY: number) =>
        new Touch({ identifier, target, clientX: 100, clientY });
      const startTouches = Array.from(
        { length: touchCount },
        (_, index) => makeTouch(index + 1, fromY + index * 20),
      );
      target.dispatchEvent(
        new TouchEvent("touchstart", {
          touches: startTouches,
          changedTouches: startTouches,
          bubbles: true,
          cancelable: true,
        }),
      );
      const moveTouch = makeTouch(1, (fromY + toY) / 2);
      target.dispatchEvent(
        new TouchEvent("touchmove", {
          touches: touchCount === 1 ? [moveTouch] : startTouches,
          changedTouches: [moveTouch],
          bubbles: true,
          cancelable: true,
        }),
      );
      if (durationMs > 0) {
        await new Promise((resolve) => setTimeout(resolve, durationMs));
      }
      const endTouch = makeTouch(1, toY);
      target.dispatchEvent(
        new TouchEvent("touchend", {
          touches: [],
          changedTouches: [endTouch],
          bubbles: true,
          cancelable: true,
        }),
      );
    },
    { fromY, toY, durationMs, touchCount, targetSelector },
  );
}
