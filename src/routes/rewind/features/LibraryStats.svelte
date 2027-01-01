<script lang="ts">
  import type { FeatureProps } from "$lib/types";
  import { rewindReport } from "$lib/globals";
  import { onMount } from "svelte";
  import { showAsNumber } from "$lib/utility/format";

  const { informationSource, rankingMetric, extraFeatures }: FeatureProps =
    $props();

  export function onEnter() {
  }
  export function onExit() {
  }

  onMount(() => {});
</script>

<div class="slide">
  <h2 class="slide-title">Your Library & You</h2>

  <div class="mt-[clamp(0.75rem,4dvh,3rem)] w-full px-4 flex flex-col items-center gap-1 text-sm sm:text-base">
    <div class="font-semibold text-[clamp(0.9rem,2.4dvh,1.25rem)]">
      Listening to your entire library would take <span
        class="font-semibold text-sky-500 font-quicksand text-[clamp(1.2rem,4dvh,1.9rem)]"
      >{
        showAsNumber(
          (
            $rewindReport.jellyfinRewindReport?.libraryStats
              ?.totalRuntime /
            60.0 /
            60.0
          ).toFixed(0),
        )
      }</span> hours.
    </div>
    <div class="font-semibold text-[clamp(0.9rem,2.4dvh,1.25rem)]">
      That's <span class="font-semibold text-sky-500 font-quicksand text-[clamp(1.2rem,4dvh,1.9rem)]">{
        showAsNumber(
          (
            $rewindReport.jellyfinRewindReport?.libraryStats
              ?.totalRuntime /
            60.0 /
            60.0 /
            24.0
          ).toFixed(1),
        )
      }</span> days!
    </div>
  </div>

  <div class="slide-scroll mt-[clamp(0.75rem,4dvh,4rem)] w-full px-4 flex flex-col items-center gap-1">
    <div>
      <span class="font-semibold text-[clamp(0.9rem,2.4dvh,1.25rem)]"><span
          class="text-sky-500 font-quicksand text-[clamp(1.2rem,4dvh,1.9rem)]"
        >{
          showAsNumber(
            $rewindReport.jellyfinRewindReport?.libraryStats
              ?.tracks?.favorite,
          )
        }</span> favorite tracks.</span>
    </div>
    <div>
      <span class="font-semibold text-[clamp(0.9rem,2.4dvh,1.25rem)]"><span
          class="text-sky-500 font-quicksand text-[clamp(1.2rem,4dvh,1.9rem)]"
        >{
          showAsNumber(
            $rewindReport.jellyfinRewindReport?.libraryStats
              ?.tracks?.total,
          )
        }</span> unique tracks.</span>
    </div>
    <div>
      <span class="font-semibold text-[clamp(0.9rem,2.4dvh,1.25rem)]"><span
          class="text-sky-500 font-quicksand text-[clamp(1.2rem,4dvh,1.9rem)]"
        >{
          showAsNumber(
            $rewindReport.jellyfinRewindReport?.libraryStats
              ?.albums?.total,
          )
        }</span> albums.</span>
    </div>
    <div>
      <span class="font-semibold text-[clamp(0.9rem,2.4dvh,1.25rem)]"><span
          class="text-sky-500 font-quicksand text-[clamp(1.2rem,4dvh,1.9rem)]"
        >{
          showAsNumber(
            $rewindReport.jellyfinRewindReport?.libraryStats
              ?.artists?.total,
          )
        }</span> artists.</span>
    </div>
    <div>
      <span class="font-semibold text-[clamp(0.9rem,2.4dvh,1.25rem)] mt-2"
      >Impressive.</span>
    </div>
  </div>

  <div class="slide-scroll mt-auto mb-auto w-full px-4 flex flex-col items-center gap-0.5 text-sm sm:text-base">
    <div>
      <span class="font-semibold text-[clamp(0.9rem,2.4dvh,1.25rem)]"
      >Average track length: <span
          class="text-sky-500 font-quicksand text-[clamp(1rem,3.2dvh,1.5rem)]"
        >{
          showAsNumber(
            $rewindReport.jellyfinRewindReport?.libraryStats
              ?.trackLength?.mean
              .toFixed(0),
          )
        }</span> seconds.</span>
    </div>
    <div>
      <span class="font-semibold"
      >(Median: <span class="text-sky-500 font-quicksand">{
          showAsNumber(
            $rewindReport.jellyfinRewindReport?.libraryStats
              ?.trackLength?.median
              .toFixed(0),
          )
        }</span>)</span>
    </div>
    <div>
      <span class="font-semibold text-[clamp(0.9rem,2.4dvh,1.25rem)]"
      >Shortest: <span
          class="text-sky-500 font-quicksand text-[clamp(1rem,3.2dvh,1.5rem)]"
        >{
          showAsNumber(
            $rewindReport.jellyfinRewindReport?.libraryStats
              ?.trackLength?.min
              .toFixed(0),
          )
        }</span> seconds.</span>
    </div>
    <div>
      <span class="font-semibold text-[clamp(0.9rem,2.4dvh,1.25rem)]"
      >Longest: <span
          class="text-sky-500 font-quicksand text-[clamp(1rem,3.2dvh,1.5rem)]"
        >{
          showAsNumber(
            $rewindReport.jellyfinRewindReport?.libraryStats
              ?.trackLength?.max
              .toFixed(0),
          )
        }</span> seconds.</span>
    </div>
    <div>
      <span class="font-semibold text-[clamp(0.9rem,2.4dvh,1.25rem)] mt-2"
      >Surprised?</span>
    </div>
  </div>
</div>
