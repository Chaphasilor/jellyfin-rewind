<script lang="ts">
  import { rewindReport } from "$lib/globals";
  import { onMount } from "svelte";
  import {
    getForgottenFavoritesSource,
    showPlaying,
  } from "$lib/utility/other";
  import type { FeatureProps } from "$lib/types";
  import { formatArtists, showAsNumber } from "$lib/utility/format";
  import { loadImage } from "$lib/utility/jellyfin-helper";
  import CircleIcon from "$lib/components/icons/CircleIcon.svelte";

  const { fadeToNextTrack }: FeatureProps = $props();

  // forgotten favorites always use Playback Reporting data when available
  const informationSource = $derived(
    getForgottenFavoritesSource($rewindReport.jellyfinRewindReport),
  );
  const forgottenFavoriteTracks = $derived(
    $rewindReport.jellyfinRewindReport.tracks
      ?.forgottenFavoriteTracks[informationSource] ?? [],
  );

  // plays a random track from the 5 forgotten favorites
  function playTopForgotten() {
    const topForgotten = forgottenFavoriteTracks.slice(0, 5);
    if (topForgotten.length === 0) return;

    const randomTrackId = Math.floor(Math.random() * topForgotten.length);
    const randomTrack = topForgotten[randomTrackId];

    showPlaying(
      `#forgotten-tracks-visualizer`,
      randomTrackId,
      topForgotten.length,
    );
    fadeToNextTrack(randomTrack);
  }

  export function onEnter() {
    playTopForgotten();
  }
  export function onExit() {
  }

  onMount(() => {
    forgottenFavoriteTracks.forEach((track, index) => {
      const trackPrimaryImage = document.querySelector(
        `#forgotten-tracks-image-${index}`,
      );
      const trackBackgroundImage = document.querySelector(
        `#forgotten-tracks-background-image-${index}`,
      );
      loadImage(
        [trackPrimaryImage, trackBackgroundImage],
        track.image,
        `track`,
      );
    });
  });
</script>

<div class="slide">
  <h2 class="slide-title">Remember These Forgotten Favorites?</h2>
  <h3 class="slide-copy px-2">
    Here are {
      forgottenFavoriteTracks.length
    } tracks you loved earlier this year, but it's been a while since you last
    played them. <em>What changed?</em>
  </h3>

  <ol id="top-forgotten-main-feature" class="ranked-list">
    {#each forgottenFavoriteTracks.slice(0, 5) as track, index (track.id)}
      <li class="ranked-item">
        <div class="ranked-item-art">
          <img id={`forgotten-tracks-image-${index}`} class="w-full h-full" />
          <div
            id={`forgotten-tracks-visualizer-${index}`}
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
                showAsNumber(track.playCount[informationSource])
              }</span>
              streams
            </div>
            <CircleIcon />
            <div>
              Last played
              <span class="font-semibold text-white">
                {new Date(track.lastPlayed ?? 0).toLocaleDateString()}
              </span>
            </div>
          </div>
        </div>
        <div
          class="absolute -left-2 ranked-item-backdrop blur-xl saturate-200 brightness-100 dark:brightness-55 w-full h-full z-[-1]"
        >
          <img
            id={`forgotten-tracks-background-image-${index}`}
            class="w-full h-full"
          />
        </div>
      </li>
    {/each}
  </ol>
  <!-- continue as simple list -->
  <ol class="ranked-list-extra">
    {#each forgottenFavoriteTracks.slice(5) as track, index (track.id)}
      <li class="relative overflow-hidden pl-3">
        <div class="flex flex-row gap-1 items-baseline whitespace-nowrap overflow-hidden">
          <span class="font-semibold">{index + 6}.</span>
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
</div>
