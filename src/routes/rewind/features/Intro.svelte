<script lang="ts">
  import type { FeatureProps } from "$lib/types";
  import { isAccuracyDisclaimerOpen, rewindReport } from "$lib/globals";
  import { onMount } from "svelte";
  import JellyfinRewindLogo from "$lib/components/JellyfinRewindLogo.svelte";
  import ForwardsArrowIcon from "$lib/components/icons/ForwardsArrowIcon.svelte";

  const {
    informationSource,
    rankingMetric,
    extraFeatures,
    onNextFeature,
  }: FeatureProps = $props();

  export function onEnter() {}
  export function onExit() {}

  onMount(() => {});
</script>

<div class="slide">
  <div class="mt-[clamp(0.25rem,3dvh,2rem)] w-full flex flex-col items-center">
    <div class="w-[clamp(110px,24dvh,200px)] [&_header]:m-0 [&_img]:w-full">
      <JellyfinRewindLogo />
    </div>
  </div>

  <h2
    class="slide-title-large !mt-[clamp(0.5rem,4dvh,3rem)] font-semibold text-gray-200"
  >
    Welcome to<br />Jellyfin Rewind {$rewindReport?.jellyfinRewindReport?.year}!
  </h2>

  <div
    class="slide-scroll flex flex-col gap-2 text-[clamp(0.85rem,2.1dvh,1.15rem)] font-medium leading-snug text-gray-400 mt-[clamp(0.5rem,3dvh,2.5rem)] w-full mx-auto text-balance text-center"
  >
    <p class="">
      This is your personal overview over your listening habits of the past
      year. See your most-listened tracks, artists and albums, as well as other
      awesome stats!
    </p>

    <p class="">
      <!-- svelte-ignore event_directive_deprecated -->
      If you have any questions or feedback, please reach out to me on
      <a
        class="text-[#00A4DC] hover:text-[#0085B2]"
        href="https://github.com/Chaphasilor/jellyfin-rewind/issues"
        target="_blank"
        on:click|stopPropagation={() => {}}
      >
        GitHub
      </a>.
    </p>
  </div>

  <div class="mt-auto flex-none">
    <!-- svelte-ignore event_directive_deprecated -->
    <button
      class="px-3 py-1.5 rounded-lg text-sm border-[#00A4DC] border-2 hover:bg-[#0085B2] active:bg-[#0085B2] font-medium text-gray-300 flex flex-row gap-4 items-center mx-auto touch-manipulation"
      on:click|stopPropagation={() => isAccuracyDisclaimerOpen.set(true)}
    >
      Accuracy Disclaimer
    </button>

    <!-- svelte-ignore event_directive_deprecated -->
    <button
      class="px-6 py-2.5 rounded-2xl text-[clamp(1.05rem,3.2dvh,1.4rem)] bg-[#00A4DC] hover:bg-[#0085B2] active:bg-[#0085B2] text-white font-semibold mt-[clamp(0.4rem,2dvh,2rem)] flex flex-row gap-4 items-center mx-auto touch-manipulation"
      on:click|stopPropagation={() => {
        console.info("button");
        onNextFeature();
      }}
    >
      <span>Let's Go!</span>
      <ForwardsArrowIcon />
    </button>
  </div>
</div>
