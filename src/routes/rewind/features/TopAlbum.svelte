<script lang="ts">
  import { rewindReport } from "$lib/globals";
  import { onMount } from "svelte";
  import type { FeatureProps } from "$lib/types";
  import { formatArtists, showAsNumber } from "$lib/utility/format";
  import {
    loadImage,
    loadTracksForGroup,
  } from "$lib/utility/jellyfin-helper";

  const {
    informationSource,
    rankingMetric,
    extraFeatures,
    fadeToNextTrack,
  }: FeatureProps = $props();

  async function playTopAlbum() {
    const topAlbumByDuration = $rewindReport.jellyfinRewindReport
      .albums?.[rankingMetric][informationSource]?.[0];
    console.log(`topAlbumByDuration:`, topAlbumByDuration);

    let albumsTracks = await loadTracksForGroup(
      topAlbumByDuration.id,
      `album`,
    );
    let randomTrackId = Math.floor(Math.random() * albumsTracks.length);
    let randomTrack = albumsTracks[randomTrackId];
    console.log(`randomTrack:`, randomTrack);

    fadeToNextTrack({ id: randomTrack.Id });
  }

  export function onEnter() {
    playTopAlbum();
  }
  export function onExit() {}

  onMount(() => {
    const topAlbumPrimaryImage = document.querySelector(`#top-album-image`);
    console.log(`img:`, topAlbumPrimaryImage);
    const topAlbumByDuration = $rewindReport.jellyfinRewindReport
      .albums?.[rankingMetric][informationSource]?.[0];
    console.log(`topAlbumByDuration:`, topAlbumByDuration);
    loadImage([topAlbumPrimaryImage], topAlbumByDuration.image, `album`);
  });
</script>

<div class="slide">
  <h2 class="slide-title-large">
    Your Top Album<br />of {$rewindReport.jellyfinRewindReport?.year}:
  </h2>
  <img
    id="top-album-image"
    class="top-item-art mx-auto rounded-md drop-shadow-[0_35px_35px_rgba(255,255,255,0.25)]"
  />
  <div class="mt-auto mb-auto flex min-h-0 w-full flex-col px-4">
    <div
      class="-rotate-6 font-semibold leading-tight text-[clamp(1.1rem,4dvh,1.9rem)]"
    >
      <div class="">
        {
          $rewindReport.jellyfinRewindReport.albums
            ?.[rankingMetric][
              informationSource
            ]?.[0].name
        }
      </div>
      <div class="mt-[clamp(0.4rem,3dvh,2rem)] max-h-[3.5em]">
        {
          formatArtists(
            $rewindReport.jellyfinRewindReport.albums
              ?.[rankingMetric][
                informationSource
              ]?.[0]?.artists?.map((x) => x.name),
          )
        }
      </div>
    </div>
  </div>
  <div class="flex flex-none flex-col items-center gap-1 text-sm sm:text-base">
    <div>
      Streamed <span class="font-semibold">{
        showAsNumber(
          $rewindReport.jellyfinRewindReport.albums?.[rankingMetric][
            informationSource
          ]?.[0]?.playCount[informationSource],
        )
      }</span> times.
    </div>
    <div>
      Listened for <span class="font-semibold">{
        showAsNumber(
          $rewindReport.jellyfinRewindReport.albums?.[rankingMetric][
            informationSource
          ]?.[0]?.totalPlayDuration[informationSource]?.toFixed(0),
        )
      }</span> minutes.
    </div>
  </div>
</div>
