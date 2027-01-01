<script lang="ts">
  import { rewindReport } from "$lib/globals";
  import { onMount } from "svelte";
  import { showPlaying } from "$lib/utility/other";
  import type { FeatureProps } from "$lib/types";
  import { showAsNumber } from "$lib/utility/format";
  import { loadTracksForGroup } from "$lib/utility/jellyfin-helper";
  import CircleIcon from "$lib/components/icons/CircleIcon.svelte";

  const {
    informationSource,
    rankingMetric,
    extraFeatures,
    fadeToNextTrack,
  }: FeatureProps = $props();

  function stringToColor(string: string) {
    var hash = 0;
    for (var i = 0; i < string.length; i++) {
      hash = string.charCodeAt(i) + ((hash << 5) - hash);
    }
    return `hsl(${Number(hash) % 256}, 100%, 80%)`;
  }

  // plays a random track from the top 5 genres
  async function playTopGenres() {
    const topGenres = $rewindReport.jellyfinRewindReport.genres?.[
      rankingMetric
    ][informationSource]?.slice(0, 5); // first genre excluded
    const randomGenreId = Math.floor(Math.random() * topGenres.length);
    const randomGenre = topGenres[randomGenreId];
    console.log(`randomGenre:`, randomGenre);
    showPlaying(`#top-genres-visualizer`, randomGenreId, 5);

    let genresTracks = await loadTracksForGroup(randomGenre.id, `genre`);
    let randomTrackId = Math.floor(Math.random() * genresTracks.length);
    let randomTrack = genresTracks[randomTrackId];
    console.log(`randomTrack:`, randomTrack);

    fadeToNextTrack({ id: randomTrack.Id });
  }

  export function onEnter() {
    playTopGenres();
  }
  export function onExit() {}

  onMount(() => {});
</script>

<div class="slide">
  <h2 class="slide-title">Your Top Genres<br />of the year</h2>
  <ol
    id="top-genres-main-feature"
    class="ranked-list text-black"
    style="--ranked-count: 8"
  >
    {#each $rewindReport.jellyfinRewindReport.genres?.[rankingMetric][informationSource]?.slice(0, 8) as genre, index (genre.id)}
      <li
        class="ranked-item"
        style={`background-color: ${stringToColor(genre.name)}`}
      >
        <div class="ranked-item-body">
          <div class="ranked-item-title uppercase tracking-wide">
            <span class="font-semibold mr-2">{index + 1}.</span>{genre.name}
          </div>
          <div class="ranked-item-meta gap-x-1 text-gray-800!">
            <div>
              <span class="font-semibold text-black">
                {showAsNumber(genre.playCount[informationSource])}
              </span>
              streams
            </div>
            <CircleIcon />
            <div>
              <span class="font-semibold text-black">
                {showAsNumber(genre.uniquePlayedTracks[informationSource])}
              </span>
              tracks
            </div>
            <CircleIcon />
            <div>
              <span class="font-semibold text-black">
                {showAsNumber(
                  genre.totalPlayDuration[informationSource].toFixed(0),
                )}
              </span>
              min
            </div>
          </div>
        </div>
        <div
          id={`top-genres-visualizer-${index}`}
          class="absolute top-0 right-0 aspect-square h-full grid place-content-center text-black hidden"
        >
        </div>
      </li>
    {/each}
  </ol>
  <!-- continue as simple list -->
  <ol class="ranked-list-extra">
    {#each $rewindReport.jellyfinRewindReport.genres?.[rankingMetric][informationSource]?.slice(8, 20) as genre, index (genre.id)}
      <li class="relative overflow-hidden pl-3">
        <div
          class="flex flex-row gap-1 items-baseline whitespace-nowrap overflow-hidden"
        >
          <span class="font-semibold">{index + 1 + 8}.</span>
          <span
            class="font-semibold leading-tight text-ellipsis overflow-hidden"
          >
            {genre.name}
          </span>
        </div>
      </li>
    {/each}
  </ol>
</div>
<!-- TODO add pie chart with percentages -->
