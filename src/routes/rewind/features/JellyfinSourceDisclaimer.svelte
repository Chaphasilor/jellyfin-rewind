<script lang="ts">
  import { year } from "$lib/globals";
  import { onMount } from "svelte";
  import type { FeatureProps } from "$lib/types";
  import JellyfinRewindLogo from "$lib/components/JellyfinRewindLogo.svelte";
  import jellyfin from "$lib/jellyfin";
  import { goto } from "$app/navigation";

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
  <div class="mt-[clamp(0.25rem,3dvh,1.5rem)] w-full flex flex-col items-center">
    <div class="w-[clamp(110px,24dvh,200px)] [&_header]:m-0 [&_img]:w-full">
      <JellyfinRewindLogo />
    </div>
  </div>

  <div
    class="slide-scroll flex flex-col gap-2 text-[clamp(0.8rem,2dvh,1.05rem)] font-medium leading-snug text-gray-400 mt-[clamp(0.4rem,3dvh,1rem)] w-full mx-auto text-balance text-center"
  >
    <p>
      The data in your Jellyfin Rewind Report is sourced from Jellyfin directly,
      because Jellyfin Rewind couldn't access the Playback Reporting plugin, or
      it hasn't been installed for most of the year.
    </p>
    <p>
      This means that the data displayed in this report <b
        class="font-bold text-orange-400!"
      >may not be as accurate or comprehensive as it could be</b>. Jellyfin
      doesn't remember <i>when</i> you played something, only when you <i
      >last</i> played it. That means it's not possible to properly limit
      playback data to just {year}.
    </p>
    <p>
      For next year, you should definitely install the Playback Reporting plugin
      for Jellyfin, and set its data retention duration to at least 2 years, or
      to forever.<br />
      If the plugin wasn't set up correctly yet, you should've seen a prompt
      during login already :)
    </p>
  </div>
  {#if !jellyfin.user?.isAdmin}
    <button
      class="px-3 py-1.5 rounded-lg text-sm border-[#00A4DC] border-2 hover:bg-[#0085B2] active:bg-[#0085B2] font-medium text-gray-200 mt-auto flex flex-row gap-4 items-center mx-auto hover:text-white touch-manipulation"
      on:click|stopPropagation={() => goto("/adminLogin")}
    >
      <span>Log in as admin</span>
    </button>
  {/if}
  <!-- svelte-ignore event_directive_deprecated -->
  <button
    class="px-6 py-2.5 rounded-2xl text-[clamp(1.05rem,3.2dvh,1.4rem)] bg-[#00A4DC] hover:bg-[#0085B2] active:bg-[#0085B2] text-white font-semibold {jellyfin
      .user?.isAdmin
      ? 'mt-auto'
      : 'mt-2'} flex flex-row gap-4 items-center mx-auto touch-manipulation"
    on:click|stopPropagation={() => onNextFeature()}
  >
    Understood, continue!
  </button>
</div>
