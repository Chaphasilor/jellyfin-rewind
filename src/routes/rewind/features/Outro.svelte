<script lang="ts">
  import type { FeatureProps } from "$lib/types";
  import { rewindReport, year } from "$lib/globals";
  import { onMount } from "svelte";
  import { goto } from "$app/navigation";
  import { reset } from "$lib/jellyfin/queries/local/processing/functions";
  import JellyfinRewindLogo from "$lib/components/JellyfinRewindLogo.svelte";
  import Modal from "$lib/components/Modal.svelte";
  import jellyfin from "$lib/jellyfin";
  import DownloadIcon from "$lib/components/icons/DownloadIcon.svelte";
  import {
    isRewindReportDownloaded,
    setRewindReportDownloaded,
  } from "$lib/utility/reportStorage";

  const { informationSource, rankingMetric, extraFeatures }: FeatureProps =
    $props();

  let rewindReportDownloaded = $state(isRewindReportDownloaded());

  function download() {
    const filename = `jellyfin-rewind-report-${$rewindReport.jellyfinRewindReport.year}_for-${
      $rewindReport?.jellyfinRewindReport.user?.name ??
      jellyfin.user?.name ??
      ``
    }_${new Date().toISOString().slice(0, 10)}.json`;
    const data = new Blob([JSON.stringify($rewindReport)], {
      type: "application/json",
    });

    const link = document.createElement("a");
    link.download = filename;
    link.href = window.URL.createObjectURL(data);
    link.dataset.downloadurl = [
      "application/json",
      link.download,
      link.href,
    ].join(":");
    const evt = new MouseEvent("click", {
      view: window,
      bubbles: true,
      cancelable: true,
    });

    link.dispatchEvent(evt);
    link.remove();

    rewindReportDownloaded = true;
    setRewindReportDownloaded(true);
  }
  function close(logout: boolean = false) {
    if (logout) {
      jellyfin.terminateSession();
    }
    reset().then(() => {
      goto("/welcome");
    });
  }

  export function onEnter() {}
  export function onExit() {}

  let closeModalOpen = $state(false);

  onMount(() => {});
</script>

<div class="slide">
  <h2 class="slide-title font-semibold text-gray-100">That was</h2>

  <div class="mt-[clamp(0.25rem,2dvh,1rem)] w-full flex flex-col items-center">
    <JellyfinRewindLogo
      class="[--logo-margin:0] [--logo-max-width:clamp(110px,24dvh,200px)]"
    />
  </div>
  <h2 class="text-3xl font-medium">
    <b>{year}</b>
  </h2>

  <div
    class="slide-copy flex flex-col gap-1 font-medium text-gray-400 mt-[clamp(0.4rem,3dvh,2rem)] w-5/6 mx-auto"
  >
    <p class="">
      Thank you so much for checking it out, I hope you had fun and saw some
      interesting stats!
    </p>
    <p class="">Please make sure to</p>
  </div>
  <!-- svelte-ignore event_directive_deprecated -->
  <button
    class="px-6 py-2.5 rounded-2xl text-[clamp(1.05rem,3.2dvh,1.4rem)] bg-[#00A4DC] hover:bg-[#0085B2] active:bg-[#0085B2] text-white font-semibold mt-[clamp(0.3rem,1.5dvh,0.75rem)] flex flex-row gap-4 items-center mx-auto touch-manipulation"
    on:click|stopPropagation={() => {
      download();
    }}
  >
    <span class="leading-7">Download Your<br />Rewind Report</span>
    <DownloadIcon />
  </button>

  <div
    class="slide-scroll flex flex-col gap-2 text-[clamp(0.8rem,2dvh,1.1rem)] font-medium leading-snug text-gray-400 mt-[clamp(0.3rem,1.5dvh,0.75rem)] w-5/6 mx-auto text-center"
  >
    <p class="">
      and <span class="font-bold text-orange-600">
        store it until next year
      </span> because it might help to show you even more insights next time around!
    </p>
    <p class="">
      We'd love to hear your feedback on <a
        class="text-[#00A4DC] hover:text-[#0085B2]"
        href="https://github.com/Chaphasilor/jellyfin-rewind/issues"
        target="_blank"
        on:click|stopPropagation={() => {}}
      >
        GitHub
      </a>!<br />Feel free to leave suggestions or report bugs :)
    </p>
    <p>
      See you next year!<br />
      <span class="italic right-0 bottom-0">
        - Chaphasilor & all contributors
      </span>
    </p>
  </div>
</div>

<Modal bind:open={closeModalOpen}>
  <h1>Thanks for checking out the {year} rewind!</h1>
  {#if !rewindReportDownloaded}
    <p>
      You havent yet downloaded the rewind, so you can compare {year} to {year +
        1}
    </p>
    <p>Do you want to close the rewind without saving?</p>
    <button
      class="px-3 py-2 rounded-lg bg-white/10 active:bg-white/20 touch-manipulation"
      on:click|stopPropagation={() => download()}
    >
      Stop! I want to the Download Report!
    </button>
  {:else}
    <p>Make sure you have placed the rewind json in the right place.</p>
    <p>If you want you can also download it again</p>
    <button
      class="px-3 py-2 rounded-lg bg-white/10 active:bg-white/20 touch-manipulation"
      on:click|stopPropagation={() => download()}
    >
      I want to be sure!
    </button>
  {/if}
  <br />
  <br />
  <br />
  <button
    class="px-3 py-2 rounded-lg bg-white/10 active:bg-white/20 touch-manipulation"
    on:click={() => (closeModalOpen = false)}
  >
    Dont Close
  </button>
  <br />
  <br />
  <button
    class="px-3 py-2 rounded-lg bg-white/10 active:bg-white/20 touch-manipulation"
    on:click={() => close()}
  >
    Close
  </button>
  <button
    class="px-3 py-2 rounded-lg bg-white/10 active:bg-white/20 touch-manipulation"
    on:click={() => close(true)}
  >
    Close & Logout
  </button>
</Modal>
