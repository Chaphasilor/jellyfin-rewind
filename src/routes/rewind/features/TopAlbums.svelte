<script lang="ts">
  import { rewindReport } from "$lib/globals";
  import { onMount } from "svelte";
  import { showPlaying } from "$lib/utility/other";
  import type { FeatureProps } from "$lib/types";
  import { formatArtists, showAsNumber } from "$lib/utility/format";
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

  // plays a random track from the top 5 albums (excluding the top album)
  async function playTopAlbums() {
    const topAlbums = $rewindReport.jellyfinRewindReport.albums
      ?.[rankingMetric][informationSource]?.slice(1, 5); // first album excluded
    const randomAlbumId = Math.floor(Math.random() * topAlbums.length);
    const randomAlbum = topAlbums[randomAlbumId];
    console.log(`randomAlbum:`, randomAlbum);
    showPlaying(`#top-albums-visualizer`, randomAlbumId + 1, 5);

    let albumsTracks = await loadTracksForGroup(randomAlbum.id, `album`);
    let randomTrackId = Math.floor(Math.random() * albumsTracks.length);
    let randomTrack = albumsTracks[randomTrackId];
    console.log(`randomTrack:`, randomTrack);

    fadeToNextTrack({ id: randomTrack.Id });
  }

  export function onEnter() {
    playTopAlbums();
  }
  export function onExit() {
  }

  onMount(() => {
    const topAlbums = $rewindReport.jellyfinRewindReport.albums
      ?.[rankingMetric][informationSource]?.slice(0, 5);

    topAlbums.forEach((album, index) => {
      const albumPrimaryImage = document.querySelector(
        `#top-albums-image-${index}`,
      );
      const albumBackgroundImage = document.querySelector(
        `#top-albums-background-image-${index}`,
      );
      console.log(`img:`, albumPrimaryImage);
      loadImage(
        [albumPrimaryImage, albumBackgroundImage],
        album.image,
        `album`,
      );
    });
  });
</script>

<div class="slide">
  <h2 class="slide-title">Your Top Albums<br />of the year</h2>
  <ol id="top-albums-main-feature" class="ranked-list">
    {#each       $rewindReport.jellyfinRewindReport.albums
        ?.[rankingMetric][informationSource]
        ?.slice(0, 5) as
      album,
      index
      (album.id)
    }
      <li class="ranked-item">
        <div class="ranked-item-art">
          <img id={`top-albums-image-${index}`} class="w-full h-full" />
          <div
            id={`top-albums-visualizer-${index}`}
            class="absolute top-0 left-0 w-full h-full grid place-content-center text-white bg-black/30 hidden"
          >
          </div>
        </div>
        <div class="ranked-item-body">
          <div class="ranked-item-title">
            <span class="font-semibold mr-2">{index + 1}.</span>{album.name}
          </div>
          <span class="ranked-item-subtitle">{
            formatArtists(album.artists.map((x) => x.name))
          }</span>
          <div class="ranked-item-meta">
            <div>
              <span class="font-semibold text-white">{
                showAsNumber(album.playCount[informationSource])
              }</span>
              streams
            </div>
            <CircleIcon />
            <div>
              <span class="font-semibold text-white">{
                showAsNumber(
                  album.totalPlayDuration[informationSource]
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
            id={`top-albums-background-image-${index}`}
            class="w-full h-full"
          />
        </div>
      </li>
    {/each}
  </ol>
  <!-- continue as simple list -->
  <ol class="ranked-list-extra">
    {#each     $rewindReport.jellyfinRewindReport.albums
        ?.[rankingMetric][informationSource]?.slice(
          5,
          20,
        ) as
      album,
      index
      (album.id)
    }
      <li class="relative overflow-hidden pl-3">
        <div class="flex flex-row gap-1 items-baseline whitespace-nowrap overflow-hidden">
          <span class="font-semibold">{index + 1 + 5}.</span>
          <span class="leading-tight text-ellipsis overflow-hidden"
          >{album.name}</span>
          <span class="text-xs text-gray-400 text-ellipsis overflow-hidden"
          >{
            formatArtists(album.artists?.map((x) => x.name))
          }</span>
        </div>
      </li>
    {/each}
  </ol>
</div>
