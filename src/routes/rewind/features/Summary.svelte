<script lang="ts">
  import { rewindReport } from "$lib/globals";
  import jellyfin from "$lib/jellyfin";
  import DownloadIcon from "$lib/components/icons/DownloadIcon.svelte";
  import ShareIcon from "$lib/components/icons/ShareIcon.svelte";
  import JellyfinRewindLogo from "$lib/components/JellyfinRewindLogo.svelte";
  import { onMount } from "svelte";
  import type { FeatureProps } from "$lib/types";
  import { formatArtists, showAsNumber } from "$lib/utility/format";
  import { getForgottenFavoritesSource } from "$lib/utility/other";
  import { blurhashToDataURI, loadImage } from "$lib/utility/jellyfin-helper";
  import {
    downloadSummaryImage as exportSummaryImageDownload,
    shareSummaryImage as exportSummaryImageShare,
    type SummaryImageData,
    type SummaryImageStat,
  } from "$lib/utility/summaryImage";

  let avatarFailed = $state(false);
  let exporting = $state(false);

  const {
    informationSource,
    rankingMetric,
    extraFeatures,
    fadeToNextTrack,
  }: FeatureProps = $props();

  const report = $derived($rewindReport.jellyfinRewindReport);
  const topTrack = $derived(
    report.tracks?.[rankingMetric]?.[informationSource]?.[0],
  );
  const topArtist = $derived(
    report.artists?.[rankingMetric]?.[informationSource]?.[0],
  );
  const userName = $derived(report?.user?.name);
  const displayYear = $derived(report?.year);
  const coverSrc = $derived(
    blurhashSource(
      topTrack?.image?.blurhash ?? topArtist?.images?.primary?.blurhash,
    ),
  );
  const favoriteTracks = $derived(report?.libraryStats?.tracks?.favorite);
  const totalMinutes = $derived(
    Math.round(
      report?.generalStats?.totalPlaybackDurationMinutes?.[informationSource] ??
        0,
    ),
  );
  const totalStreams = $derived(
    report?.generalStats?.totalPlays?.[informationSource] ?? 0,
  );
  const topClient = $derived(
    topEntry(report?.generalStats?.locations?.clients),
  );
  const topDevice = $derived(
    topEntry(report?.generalStats?.locations?.devices),
  );
  const monthNames = [
    "January",
    "February",
    "March",
    "April",
    "May",
    "June",
    "July",
    "August",
    "September",
    "October",
    "November",
    "December",
  ];
  const topMonth = $derived.by(() => {
    const byMonth = report?.generalStats?.totalPlaybackDurationByMonth;
    if (!byMonth) return undefined;
    const entries = Object.entries(byMonth)
      .map(([key, minutes]) => ({
        month: Number(key),
        minutes: Number(minutes),
      }))
      .filter((entry) =>
        Number.isInteger(entry.month) &&
        Number.isFinite(entry.minutes) &&
        entry.minutes > 0
      );
    if (entries.length === 0) return undefined;
    entries.sort((a, b) => b.minutes - a.minutes || a.month - b.month);
    const best = entries[0];
    return {
      name: monthNames[best.month] ?? `Month ${best.month + 1}`,
      minutes: best.minutes,
    };
  });
  const averageMinutesPerDay = $derived(
    Math.round(report?.generalStats?.minutesPerDay?.mean ?? 0),
  );
  const topGenre = $derived(
    report?.genres?.[rankingMetric]?.[informationSource]?.[0],
  );
  const leastSkippedTrack = $derived(
    extraFeatures().leastSkippedTracks
      ? report?.tracks?.leastSkipped?.[informationSource]?.[0]
      : undefined,
  );
  const mostSkippedTrack = $derived(
    extraFeatures().mostSkippedTracks
      ? report?.tracks?.mostSkipped?.[informationSource]?.[0]
      : undefined,
  );
  const forgottenFavoritesCount = $derived(
    report?.tracks?.forgottenFavoriteTracks[
      getForgottenFavoritesSource(report)
    ]?.length ?? 0,
  );
  const numericStats = $derived([
    {
      label: "Days",
      value: showAsNumber(report?.generalStats?.totalMusicDays ?? 0),
    },
    {
      label: "Tracks",
      value: showAsNumber(report?.generalStats?.uniqueTracksPlayed ?? 0),
    },
    {
      label: "Artists",
      value: showAsNumber(report?.generalStats?.uniqueArtistsPlayed ?? 0),
    },
    {
      label: "Albums",
      value: showAsNumber(report?.generalStats?.uniqueAlbumsPlayed ?? 0),
    },
    { label: "Streams", value: showAsNumber(totalStreams) },
    { label: "Favorites", value: showAsNumber(favoriteTracks ?? 0) },
    { label: "Min/day", value: showAsNumber(averageMinutesPerDay) },
    { label: "Top month", value: topMonth?.name ?? "—" },
  ]);
  const mediumStats = $derived.by(() => {
    const stats: SummaryImageStat[] = [
      {
        label: "Library duration",
        value: `${
          showAsNumber(
            ((report?.libraryStats?.totalRuntime ?? 0) / 60 / 60 / 24).toFixed(
              1,
            ),
          ) ?? "0"
        } days`,
      },
      {
        label: "Average track length",
        value: `${
          showAsNumber(
            ((report?.libraryStats?.trackLength?.mean ?? 0) / 60).toFixed(2),
          ) ?? "0"
        } min`,
      },
    ];
    if (topClient) {
      stats.push({
        label: "Top client",
        value: topClient.name,
        sub: `${showAsNumber(topClient.count)} streams`,
      });
    }
    if (topDevice) {
      stats.push({
        label: "Top device",
        value: topDevice.name,
        sub: `${showAsNumber(topDevice.count)} streams`,
      });
    }
    if (topGenre) {
      stats.push({
        label: "Top genre",
        value: topGenre.name,
        sub: `${showAsNumber(topGenre.playCount?.[informationSource] ?? 0)} streams`,
      });
    }
    if (leastSkippedTrack) {
      stats.push({
        label: "Least skipped",
        value: leastSkippedTrack.name,
        sub: formatArtists(leastSkippedTrack.artistsBaseInfo?.map((x) => x.name)),
      });
    }
    if (mostSkippedTrack) {
      stats.push({
        label: "Most skipped",
        value: mostSkippedTrack.name,
        sub: formatArtists(mostSkippedTrack.artistsBaseInfo?.map((x) => x.name)),
      });
    }
    if (forgottenFavoritesCount > 0) {
      stats.push({
        label: "Forgotten favorites",
        value: `${showAsNumber(forgottenFavoritesCount)} tracks`,
      });
    }
    return stats;
  });
  const avatarUrl = $derived.by(() => {
    const reportUserId = report?.user?.id;
    const sessionUser = jellyfin.targetUser?.id === reportUserId
      ? jellyfin.targetUser
      : jellyfin.user?.id === reportUserId
      ? jellyfin.user
      : undefined;
    if (!reportUserId || !sessionUser?.PrimaryImageTag || !jellyfin.baseurl) {
      return "";
    }
    const params = new URLSearchParams({
      MaxWidth: "128",
      MaxHeight: "128",
      tag: sessionUser.PrimaryImageTag,
    });
    const token = sessionUser === jellyfin.targetUser
      ? (jellyfin.targetUserToken ?? jellyfin.token)
      : jellyfin.token;
    if (token) params.set("api_key", token);
    return `${jellyfin.baseurl}/Users/${reportUserId}/Images/Primary?${params}`;
  });

  function blurhashSource(blurhash: string | undefined) {
    if (!blurhash) return "";
    try {
      return blurhashToDataURI(blurhash);
    } catch (error) {
      console.warn(`Couldn't render blurhash preview:`, error);
      return "";
    }
  }

  function topEntry(counts: Record<string, number> | undefined) {
    if (!counts) return undefined;
    const entries = Object.entries(counts).filter(([, count]) => count > 0);
    if (entries.length === 0) return undefined;
    entries.sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
    return { name: entries[0][0], count: entries[0][1] };
  }

  function playTopTrack() {
    if (!topTrack) return;
    fadeToNextTrack(topTrack);
  }

  function getImageSource(selector: string) {
    const img = document.querySelector<HTMLImageElement>(selector);
    return img?.currentSrc || img?.getAttribute("src") || "";
  }

  function buildSummaryImageData(): SummaryImageData {
    const successivePlays = extraFeatures().mostSuccessivePlays
      ? report?.generalStats?.mostSuccessivePlays
      : undefined;
    const deltaData = extraFeatures().listeningActivityDifference
      ? report?.featureDelta?.listeningActivityDifference
      : undefined;

    return {
      userName: report?.user?.name ?? userName ?? "",
      year: displayYear,
      totalMinutes,
      numericStats,
      mediumStats,
      topTrack: {
        name: topTrack?.name ?? "—",
        artists: formatArtists(topTrack?.artistsBaseInfo?.map((x) => x.name)),
        imageSrc: getImageSource("#summary-top-track-image") ||
          blurhashSource(topTrack?.image?.blurhash),
      },
      topArtist: {
        name: topArtist?.name ?? "—",
        imageSrc: getImageSource("#summary-top-artist-image") ||
          blurhashSource(topArtist?.images?.primary?.blurhash),
      },
      mostSuccessive: successivePlays
        ? {
          name: successivePlays.name ?? "—",
          artists: formatArtists(
            successivePlays.artists?.map((x) => x.name),
          ),
          imageSrc: getImageSource(
            "#summary-most-successive-streams-track-image",
          ) || blurhashSource(successivePlays.image?.blurhash),
        }
        : undefined,
      delta: deltaData
        ? {
          moreStreams: deltaData.totalPlays?.[informationSource] ?? 0,
          moreTracks: Math.abs(deltaData.uniquePlays?.tracks ?? 0),
          moreArtists: Math.abs(deltaData.uniquePlays?.artists ?? 0),
          moreAlbums: Math.abs(deltaData.uniquePlays?.albums ?? 0),
        }
        : undefined,
      avatarSrc: getImageSource("#summary-avatar-image"),
      backgroundSrc: getImageSource("#summary-background-image") || coverSrc,
    };
  }

  async function downloadSummaryImage() {
    if (exporting) return;
    exporting = true;
    try {
      await exportSummaryImageDownload(buildSummaryImageData());
    } finally {
      exporting = false;
    }
  }

  async function shareSummaryImage() {
    if (exporting) return;
    exporting = true;
    try {
      await exportSummaryImageShare(buildSummaryImageData());
    } finally {
      exporting = false;
    }
  }

  export function onEnter() {
    playTopTrack();
  }
  export function onExit() {
  }

  onMount(() => {
    const topTrackPrimaryImage = document.querySelector(
      `#summary-top-track-image`,
    );
    const topArtistPrimaryImage = document.querySelector(
      `#summary-top-artist-image`,
    );
    const backgroundImage = document.querySelector(
      `#summary-background-image`,
    );
    const mostSuccessivePlaysTrackPrimaryImage = document.querySelector(
      `#summary-most-successive-streams-track-image`,
    );
    const mostSuccessivePlaysTrack = report.generalStats?.mostSuccessivePlays
      ?.track;

    if (topTrackPrimaryImage && topTrack) {
      loadImage([topTrackPrimaryImage], topTrack.image, `track`);
    }
    if (backgroundImage && topTrack) {
      loadImage([backgroundImage], topTrack.image, `track`);
    } else if (backgroundImage && topArtist) {
      loadImage([backgroundImage], topArtist.images.primary, `artist`);
    }
    if (topArtistPrimaryImage && topArtist) {
      loadImage([topArtistPrimaryImage], topArtist.images.primary, `artist`);
    }
    if (
      extraFeatures().mostSuccessivePlays && mostSuccessivePlaysTrack &&
      mostSuccessivePlaysTrackPrimaryImage
    ) {
      loadImage(
        [mostSuccessivePlaysTrackPrimaryImage],
        mostSuccessivePlaysTrack.image,
        `track`,
      );
    }
  });
