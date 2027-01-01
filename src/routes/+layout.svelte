<script lang="ts">
  import { page } from "$app/state";
  import {
    isAccuracyDisclaimerOpen,
    playbackReportingInspectionResult,
    year,
  } from "$lib/globals";
  import Modal from "$lib/components/Modal.svelte";
  import PageTransition from "$lib/components/PageTransition.svelte";
  import FlowSidebar from "$lib/components/FlowSidebar.svelte";
  import { PlaybackReportingIssueAction } from "$lib/types";
  import { checkPlaybackReportingSetup } from "$lib/utility/jellyfin-helper";
  import "./global.css";
  import "./global.scss";
  import { onMount } from "svelte";
  import jellyfin from "$lib/jellyfin";
  import { browser } from "$app/environment";
  import { ensureRewindReportLoaded } from "$lib/utility/reportStorage";

  if (browser) {
    ensureRewindReportLoaded();
  }

  let checkingPlaybackReporting = $state(false);
  let playbackReportingCheckDone = $state(false);

  const isAdmin = $derived(!!jellyfin.user?.isAdmin);
  const playbackReportingIssue = $derived(
    $playbackReportingInspectionResult?.issue,
  );
  const playbackReportingMessage = $derived.by(() => {
    const result = $playbackReportingInspectionResult;
    if (result?.issue === undefined) {
      return checkingPlaybackReporting || !playbackReportingCheckDone
        ? "Checking Playback Reporting..."
        : "Playback Reporting could not be checked.";
    }
    switch (result.issue) {
      case PlaybackReportingIssueAction.INSTALL_PLUGIN:
        return "The Playback Reporting plugin isn't installed yet. Install it in Jellyfin for more detailed stats.";
      case PlaybackReportingIssueAction.ENABLE_PLUGIN:
        return "The Playback Reporting plugin is installed but disabled. Enable it to improve your stats.";
      case PlaybackReportingIssueAction.RESTART_SERVER:
        return "Restart Jellyfin to finish activating the Playback Reporting plugin.";
      case PlaybackReportingIssueAction.UPDATE_PLUGIN:
        return "The Playback Reporting plugin is outdated. Update it to improve your stats.";
      case PlaybackReportingIssueAction.RETENTION_SHORT:
        return `Playback Reporting only keeps ${
          result.setup?.settings?.retentionInterval ?? 3
        } months of history. Change the retention to at least 2 years.`;
      case PlaybackReportingIssueAction.USER_IGNORED:
        return "Your account is ignored by Playback Reporting. Remove it from the ignored users in the settings.";
      case PlaybackReportingIssueAction.CONFIGURED_CORRECTLY:
        return "Playback Reporting is installed and configured correctly, so your report can use detailed playback data.";
      default:
        return "Playback Reporting could not be checked.";
    }
  });
  const showPluginsPageCta = $derived(
    playbackReportingIssue === PlaybackReportingIssueAction.INSTALL_PLUGIN ||
      playbackReportingIssue === PlaybackReportingIssueAction.ENABLE_PLUGIN ||
      playbackReportingIssue === PlaybackReportingIssueAction.RESTART_SERVER ||
      playbackReportingIssue === PlaybackReportingIssueAction.UPDATE_PLUGIN,
  );
  const showSettingsCta = $derived(
    playbackReportingIssue === PlaybackReportingIssueAction.RETENTION_SHORT ||
      playbackReportingIssue === PlaybackReportingIssueAction.USER_IGNORED,
  );

  $effect(() => {
    if (
      !$isAccuracyDisclaimerOpen ||
      !isAdmin ||
      playbackReportingIssue !== undefined ||
      checkingPlaybackReporting ||
      playbackReportingCheckDone
    ) {
      return;
    }
    checkingPlaybackReporting = true;
    checkPlaybackReportingSetup()
      .then((result) => {
        playbackReportingInspectionResult.set(result);
      })
      .catch((err) => {
        console.error(`Failed to check Playback Reporting setup:`, err);
      })
      .finally(() => {
        checkingPlaybackReporting = false;
        playbackReportingCheckDone = true;
      });
  });

  onMount(() => {
    // init auth session
    jellyfin.load();
  });
</script>

<svelte:head>
  <title>Jellyfin Rewind {year}</title>
  <meta property="og:site_name" content="Jellyfin Rewind" />
  <meta
    property="og:title"
    content="Jellyfin Rewind - Review Your Music of {year}"
  />
  <meta property="og:type" content="website" />
  <meta property="og:url" content="https://jellyfin-rewind.chaphasilor.xyz/" />
  <meta
    property="og:image"
    content="https://jellyfin-rewind.chaphasilor.xyz/media/banner-dark.png"
  />
  <meta
    property="og:description"
    content="Review Your Music of {year}. A 'Spotify Wrapped'-like app made for people who use Jellyfin for listening to music!"
  />
  <meta property="og:locale" content="en_US" />
  <!-- umami -->
  <script
    async
    src="https://eu.umami.is/script.js"
    data-website-id="015a50c3-f758-43b0-bc96-a974d8395346"
  ></script>
