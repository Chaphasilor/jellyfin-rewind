<script lang="ts">
  import type { FeatureProps } from "$lib/types";
  import { rewindReport } from "$lib/globals";
  import { onMount } from "svelte";
  import { showPlaying } from "$lib/utility/other";
  import { formatArtists, showAsNumber } from "$lib/utility/format";
  import Unavailable from "$lib/components/Unavailable.svelte";
  import { loadImage } from "$lib/utility/jellyfin-helper";
  import UnavailableReasonPlaybackReporting from "$lib/components/UnavailableReasonPlaybackReporting.svelte";
  import CircleIcon from "$lib/components/icons/CircleIcon.svelte";

  const {
    informationSource,
    rankingMetric,
    extraFeatures,
    fadeToNextTrack,
  }: FeatureProps = $props();

  // svelte-ignore non_reactive_update
  let unavailableOverlay: Unavailable;

  // plays a random track from the 5 most skipped tracks
  function playMostSkippedTracks() {
    if (!extraFeatures().mostSkippedTracks) {
      return;
    }
    const mostSkippedTracks = $rewindReport.jellyfinRewindReport.tracks
      ?.mostSkipped[informationSource]?.slice(0, 5); // first track excluded
    const randomTrackId = Math.floor(
      Math.random() * mostSkippedTracks.length,
    );
    const randomTrack = mostSkippedTracks[randomTrackId];
    showPlaying(`#most-skipped-tracks-visualizer`, randomTrackId, 5);

    console.log(`randomTrack:`, randomTrack);
    fadeToNextTrack(randomTrack);
  }

  export function onEnter() {
    playMostSkippedTracks();
  }
  export function onExit() {}

  onMount(() => {
    console.log(`mostSkippedTracksMedia`);

    const topTracks = $rewindReport.jellyfinRewindReport.tracks
      ?.mostSkipped[informationSource]?.slice(0, 5);

    topTracks.forEach((track, index) => {
      const trackPrimaryImage = document.querySelector(
        `#most-skipped-tracks-image-${index}`,
      );
      const trackBackgroundImage = document.querySelector(
        `#most-skipped-tracks-background-image-${index}`,
      );
      console.log(`img:`, trackPrimaryImage);
      loadImage(
        [trackPrimaryImage, trackBackgroundImage],
        track.image,
        `track`,
      );
    });
  });
</script>

<div class="slide">
  <h2 class="slide-title">Sick of it:<br />Tracks you skipped the most</h2>
  {#if extraFeatures().mostSkippedTracks}
    <ol id="most-skipped-tracks-main-feature" class="ranked-list">
      {#each       $rewindReport.jellyfinRewindReport.tracks
        ?.mostSkipped[informationSource]?.slice(0, 5) as
        track,
        index
        (track.id)
      }
        <li class="ranked-item">
          <div class="ranked-item-art">
            <img
              id={`most-skipped-tracks-image-${index}`}
              class="w-full h-full"
            />
            <div
              id={`most-skipped-tracks-visualizer-${index}`}
              class="absolute top-0 left-0 w-full h-full grid place-content-center text-white bg-black/30 hidden"
            >
            </div>
          </div>
          <div class="ranked-item-body">
            <div class="ranked-item-title">
              <span class="font-semibold mr-2">{index + 1}.</span>{track.name}
            </div>
            <span class="ranked-item-subtitle">{
              formatArtists(
                track.artistsBaseInfo.map((x) => x.name),
              )
            }</span>
            <div class="ranked-item-meta">
              <div>
                <span class="font-semibold text-white">{
                  showAsNumber(track.skips.total)
                }</span>
                skips
              </div>
              <CircleIcon />
              <div>
                <span class="font-semibold text-white">{
                  showAsNumber(track.playCount[informationSource])
                }</span>
                streams
              </div>
              <CircleIcon />
              <div>
                <span class="font-semibold text-white">{
                  showAsNumber(
                    track.totalPlayDuration[informationSource]
                      .toFixed(0),
                  )
                }</span>
                minutes
              </div>
            </div>
          </div>
          <div
            class="absolute -left-2 ranked-item-backdrop blur-xl saturate-200 brightness-100 dark:brightness-55 w-full h-full z-[-1]"
          >
            <img
              id={`most-skipped-tracks-background-image-${index}`}
              class="w-full h-full"
            />
          </div>
        </li>
      {/each}
    </ol>
  {:else}
    <Unavailable bind:this={unavailableOverlay}>
      <UnavailableReasonPlaybackReporting
        closeModal={() => unavailableOverlay.closeModal()}
      />
    </Unavailable>
  {/if}
  <!-- continue as simple list -->
  {#if extraFeatures().mostSkippedTracks}
    <ol class="ranked-list-extra">
      {#each     $rewindReport.jellyfinRewindReport.tracks
          ?.mostSkipped[informationSource]?.slice(5) as
        track,
        index
        (track.id)
      }
        <li class="relative overflow-hidden pl-3">
          <div class="flex flex-row gap-1 items-baseline whitespace-nowrap overflow-hidden">
            <span class="font-semibold">{index + 1 + 5}.</span>
            <span class="leading-tight text-ellipsis overflow-hidden"
            >{track.name}</span>
            <span class="text-xs text-gray-400 text-ellipsis overflow-hidden"
            >{
              formatArtists(
                track.artistsBaseInfo.map((x) => x.name),
              )
            }</span>
          </div>
        </li>
      {/each}
    </ol>
  {/if}
</div>