</script>

<div
  class="relative h-dvh w-full overflow-hidden px-4 pt-4 pb-6 text-gray-100 sm:px-6 sm:pt-6"
>
  <div
    class="pointer-events-none absolute inset-0 overflow-hidden"
    aria-hidden="true"
  >
    <img
      id="summary-background-image"
      src={coverSrc || undefined}
      alt=""
      class="h-full w-full scale-125 object-cover opacity-40 blur-2xl"
    />
    <div
      class="absolute inset-0 bg-gradient-to-b from-[#030b13]/45 via-[#030b13]/80 to-[#030b13]"
    ></div>
  </div>

  <div
    class="slide-scroll relative z-10 mx-auto flex h-full w-full max-w-2xl flex-col gap-2 overflow-y-auto sm:gap-3"
  >
    <div class="flex items-center gap-3 text-left">
      <span
        class="flex h-11 w-11 shrink-0 items-center justify-center overflow-hidden rounded-full border-2 border-[#00A4DC]/70 bg-black/40"
      >
        {#if avatarUrl && !avatarFailed}
          <img
            id="summary-avatar-image"
            src={avatarUrl}
            alt=""
            class="h-full w-full object-cover"
            onerror={() => {
              avatarFailed = true;
            }}
          />
        {:else}
          <img
            src="/media/jellyfin-rewind-icon.png"
            alt=""
            class="h-full w-full object-contain p-1.5"
          />
        {/if}
      </span>
      <span class="flex min-w-0 flex-1 flex-col">
        <span class="truncate text-sm font-semibold text-white sm:text-base">
          {userName}
        </span>
        <span class="text-xs text-gray-400 sm:text-sm">
          Jellyfin Rewind {displayYear} Report
        </span>
      </span>
      <span class="flex shrink-0 items-center gap-1.5">
        <button
          type="button"
          class="summary-action flex h-10 w-10 touch-manipulation items-center justify-center rounded-xl border border-white/10 bg-black/30 text-gray-200 transition hover:bg-white/10 active:bg-white/20 disabled:opacity-50"
          title="Download as image"
          aria-label="Download Summary as image"
          disabled={exporting}
          onclick={(event) => {
            event.stopPropagation();
            downloadSummaryImage();
          }}
        >
          <DownloadIcon />
        </button>
        <button
          type="button"
          class="summary-action flex h-10 w-10 touch-manipulation items-center justify-center rounded-xl border border-white/10 bg-black/30 text-gray-200 transition hover:bg-white/10 active:bg-white/20 disabled:opacity-50"
          title="Share image"
          aria-label="Share Summary image"
          disabled={exporting}
          onclick={(event) => {
            event.stopPropagation();
            shareSummaryImage();
          }}
        >
          <ShareIcon />
        </button>
      </span>
    </div>

    <div class="flex justify-center">
      <JellyfinRewindLogo />
    </div>

    <div class="summary-grid">
      <div class="tile tile-hero">
        <span
          class="font-quicksand text-5xl font-bold leading-none text-[#00A4DC] drop-shadow-[0_2px_14px_rgba(0,164,220,0.3)] sm:text-6xl"
        >{showAsNumber(totalMinutes)}</span>
        <span class="mt-1.5 text-base font-medium text-gray-200 sm:text-lg">
          minutes listened in {displayYear}
        </span>
      </div>

      <div class="stat-row">
        <div class="tile tile-large items-center p-3 text-center sm:p-4">
          <h4 class="text-xs text-gray-300 sm:text-sm">Top Track</h4>
          <img
            id="summary-top-track-image"
            class="my-2 h-24 w-24 rounded-md object-cover sm:h-28 sm:w-28"
            alt=""
          />
          <span
            class="max-w-full truncate text-sm font-semibold text-[#00A4DC] font-quicksand sm:text-base"
          >{topTrack?.name}</span>
          <span class="max-w-full truncate text-xs text-gray-400 sm:text-sm">
            {formatArtists(topTrack?.artistsBaseInfo?.map((x) => x.name))}
          </span>
        </div>

        <div class="tile tile-large items-center p-3 text-center sm:p-4">
          <h4 class="text-xs text-gray-300 sm:text-sm">Top Artist</h4>
          <img
            id="summary-top-artist-image"
            class="my-2 h-24 w-24 rounded-md object-cover sm:h-28 sm:w-28"
            alt=""
          />
          <span
            class="mt-auto max-w-full truncate text-sm font-semibold text-[#00A4DC] font-quicksand sm:text-base"
          >{topArtist?.name}</span>
        </div>
      </div>

      <div class="stat-row">
        {#each numericStats as stat (stat.label)}
          <div
            class="tile tile-small items-center justify-center py-2 text-center sm:py-3"
          >
            <span
              class="font-quicksand text-xl font-semibold text-[#00A4DC] sm:text-2xl"
            >
              {stat.value}
            </span>
            <span class="text-[0.68rem] leading-tight text-gray-300 sm:text-xs">
              {stat.label}
            </span>
          </div>
        {/each}
      </div>

      {#if mediumStats.length}
        <div class="stat-row">
          {#each mediumStats as stat (stat.label)}
            <div
              class="tile tile-medium items-center justify-center px-3 py-2.5 text-center sm:py-3"
            >
              <span class="text-[0.68rem] leading-tight text-gray-300 sm:text-xs">
                {stat.label}
              </span>
              <span
                class="max-w-full truncate font-quicksand text-base font-semibold text-[#00A4DC] sm:text-lg"
                title={stat.value}
              >{stat.value}</span>
              {#if stat.sub}
                <span
                  class="max-w-full truncate text-[0.65rem] text-gray-400 sm:text-xs"
                >{stat.sub}</span>
              {/if}
            </div>
          {/each}
        </div>
      {/if}

      {#if extraFeatures().mostSuccessivePlays}
        <div
          class="tile tile-wide flex-row items-center gap-3 p-3 text-left sm:p-4"
        >
          <img
            id="summary-most-successive-streams-track-image"
            class="h-16 w-16 shrink-0 rounded-md object-cover sm:h-20 sm:w-20"
            alt=""
          />
          <div class="flex min-w-0 flex-col">
            <span class="text-xs text-gray-300 sm:text-sm">
              Most Successive Streams
            </span>
            <span
              class="truncate text-base font-semibold text-[#00A4DC] font-quicksand sm:text-lg"
            >{
              $rewindReport.jellyfinRewindReport.generalStats.mostSuccessivePlays
                ?.name
            }</span>
            <span class="truncate text-xs text-gray-400 sm:text-sm">
              {formatArtists(
                $rewindReport.jellyfinRewindReport.generalStats
                  .mostSuccessivePlays?.artists?.map((x) => x.name),
              )}
            </span>
          </div>
        </div>
      {/if}

      {#if extraFeatures().listeningActivityDifference}
        <div class="tile tile-wide p-3 sm:p-4">
          {#if             ($rewindReport.jellyfinRewindReport?.featureDelta
            ?.listeningActivityDifference?.totalPlays[informationSource] ??
            0) > 0}
            <div class="mb-2 text-center text-sm font-semibold sm:text-base">
              <span
                class="font-quicksand text-lg font-semibold text-[#00A4DC] sm:text-xl"
              >{
                showAsNumber(
                  Math.abs(
                    $rewindReport.jellyfinRewindReport?.featureDelta
                      ?.listeningActivityDifference?.totalPlays[
                        informationSource
                      ] ?? 0,
                  ).toFixed(0),
                )
              }</span>
              more streams than last year
            </div>
          {/if}
          <div
            class="flex flex-row flex-wrap justify-around gap-3 text-center text-xs sm:text-sm"
          >
            {#if             ($rewindReport.jellyfinRewindReport?.featureDelta
              ?.listeningActivityDifference?.uniquePlays.tracks ?? 0) >=
              0}
              <div>
                <span
                  class="font-quicksand text-lg font-semibold text-[#00A4DC] sm:text-xl"
                >{
                  showAsNumber(
                    Math.abs(
                      $rewindReport.jellyfinRewindReport
                        ?.featureDelta
                        ?.listeningActivityDifference?.uniquePlays
                        .tracks ?? 0,
                    ),
                  )
                }</span><br />more tracks
              </div>
            {/if}
            {#if             ($rewindReport.jellyfinRewindReport?.featureDelta
              ?.listeningActivityDifference?.uniquePlays.artists ??
              0) >= 0}
              <div>
                <span
                  class="font-quicksand text-lg font-semibold text-[#00A4DC] sm:text-xl"
                >{
                  showAsNumber(
                    Math.abs(
                      $rewindReport.jellyfinRewindReport
                        ?.featureDelta
                        ?.listeningActivityDifference?.uniquePlays
                        .artists ?? 0,
                    ),
                  )
                }</span><br />more artists
              </div>
            {/if}
            {#if             ($rewindReport.jellyfinRewindReport?.featureDelta
              ?.listeningActivityDifference?.uniquePlays.albums ??
              0) >= 0}
              <div>
                <span
                  class="font-quicksand text-lg font-semibold text-[#00A4DC] sm:text-xl"
                >{
                  showAsNumber(
                    Math.abs(
                      $rewindReport.jellyfinRewindReport
                        ?.featureDelta
                        ?.listeningActivityDifference?.uniquePlays
                        .albums ?? 0,
                    ),
                  )
                }</span><br />more albums
              </div>
            {/if}
          </div>
        </div>
      {/if}
    </div>
  </div>
</div>

<style lang="scss">
  .summary-action :global(svg) {
    width: 1.2rem;
    height: 1.2rem;
  }

  .summary-grid {
    display: flex;
    flex-direction: column;
    gap: 0.75rem;
  }

  .stat-row {
    display: flex;
    flex-wrap: wrap;
    align-items: stretch;
    gap: 0.75rem;
  }

  .tile {
    display: flex;
    flex-direction: column;
    min-width: 0;
    overflow: hidden;
    border: 2px solid rgba(255, 255, 255, 0.05);
    border-radius: 0.375rem;
    background: rgba(0, 0, 0, 0.22);
  }

  .tile-hero {
    align-items: center;
    padding: 0.25rem 0;
    border: none;
    border-radius: 0;
    background: transparent;
    text-align: center;
  }

  .tile-wide {
    width: 100%;
  }

  .stat-row > .tile-large,
  .stat-row > .tile-medium,
  .stat-row > .tile-small {
    flex: 1 1 calc(50% - 0.75rem);
  }

  @media (min-width: 640px) {
    .stat-row > .tile-small {
      flex-basis: calc(25% - 0.75rem);
    }
  }
</style>
