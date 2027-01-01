<script lang="ts">
  import { rewindReport } from "$lib/globals";
  import { onMount } from "svelte";
  import { showPlaying } from "$lib/utility/other";
  import type { FeatureProps } from "$lib/types";
  import { showAsNumber } from "$lib/utility/format";
  import {
    loadImage,
    loadTracksForGroup,
  } from "$lib/utility/jellyfin-helper";
  import CircleIcon from "$lib/components/icons/CircleIcon.svelte";

  const {
    informationSource,
    rankingMetric,
    extraFeatures,
    fadeToNextTrack,
  }: FeatureProps = $props();

  // plays a random track from the top 5 artists (excluding the top artist)
  async function playTopArtists() {
    const topArtists = $rewindReport.jellyfinRewindReport.artists
      ?.[rankingMetric][informationSource]?.slice(1, 5); // first artist excluded
    const randomArtistId = Math.floor(Math.random() * topArtists.length);
    const randomArtist = topArtists[randomArtistId];
    console.log(`randomArtist:`, randomArtist);
    showPlaying(`#top-artists-visualizer`, randomArtistId + 1, 5);

    let artistsTracks = await loadTracksForGroup(randomArtist.id, `artist`);
    let randomTrackId = Math.floor(Math.random() * artistsTracks.length);
    let randomTrack = artistsTracks[randomTrackId];
    console.log(`randomTrack:`, randomTrack);

    fadeToNextTrack({ id: randomTrack.Id });
  }

  export function onEnter() {
    playTopArtists();
  }
  export function onExit() {
  }

  onMount(() => {
    const topArtists = $rewindReport.jellyfinRewindReport.artists?.[
      rankingMetric
    ][informationSource]?.slice(0, 5);

    topArtists.forEach((artist, index) => {
      const artistPrimaryImage = document.querySelector(
        `#top-artists-image-${index}`,
      );
      const artistBackgroundImage = document.querySelector(
        `#top-artists-background-image-${index}`,
      );
      console.log(`img:`, artistPrimaryImage);
      loadImage(
        [artistPrimaryImage, artistBackgroundImage],
        artist.images.primary,
        `artist`,
      );
    });
  });
</script>

<div class="slide">
  <h2 class="slide-title">Your Top Artists<br />of the year</h2>
  <ol id="top-artists-main-feature" class="ranked-list">
    {#each       $rewindReport.jellyfinRewindReport.artists
        ?.[rankingMetric][informationSource]
        ?.slice(0, 5) as
      artist,
      index
      (artist.id)
    }
      <li class="ranked-item">
        <div class="ranked-item-art">
          <img id={`top-artists-image-${index}`} class="w-full h-full" />
          <div
            id={`top-artists-visualizer-${index}`}
            class="absolute top-0 left-0 w-full h-full grid place-content-center text-white bg-black/30 hidden"
          >
          </div>
        </div>
        <div class="ranked-item-body">
          <div class="ranked-item-title">
            <span class="font-semibold mr-2">{index + 1}.</span>{artist.name}
          </div>
          <div class="ranked-item-meta">
            <div>
              <span class="font-semibold text-white">{
                showAsNumber(artist.playCount[informationSource])
              }</span>
              streams
            </div>
            <CircleIcon />
            <div>
              <span class="font-semibold text-white">{
                showAsNumber(artist.uniqueTracks)
              }</span>
              tracks
            </div>
            <CircleIcon />
            <div>
              <span class="font-semibold text-white">{
                showAsNumber(
                  artist.totalPlayDuration[informationSource]
                    .toFixed(0),
                )
              }</span>
              min
            </div>
          </div>
        </div>
        <div
          class="absolute -left-2 ranked-item-backdrop blur-xl saturate-200 brightness-100 dark:brightness-55 w-full h-full z-[-1]"
        >
          <img
            id={`top-artists-background-image-${index}`}
            class="w-full h-full"
          />
        </div>
      </li>
    {/each}
  </ol>
  <!-- continue as simple list -->
  <ol class="ranked-list-extra">
    {#each     $rewindReport.jellyfinRewindReport.artists
        ?.[rankingMetric][informationSource]
        ?.slice(5) as
      artist,
      index
      (artist.id)
    }
      <li class="relative overflow-hidden pl-3">
        <div class="flex flex-row gap-1 items-baseline whitespace-nowrap overflow-hidden">
          <span class="font-semibold">{index + 1 + 5}.</span>
          <span class="leading-tight text-ellipsis overflow-hidden"
          >{artist.name}</span>
        </div>
      </li>
    {/each}
  </ol>
</div>
