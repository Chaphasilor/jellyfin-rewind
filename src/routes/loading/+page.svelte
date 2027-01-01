<script lang="ts">
  import { onMount } from "svelte";
  import Loading from "$lib/components/Loading.svelte";
  import { goto } from "$app/navigation";
  import {
    downloadingProgress,
    generatingProgress,
    processingListensProgress,
    processingProgress,
    processingResult,
    rewindReport,
  } from "$lib/globals";
  import processing from "$lib/jellyfin/queries/local/processing";
  import { processingResultToRewindReport } from "$lib/utility/convert";
  import { saveRewindReport } from "$lib/utility/reportStorage";
  import JellyfinRewindLogo from "$lib/components/JellyfinRewindLogo.svelte";
  import jellyfin from "$lib/jellyfin";
  import type { JellyfinResponse_SystemInfoPublic } from "$lib/types";
  import { slide } from "svelte/transition";
  import { cubicOut } from "svelte/easing";

  let error: string | undefined = $state(undefined);

  let serverInfo: JellyfinResponse_SystemInfoPublic | null = $state(null);

  const { current: downloadingCurrent, max: downloadingMax } =
    downloadingProgress;

  function waitForMinimumDisplayTime(shownAt: number, minimumMs: number) {
    const remaining = minimumMs - (Date.now() - shownAt);
    return remaining > 0
      ? new Promise((resolve) => setTimeout(resolve, remaining))
      : Promise.resolve();
  }

  // matches the open transition of the steps in Loading.svelte
  const STEP_EXPAND_MS = 500;

  function nextPaint() {
    return new Promise((resolve) => {
      requestAnimationFrame(() => requestAnimationFrame(resolve));
    });
  }

  onMount(async () => {
    console.log(`loading jellyfin:`, jellyfin);
    await jellyfin.load();
    if (!jellyfin.baseurl || !jellyfin.user || !jellyfin.userId) {
      goto("/welcome");
      return;
    }

    console.log(`processing`);
    try {
      const result = await processing();
      if (!result.success) {
        console.error("Failed to process", result.reason);
        error = result.reason;
        return;
      }
      processingResult.set(result.data);

      // The last step starts as soon as the pipeline above finishes, so let the
      // browser paint it before the (blocking) report generation begins.
      // Otherwise it is already on the launch page before it could ever show up.
      // The step's expand animation runs on the main thread, so also wait for
      // it to finish; otherwise it freezes half-open and crops the spinner.
      const generatingShownAt = Date.now();
      await nextPaint();
      await new Promise((resolve) => setTimeout(resolve, STEP_EXPAND_MS));
      const conversionResult = await processingResultToRewindReport(result.data);
      if (!conversionResult.success) {
        console.error("Failed to convert", conversionResult.reason);
        error = conversionResult.reason;
        return;
      }
      rewindReport.set(conversionResult.data);
      saveRewindReport(conversionResult.data);

      // keep the spinner readable, then let the checkmark settle before leaving
      await waitForMinimumDisplayTime(generatingShownAt, 700);
      await generatingProgress.next();
      await new Promise((resolve) => setTimeout(resolve, 400));

      goto("/launch");
    } catch (err) {
      console.error("Failed to process", err);
      error = `${err}`;
    }

    // give the user some feedback after waiting for a bit
    setTimeout(() => {
      jellyfin.pingServer().then((info) => {
        if (info.success) {
          serverInfo = info.data;
          console.log(`serverInfo:`, serverInfo);
        }
      });
    }, 12 * 1000);
  });
</script>

<div
  class="p-6 text-center flex flex-col justify-center items-center w-full h-dvh gap-16"
>
  <JellyfinRewindLogo />

  <div>
    <Loading progress={downloadingProgress} />

    <Loading progress={processingProgress} />

    <Loading progress={processingListensProgress} />

    <Loading progress={generatingProgress} indeterminate />

    {#if $downloadingCurrent < $downloadingMax &&
        serverInfo?.Version?.includes?.("10.11.") &&
        Number(serverInfo?.Version?.split(".").at(-1)) < 6}
      <div
        class="info flex flex-col gap-2 text-sm text-balance"
        transition:slide={{ duration: 350, easing: cubicOut }}
      >
        <span>You're using Jellyfin {serverInfo.Version}</span>
        <span>Depending on your library size, loading the data may take several
          <b class="font-bold text-orange-500!">minutes</b>, due to degraded
          music library performance in this version.</span>
        <b class="font-bold text-orange-500! text-lg">Please be patient!</b>
        <span>As long as no error is shown, progress <b
            class="font-bold text-orange-500!"
          >is</b> being made.</span>
      </div>
    {/if}
  </div>

  {#if error}
    <div
      class="warning mb-4"
      transition:slide={{ duration: 300, easing: cubicOut }}
    >
      <div
        class="flex flex-col items-start gap-1 text-base font-medium leading-6 text-red-100 w-5/6 mx-auto"
      >
        <p class="">An error occurred!</p>
        <p class="font-mono mx-auto">{error.toString()}</p>
        <!-- svelte-ignore event_directive_deprecated -->
      </div>
    </div>
  {/if}
</div>
