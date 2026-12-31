<script lang="ts">
  import { page } from "$app/state";
  import {
    isAccuracyDisclaimerOpen,
    playbackReportingInspectionResult,
    year,
  } from "$lib/globals";
  import Modal from "$lib/components/Modal.svelte";
  import PageTransition from "$lib/components/PageTransition.svelte";
  import { PlaybackReportingIssueAction } from "$lib/types";
  import { checkPlaybackReportingSetup } from "$lib/utility/jellyfin-helper";
  import "./global.css";
  import "./global.scss";
  import { onMount } from "svelte";
  import jellyfin from "$lib/jellyfin";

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
</svelte:head>

<div class="max-w-2xl mx-auto">
  <main class:noScrollBar={page.url.pathname == "/rewind"}>
    <PageTransition path={page.url.href}>
      <slot />
    </PageTransition>
  </main>
  <!-- TODO this can't be opened from other features -->
  <Modal open={$isAccuracyDisclaimerOpen}>
    <div class="flex flex-col items-center gap-2 z-20">
      <p>
        Jellyfin doesn't save any information about played tracks other than the
        number of times they were played. This means that things like the total
        playtime are only an approximation. It also means that it is <span
          class="font-semibold"
        >
          not possible to limit the data to {year} without plugins!<span></span>
        </span>
      </p>
      <p>
        However, if you have the <span class="font-semibold">
          "Playback Reporting"
        </span>
        plugin installed,
        <span class="font-semibold">
          significantly more information can be collected
        </span>, such as the date and durations of each playback. This results
        in better stats, although it isn't perfect either. Playback reporting
        depends on client apps properly reporting the current playback state to
        Jellyfin, which can be hit or miss. Also, offline playback isn't
        considered at all, unless you use Finamp and imported your offline plays
        in the previous steps.
      </p>
      {#if isAdmin}
        <p class="text-balance">{playbackReportingMessage}</p>
        {#if showPluginsPageCta}
          <a
            class="px-3 py-2 my-1 mx-auto rounded-md text-white font-semibold bg-[#00A4DC]"
            href={`${jellyfin.baseurl}/web/index.html#/dashboard/plugins/5c53438191a343cb907a35aa02eb9d2c?name=Playback%20Reporting`}
            target="_blank"
          >
            Open Plugins Page!
          </a>
        {/if}
        {#if showSettingsCta}
          <a
            class="px-3 py-2 my-1 mx-auto rounded-md text-white font-semibold bg-[#00A4DC]"
            href={`${jellyfin.baseurl}/web/index.html#/configurationpage?name=playback_report_settings`}
            target="_blank"
          >
            Open Settings
          </a>
        {/if}
      {:else}
        <p class="font-medium mb-6 text-balance">
          Playback Reporting needs an administrator account to install or
          configure. Log in with an admin account to improve your stats.
        </p>
      {/if}

      <p>
        For more information about the Playback Reporting plugin, you can visit
        <a
          class="text-[#00A4DC]"
          href="https://jellyfin.org/docs/general/server/plugins/#playback-reporting"
          target="_blank"
        >
          the Jellyfin documentation
        </a>.
      </p>
      <p>
        So, please treat all of this information with a grain of salt. You can
        take a look at the Jellyfin Rewind settings in order to choose which
        data will be used, but any information that needs to be interpolated
        will have a negative influence on the quality of these stats.
      </p>
      <p>
        One of the best ways to get a reliable baseline to compare against is to
        import last year's Rewind Report, if you still have that. Because of
        this, please <span class="font-semibold">
          make sure to download a copy of your Rewind data at the end and store
          it until next year!
        </span>
      </p>
      <button
        class="px-3 py-2 my-1 mt-8 mb-20 mx-auto rounded-md text-white font-semibold bg-[#00A4DC]"
        on:click={() => ($isAccuracyDisclaimerOpen = false)}
      >
        Understood, close!
      </button>
    </div>
  </Modal>
</div>
