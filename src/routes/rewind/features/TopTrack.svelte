<script lang="ts">
  import { rewindReport } from "$lib/globals";
  import { onMount } from "svelte";
  import type { FeatureProps } from "$lib/types";
  import { showAsNumber } from "$lib/utility/format";
  import { loadImage } from "$lib/utility/jellyfin-helper";

  const {
    informationSource,
    rankingMetric,
    extraFeatures,
    fadeToNextTrack,
    pausePlayback,
    resumePlayback,
  }: FeatureProps = $props();

  let topTrackPrimaryImage: HTMLImageElement;

  function playTopTrack() {
    const topTrackByDuration = $rewindReport.jellyfinRewindReport
      .tracks?.[rankingMetric][informationSource]?.[0];
    console.log(`topTrackByDuration:`, topTrackByDuration);
    fadeToNextTrack(topTrackByDuration);
  }

  export function onEnter() {
    playTopTrack();
  }
  export function onExit() {}

  onMount(() => {
    console.log(`img:`, topTrackPrimaryImage);
    const topTrackByDuration = $rewindReport.jellyfinRewindReport
      .tracks?.[rankingMetric][informationSource]?.[0];
    console.log(`topTrackByDuration:`, topTrackByDuration);
    loadImage([topTrackPrimaryImage], topTrackByDuration.image, `track`);
  });
</script>

<div class="slide">
  <h2 class="slide-title-large">
    Your Top Track<br />of {$rewindReport.jellyfinRewindReport?.year}:
  </h2>
  <img
    bind:this={topTrackPrimaryImage}
    id="top-track-image"
    class="top-item-art mx-auto rounded-md drop-shadow-[0_35px_35px_rgba(255,255,255,0.25)]"
  />
  <div class="mt-auto mb-auto flex min-h-0 w-full flex-col px-4">
    <div
      class="-rotate-6 font-semibold leading-tight text-[clamp(1.1rem,4dvh,1.9rem)]"
    >
      <div class="">
        {
          $rewindReport.jellyfinRewindReport.tracks?.[
            rankingMetric
          ][informationSource]?.[0].artistsBaseInfo.reduce(
            (acc, cur, index) =>
              index > 0 ? `${acc} & ${cur.name}` : cur.name,
            ``,
          )
        } -
      </div>
      <div class="mt-[clamp(0.4rem,3dvh,2rem)] ml-[clamp(0.5rem,3vw,2.5rem)]">
        {
          $rewindReport.jellyfinRewindReport.tracks
            ?.[rankingMetric][informationSource]?.[0]
            ?.name
        }
      </div>
    </div>
  </div>
  <div class="flex flex-none flex-col items-center gap-1 text-sm sm:text-base">
    <div>
      Streamed <span class="font-semibold">{
        showAsNumber(
          $rewindReport.jellyfinRewindReport.tracks
            ?.[rankingMetric][informationSource]?.[0]
            ?.playCount[informationSource],
        )
      }</span> times.
    </div>
    <div>
      Listened for <span class="font-semibold">{
        showAsNumber(
          $rewindReport.jellyfinRewindReport.tracks?.[
            rankingMetric
          ][informationSource]?.[0]
            ?.totalPlayDuration[informationSource]?.toFixed(0),
        )
      }</span> minutes.
    </div>
  </div>
</div>
