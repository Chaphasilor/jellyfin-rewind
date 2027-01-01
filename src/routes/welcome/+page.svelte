<script>
  import { goto } from "$app/navigation";
  import LogoutIcon from "$lib/components/icons/LogoutIcon.svelte";
  import RocketIcon from "$lib/components/icons/RocketIcon.svelte";
  import JellyfinRewindLogo from "$lib/components/JellyfinRewindLogo.svelte";
  import ServerInfo from "$lib/components/ServerInfo.svelte";
  import UserAvatar from "$lib/components/UserAvatar.svelte";
  import {
    playbackReportingInspectionResult,
    rewindReport,
    year,
  } from "$lib/globals";
  import jellyfin from "$lib/jellyfin";
  import { PlaybackReportingIssueAction } from "$lib/types";
  import { checkPlaybackReportingSetup } from "$lib/utility/jellyfin-helper";
  import { deleteRewindReport } from "$lib/utility/reportStorage";
  import { onMount } from "svelte";

  let loggedIn = $state(false);

  const savedReport = $derived($rewindReport?.jellyfinRewindReport);

  const mainUser = $derived(jellyfin.targetUser ?? jellyfin.user);
  const secondaryUser = $derived(
    jellyfin.targetUser &&
      jellyfin.user &&
      jellyfin.targetUser.id !== jellyfin.user.id
      ? jellyfin.user
      : undefined,
  );
  const serverName = $derived(jellyfin.serverInfo?.ServerName || "your server");
  const accounts = $derived.by(() => {
    if (!mainUser) return [];
    const mainAccount = {
      user: mainUser,
      token: jellyfin.targetUser
        ? (jellyfin.targetUserToken ?? jellyfin.token)
        : jellyfin.token,
      role: "main account, source for stats",
    };
    if (!secondaryUser) return [mainAccount];
    return [
      mainAccount,
      {
        user: secondaryUser,
        token: jellyfin.token,
        role: "admin account",
      },
    ];
  });

  async function continueWithAccount() {
    if (!jellyfin.user?.isAdmin) {
      goto("/adminLogin");
      return;
    }

    playbackReportingInspectionResult.set(await checkPlaybackReportingSetup());
    if (
      $playbackReportingInspectionResult.issue !==
      PlaybackReportingIssueAction.CONFIGURED_CORRECTLY
    ) {
      goto("/playbackReportingIssues");
    } else if ($playbackReportingInspectionResult.offlineImportAvailable) {
      goto("/importOfflinePlayback");
    } else {
      goto("/importLastYearsReport");
    }
  }

  async function startOver() {
    deleteRewindReport();
    if (loggedIn) {
      await continueWithAccount();
    } else {
      goto("/login");
    }
  }

  onMount(async () => {
    await jellyfin.load();
    loggedIn = !!jellyfin.baseurl && !!jellyfin.user && !!jellyfin.userId;
  });
</script>

<div
  class="max-w-xl mx-auto p-6 text-balance text-center flex flex-col items-center gap-6"
