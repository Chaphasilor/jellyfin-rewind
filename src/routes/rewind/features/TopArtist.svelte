<script lang="ts">
  import { rewindReport } from "$lib/globals";
  import { onMount } from "svelte";
  import { type FeatureProps } from "$lib/types";
  import { showAsNumber } from "$lib/utility/format";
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

  async function playTopArtist() {
    const topArtistByDuration = $rewindReport.jellyfinRewindReport
      .artists?.[rankingMetric][informationSource]?.[0];
    console.log(`topArtistByDuration:`, topArtistByDuration);

    let artistsTracks = await loadTracksForGroup(
      topArtistByDuration.id,
      `artist`,
    );
    let randomTrackId = Math.floor(Math.random() * artistsTracks.length);
    let randomTrack = artistsTracks[randomTrackId];
    console.log(`randomTrack:`, randomTrack);

    fadeToNextTrack({ id: randomTrack.Id });
  }

  export function onEnter() {
    playTopArtist();
  }
  export function onExit() {
  }

  onMount(() => {
    const topArtistPrimaryImage = document.querySelector(
      `#top-artist-image`,
    );
    console.log(`img:`, topArtistPrimaryImage);
    const topTrackByDuration = $rewindReport.jellyfinRewindReport
      .artists?.[rankingMetric][informationSource]?.[0];
    console.log(`topTrackByDuration:`, topTrackByDuration);
    loadImage(
      [topArtistPrimaryImage],
      topTrackByDuration.images.primary,
      `artist`,
    );
  });
</script>

<div class="slide">
  <h2 class="slide-title-large">
    Your Top Artist<br />of {$rewindReport.jellyfinRewindReport?.year}:
  </h2>
  <img
    id="top-artist-image"
    class="top-item-art mx-auto rounded-2xl drop-shadow-[0_35px_35px_rgba(255,255,255,0.25)]"
  />
  <div class="mt-auto mb-auto flex min-h-0 w-full flex-col px-4">
    <div
      class="-rotate-6 font-semibold leading-tight text-[clamp(1.3rem,5.5dvh,2.6rem)]"
    >
      {
        $rewindReport.jellyfinRewindReport.artists
          ?.[rankingMetric][informationSource]?.[0]
          ?.name
      }
    </div>
  </div>
  <div class="flex flex-none flex-col items-center gap-1 text-sm sm:text-base">
    <div>
      Streamed <span class="font-semibold">{
        showAsNumber(
          $rewindReport.jellyfinRewindReport.artists?.[
            rankingMetric
          ][informationSource]?.[0]?.playCount?.[informationSource],
        )
      }</span> times.
    </div>
    <div>
      Listened to <span class="font-semibold">{
        showAsNumber(
          $rewindReport.jellyfinRewindReport.artists?.[
            rankingMetric
          ][informationSource]?.[0]?.uniquePlayedTracks
            ?.[informationSource],
        )
      }</span>
      unique tracks for
      <span class="font-semibold">{
        showAsNumber(
          $rewindReport.jellyfinRewindReport.artists?.[
            rankingMetric
          ][informationSource]?.[0]
            ?.totalPlayDuration[informationSource].toFixed(0),
        )
      }</span> minutes.
    </div>
  </div>
</div>