</svelte:head>

<div class="max-w-2xl mx-auto">
  <FlowSidebar />
  <main class:noScrollBar={page.url.pathname == "/rewind"}>
    <PageTransition path={page.url.href}>
      <slot />
    </PageTransition>
  </main>
  <!-- TODO this can't be opened from other features -->
  <Modal wide bind:open={$isAccuracyDisclaimerOpen}>
    <div
      class="z-20 mx-auto flex max-w-3xl flex-col gap-4 text-left text-sm leading-6 text-gray-300 sm:gap-5 sm:text-base sm:leading-7"
    >
      <p>
        Jellyfin doesn't save any information about played tracks other than the
        number of times they were played. This means that things like the total
        playtime are only an approximation. It also means that it is <span
          class="font-semibold text-gray-100"
        >
          not possible to limit the data to {year} without plugins!
        </span>
      </p>
      <p>
        However, if you have the <span class="font-semibold text-gray-100">
          "Playback Reporting"
        </span>
        plugin installed,
        <span class="font-semibold text-gray-100">
          significantly more information can be collected
        </span>, such as the date and durations of each playback. This results
        in better stats, although it isn't perfect either. Playback reporting
        depends on client apps properly reporting the current playback state to
        Jellyfin, which can be hit or miss. Also, offline playback isn't
        considered at all, unless you use Finamp and imported your offline plays
        in the previous steps.
      </p>
      {#if isAdmin}
        <div
          class="flex flex-col items-start gap-3 rounded-xl border border-[#00A4DC]/25 bg-[#00A4DC]/10 p-3 text-gray-100 sm:p-4"
        >
          <p class="text-balance">{playbackReportingMessage}</p>
          {#if showPluginsPageCta || showSettingsCta}
            <div class="flex flex-wrap items-center gap-2">
              {#if showPluginsPageCta}
                <a
                  class="rounded-xl bg-[#00A4DC] px-4 py-2 font-semibold text-white transition hover:bg-[#0085B2]"
                  href={`${jellyfin.baseurl}/web/index.html#/dashboard/plugins/5c53438191a343cb907a35aa02eb9d2c?name=Playback%20Reporting`}
                  target="_blank"
                >
                  Open Plugins Page!
                </a>
              {/if}
              {#if showSettingsCta}
                <a
                  class="rounded-xl bg-[#00A4DC] px-4 py-2 font-semibold text-white transition hover:bg-[#0085B2]"
                  href={`${jellyfin.baseurl}/web/index.html#/configurationpage?name=playback_report_settings`}
                  target="_blank"
                >
                  Open Settings
                </a>
              {/if}
            </div>
          {/if}
        </div>
      {:else}
        <p
          class="rounded-xl border border-amber-400/25 bg-amber-400/10 p-3 font-medium text-balance text-amber-100 sm:p-4"
        >
          Playback Reporting needs an administrator account to install or
          configure. Log in with an admin account to improve your stats.
        </p>
      {/if}

      <p>
        For more information about the Playback Reporting plugin, you can visit
        <a
          class="font-medium text-sky-400 underline-offset-2 hover:text-sky-300 hover:underline"
          href="https://jellyfin.org/docs/general/server/plugins/#playback-reporting"
          target="_blank"
        >
          the Jellyfin documentation
        </a>.
      </p>
      <div class="flex flex-col gap-3">
        <p>
          So, please treat all of this information with a grain of salt. Where
          possible, the most reliable data source is picked automatically, but
          any information that needs to be interpolated will have a negative
          influence on the quality of these stats.
        </p>
        <p>
          One of the best ways to get a reliable baseline to compare against is
          to import last year's Rewind Report, if you still have that. Because
          of this, please <span class="font-semibold text-gray-100">
            make sure to download a copy of your Rewind data at the end and
            store it until next year!
          </span>
        </p>
      </div>
      <button
        class="mx-auto mt-1 rounded-xl bg-[#00A4DC] px-5 py-2.5 font-semibold text-white transition hover:bg-[#0085B2] active:bg-[#0085B2]"
        onclick={() => ($isAccuracyDisclaimerOpen = false)}
      >
        Understood, close!
      </button>
    </div>
  </Modal>
</div>