>
  <div class="flex flex-col items-center gap-2">
    <h1 class="text-xl font-semibold">
      {savedReport ? "Welcome back" : "Welcome to"}
    </h1>
    <JellyfinRewindLogo />
    <h2 class="text-3xl font-medium">
      <b>{year}</b>
    </h2>
  </div>
  {#if savedReport}
    <p>
      Your {year} Rewind Report is still saved on this device and ready to view
      again.
    </p>
  {:else}
    <p>
      This is your look back at the music you listened to this year in Jellyfin.
    </p>
    <p class="mb-4">
      To get started, log in to your server using the button below.<br />
      <b>All communication stays between this device and your server </b>.
    </p>
  {/if}

  {#if loggedIn}
    <div class="flex flex-col items-center gap-3">
      <p>You are currently logged into</p>
      {#if jellyfin.serverInfo}
        <ServerInfo serverInfo={jellyfin.serverInfo} inline />
      {:else}
        <strong>{serverName}</strong>
      {/if}
      <div class="flex flex-col items-center gap-2">
        {#each accounts as account, index (account.user.id + account.role)}
          <div
            class="flex flex-wrap items-center justify-center gap-x-2 gap-y-1"
          >
            <span>{index === 0 ? "as" : "and"}</span>
            <UserAvatar user={account.user} token={account.token} />
            <strong>{account.user.name}</strong>
            {#if accounts.length > 1}
              <span class="text-sm text-gray-400">
                ({account.role}){#if index === accounts.length - 1}.{/if}
              </span>
            {/if}
          </div>
        {/each}
      </div>
    </div>
    {#if savedReport}
      <!-- svelte-ignore event_directive_deprecated -->
      <button
        class="px-7 py-3 rounded-2xl text-[1.4rem] bg-[#00A4DC] hover:bg-[#0085B2] text-white font-semibold flex flex-row gap-4 items-center mx-auto"
        on:click={() => goto("/launch")}
      >
        <span>View your Rewind</span>
        <RocketIcon />
      </button>
      <!-- svelte-ignore event_directive_deprecated -->
      <button
        class="px-2 py-1 rounded-lg text-sm border-2 font-medium border-red-400 hover:bg-red-500 dark:border-red-600 dark:hover:bg-red-700 text-red-500 hover:text-white flex flex-row gap-4 items-center mx-auto"
        on:click={startOver}
      >
        Delete saved report and start over
      </button>
    {:else}
      <!-- svelte-ignore event_directive_deprecated -->
      <button
        class="px-7 py-3 rounded-2xl text-[1.4rem] bg-[#00A4DC] hover:bg-[#0085B2] text-white font-semibold flex flex-row gap-4 items-center mx-auto"
        on:click={continueWithAccount}
      >
        Continue as {mainUser?.name}
      </button>
    {/if}

    <!-- svelte-ignore event_directive_deprecated -->
    <button
      class="px-4 py-2 rounded-xl border-2 border-red-400 hover:bg-red-500 dark:border-red-600 dark:hover:bg-red-700 font-medium mt-12 flex flex-row gap-3 items-center mx-auto text-red-500 hover:text-white"
      on:click={async () => {
        await jellyfin.terminateSession();
        loggedIn = false;
      }}
    >
      <span>Log out</span>
      <LogoutIcon />
    </button>
  {:else if savedReport}
    <div class="flex flex-col items-center gap-2">
      <p>Saved for</p>
      <strong>{savedReport.user.name}</strong>
      <ServerInfo serverInfo={savedReport.server} inline />
    </div>
    <!-- svelte-ignore event_directive_deprecated -->
    <button
      class="px-7 py-3 rounded-2xl text-[1.4rem] bg-[#00A4DC] hover:bg-[#0085B2] text-white font-semibold flex flex-row gap-4 items-center mx-auto"
      on:click={() => goto("/launch")}
    >
      <span>View your Rewind</span>
      <RocketIcon />
    </button>
    <!-- svelte-ignore event_directive_deprecated -->
    <button
      class="px-2 py-1 rounded-lg text-sm border-2 font-medium border-red-400 hover:bg-red-500 dark:border-red-600 dark:hover:bg-red-700 text-red-500 hover:text-white flex flex-row gap-4 items-center mx-auto"
      on:click={startOver}
    >
      Delete saved report and start over
    </button>
    <!-- svelte-ignore event_directive_deprecated -->
    <button
      class="px-4 py-2 rounded-xl border-2 border-[#00A4DC] hover:bg-[#0085B2] font-medium flex flex-row gap-3 items-center mx-auto text-[#00A4DC] hover:text-white"
      on:click={() => goto("/login")}
    >
      <span>Log in</span>
    </button>
  {:else}
    <button
      class="px-7 py-3 rounded-2xl text-[1.4rem] bg-[#00A4DC] hover:bg-[#0085B2] text-white font-semibold flex flex-row gap-4 items-center mx-auto"
      on:click={() => goto("/login")}
    >
      Proceed to Login
    </button>
  {/if}
</div>
