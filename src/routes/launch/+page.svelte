<script lang="ts">
  import { goto, preloadCode } from "$app/navigation";
  import RocketIcon from "$lib/components/icons/RocketIcon.svelte";
  import JellyfinRewindLogo from "$lib/components/JellyfinRewindLogo.svelte";
  import { rewindReport, year } from "$lib/globals";
  import jellyfin from "$lib/jellyfin";
  import { blurhashToDataURI } from "$lib/utility/jellyfin-helper";
  import { formatArtists, showAsNumber } from "$lib/utility/format";
  import { onMount } from "svelte";

  type DataSource = "playbackReport" | "jellyfin" | "average";

  let launching = false;

  $: report = $rewindReport?.jellyfinRewindReport;
  $: dataSource = (report?.playbackReportAvailable &&
      !report?.playbackReportDataMissing
    ? "playbackReport"
    : "jellyfin") as DataSource;
  $: topTrack = report?.tracks?.playCount?.[dataSource]?.[0] ??
    report?.tracks?.duration?.[dataSource]?.[0];
  $: topArtist = report?.artists?.playCount?.[dataSource]?.[0];
  $: totalMinutes = Math.round(
    report?.generalStats?.totalPlaybackDurationMinutes?.[dataSource] ?? 0,
  );
  $: displayYear = report?.year ?? year;
  $: userName = report?.user?.name ?? jellyfin.user?.name ?? "";
  $: totalMusicDays = report?.generalStats?.totalMusicDays ?? 0;
  $: uniqueTracks = report?.generalStats?.uniqueTracksPlayed ?? 0;
  $: uniqueArtists = report?.generalStats?.uniqueArtistsPlayed ?? 0;
  $: uniqueAlbums = report?.generalStats?.uniqueAlbumsPlayed ?? 0;
  $: topTrackSrc = blurhashSource(topTrack?.image?.blurhash) ||
    "/media/TrackPlaceholder-dark.png";
  $: topArtistSrc = blurhashSource(topArtist?.images?.primary?.blurhash) ||
    "/media/ArtistPlaceholder-dark.png";
  $: coverSrc = blurhashSource(
    topTrack?.image?.blurhash ?? topArtist?.images?.primary?.blurhash,
  );
  $: topTrackArtistLabel = formatArtists(
    topTrack?.artistsBaseInfo?.map((artist) => artist.name),
  );

  function blurhashSource(blurhash: string | undefined) {
    if (!blurhash) return "";
    try {
      return blurhashToDataURI(blurhash);
    } catch (error) {
      console.warn(`Couldn't render blurhash preview:`, error);
      return "";
    }
  }

  onMount(async () => {
    preloadCode("/rewind").catch((error) => {
      console.warn(`Failed to preload rewind page:`, error);
    });
    if (!$rewindReport) {
      await jellyfin.load();
      if (jellyfin.baseurl && jellyfin.user) {
        goto("/loading");
      } else {
        goto("/welcome");
      }
    }
  });

  async function launchRewind() {
    if (launching) return;
    launching = true;
    try {
      await document.documentElement.requestFullscreen?.();
    } catch (error) {
      console.warn(`Unable to enter fullscreen:`, error);
    }
    // Let the fullscreen viewport settle before mounting the rewind slides
    // and their animations.
    await new Promise<void>((resolve) => {
      requestAnimationFrame(() => requestAnimationFrame(() => resolve()));
    });
    await goto("/rewind");
  }
</script>

<div
  class="min-h-dvh w-full px-6 py-6 flex flex-col items-center justify-center text-center"
>
  <div class="mb-8">
    <JellyfinRewindLogo />
  </div>

  <div class="w-full flex flex-col items-center">
    <button
      type="button"
      class="launch-card group"
      aria-label={`Launch Jellyfin Rewind ${displayYear} in fullscreen`}
      onclick={launchRewind}
    >
      <span class="pointer-events-none absolute inset-0" aria-hidden="true">
        {#if coverSrc}
          <img
            src={coverSrc}
            alt=""
            class="h-full w-full scale-125 object-cover opacity-45 blur-2xl transition duration-700 group-hover:scale-110"
          />
        {/if}
        <span
          class="absolute inset-0 bg-gradient-to-b from-[#030b13]/35 via-[#030b13]/75 to-[#030b13]"
        ></span>
      </span>

      <span
        class="pointer-events-none relative z-10 flex h-full w-full select-none flex-col p-4 text-left text-gray-100"
        aria-hidden="true"
      >
        <span class="flex items-center gap-2.5">
          <span
            class="flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-full border-2 border-[#00A4DC]/70 bg-black/40 p-1.5"
          >
            <img
              src="/media/jellyfin-rewind-icon.png"
              alt=""
              class="h-full w-full object-contain"
            />
          </span>
          <span class="flex min-w-0 flex-col">
            <span class="truncate text-sm font-semibold text-white">
              {userName || "Jellyfin Rewind"}
            </span>
            <span class="text-[0.68rem] text-gray-400">
              Jellyfin Rewind {displayYear}
            </span>
          </span>
        </span>

        <span
          class="my-auto flex w-full flex-col items-center gap-2.5 pt-3 text-center"
        >
          <span class="flex flex-col items-center">
            <span
              class="font-quicksand text-[2.6rem] font-bold leading-none text-[#00A4DC] drop-shadow-[0_2px_14px_rgba(0,164,220,0.3)]"
            >{showAsNumber(totalMinutes)}</span>
            <span class="mt-1 text-sm font-medium text-gray-200">
              minutes listened in {displayYear}
            </span>
          </span>

          <span class="grid w-full grid-cols-2 gap-1.5">
            <span
              class="flex flex-col items-center overflow-hidden rounded-md border-2 border-white/5 bg-black/25 p-2"
            >
              <span class="text-[0.65rem] text-gray-300">Top Track</span>
              <img
                src={topTrackSrc}
                alt=""
                class="my-1.5 h-20 w-20 rounded-md object-cover"
              />
              <span
                class="max-w-full truncate text-xs font-semibold text-[#00A4DC] font-quicksand"
              >{topTrack?.name ?? "—"}</span>
              <span class="max-w-full truncate text-[0.62rem] text-gray-400">
                {topTrackArtistLabel}
              </span>
            </span>
            <span
              class="flex flex-col items-center overflow-hidden rounded-md border-2 border-white/5 bg-black/25 p-2"
            >
              <span class="text-[0.65rem] text-gray-300">Top Artist</span>
              <img
                src={topArtistSrc}
                alt=""
                class="my-1.5 h-20 w-20 rounded-md object-cover"
              />
              <span
                class="mt-auto max-w-full truncate text-xs font-semibold text-[#00A4DC] font-quicksand"
              >{topArtist?.name ?? "—"}</span>
            </span>
          </span>

          <span class="grid w-full grid-cols-4 gap-1">
            <span
              class="flex flex-col items-center rounded-md border-2 border-white/5 bg-black/20 py-1.5"
            >
              <span
                class="font-quicksand text-base font-semibold text-[#00A4DC]"
              >{showAsNumber(totalMusicDays)}</span>
              <span class="text-[0.56rem] leading-tight text-gray-300"
                >days</span>
            </span>
            <span
              class="flex flex-col items-center rounded-md border-2 border-white/5 bg-black/20 py-1.5"
            >
              <span
                class="font-quicksand text-base font-semibold text-[#00A4DC]"
              >{showAsNumber(uniqueTracks)}</span>
              <span class="text-[0.56rem] leading-tight text-gray-300">
                tracks
              </span>
            </span>
            <span
              class="flex flex-col items-center rounded-md border-2 border-white/5 bg-black/20 py-1.5"
            >
              <span
                class="font-quicksand text-base font-semibold text-[#00A4DC]"
              >{showAsNumber(uniqueArtists)}</span>
              <span class="text-[0.56rem] leading-tight text-gray-300">
                artists
              </span>
            </span>
            <span
              class="flex flex-col items-center rounded-md border-2 border-white/5 bg-black/20 py-1.5"
            >
              <span
                class="font-quicksand text-base font-semibold text-[#00A4DC]"
              >{showAsNumber(uniqueAlbums)}</span>
              <span class="text-[0.56rem] leading-tight text-gray-300">
                albums
              </span>
            </span>
          </span>
        </span>

        <span
          class="mt-3 flex items-center justify-between gap-3 rounded-2xl bg-[#00A4DC] px-4 py-2.5 text-white shadow-[0_8px_25px_rgba(0,164,220,0.3)] transition duration-300 group-hover:brightness-110 group-active:brightness-95"
        >
          <span class="text-base font-semibold">Tap to launch</span>
          <span
            class="launch-hint flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-white/15"
          >
            <RocketIcon />
          </span>
        </span>
      </span>
    </button>
  </div>

  <p class="mt-5 text-xs font-medium text-gray-500">
    Tap the card to open your Rewind in fullscreen
  </p>
</div>

<style lang="scss">
  .launch-card {
    position: relative;
    display: block;
    width: min(86vw, 360px);
    aspect-ratio: 9 / 15;
    padding: 0;
    overflow: hidden;
    border: 2px solid rgba(255, 255, 255, 0.08);
    border-radius: 2rem;
    background: #07121c;
    text-align: left;
    cursor: pointer;
    touch-action: manipulation;
    user-select: none;
    box-shadow: 0 22px 55px rgba(0, 0, 0, 0.45);
    transition:
      transform 260ms cubic-bezier(0.22, 1, 0.36, 1),
      box-shadow 260ms ease,
      border-color 260ms ease;
  }

  .launch-card:hover,
  .launch-card:focus-visible {
    transform: translateY(-6px) scale(1.015);
    border-color: rgba(0, 164, 220, 0.55);
    box-shadow:
      0 30px 70px rgba(0, 0, 0, 0.55),
      0 0 42px rgba(0, 164, 220, 0.22);
  }

  .launch-card:active {
    transform: translateY(-1px) scale(0.985);
  }

  .launch-card:focus-visible {
    outline: 3px solid rgba(0, 164, 220, 0.65);
    outline-offset: 4px;
  }

  .launch-hint {
    animation: launch-hint 2.4s ease-in-out infinite;
  }

  @keyframes launch-hint {
    0%,
    100% {
      transform: translateX(0);
    }
    50% {
      transform: translateX(0.2rem);
    }
  }

  @media (prefers-reduced-motion: reduce) {
    .launch-card {
      transition: none;
    }

    .launch-hint {
      animation: none;
    }
  }
</style>
