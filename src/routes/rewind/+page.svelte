<script lang="ts">
  import { goto } from "$app/navigation";
  import { isAccuracyDisclaimerOpen, rewindReport, year } from "$lib/globals";
  import {
    type FeatureEvents,
    type FeatureProps,
    InformationSource,
  } from "$lib/types";
  import { type Component, onMount } from "svelte";
  import RewindSidebar from "$lib/components/RewindSidebar.svelte";
  import TotalPlaytime from "./features/TotalPlaytime.svelte";
  import TopTrack from "./features/TopTrack.svelte";
  import TopTracks from "./features/TopTracks.svelte";
  import DaysListened from "./features/DaysListened.svelte";
  import TopArtist from "./features/TopArtist.svelte";
  import TopArtists from "./features/TopArtists.svelte";
  import LibraryStats from "./features/LibraryStats.svelte";
  import TopAlbum from "./features/TopAlbum.svelte";
  import TopAlbums from "./features/TopAlbums.svelte";
  import TopGenres from "./features/TopGenres.svelte";
  import LeastSkipped from "./features/LeastSkipped.svelte";
  import MostSkipped from "./features/MostSkipped.svelte";
  import Summary from "./features/Summary.svelte";
  import Outro from "./features/Outro.svelte";
  import Intro from "./features/Intro.svelte";
  import FeatureDelta from "./features/FeatureDelta.svelte";
  import ForgottenFavorites from "./features/ForgottenFavorites.svelte";
  import { loadAudio } from "$lib/utility/jellyfin-helper";
  import JellyfinSourceDisclaimer from "./features/JellyfinSourceDisclaimer.svelte";
  import MuteVolumeIcon from "$lib/components/icons/MuteVolumeIcon.svelte";
  import OnVolumeIcon from "$lib/components/icons/OnVolumeIcon.svelte";
  import CloseIcon from "$lib/components/icons/CloseIcon.svelte";
  import { getForgottenFavoritesSource } from "$lib/utility/other";
  import { reset } from "$lib/jellyfin/queries/local/processing/functions";

  if (!$rewindReport?.jellyfinRewindReport) {
    console.warn(`No $rewindReport found, redirecting to /welcome...`);
    goto("/welcome");
  }

  let optimalDataSource: InformationSource = $derived.by(() => {
    if ($rewindReport?.jellyfinRewindReport?.playbackReportAvailable) {
      if (!$rewindReport?.jellyfinRewindReport?.playbackReportDataMissing) {
        if ($rewindReport?.jellyfinRewindReport?.playbackReportComplete) {
          return InformationSource.PLAYBACK_REPORTING;
        } else {
          return InformationSource.AVERAGE;
        }
      } else {
        return InformationSource.JELLYFIN;
      }
    } else {
      return InformationSource.JELLYFIN;
    }
  });
  // svelte-ignore state_referenced_locally
  console.log(`optimalDataSource:`, optimalDataSource);

  let informationSource: FeatureProps["informationSource"] =
    // svelte-ignore state_referenced_locally
    $state(optimalDataSource);
  console.log(`informationSource:`, informationSource);

  let rankingMetric: FeatureProps["rankingMetric"] = $state("playCount");

  // forgotten favorites prefer Playback Reporting data over the averaged source
  const forgottenFavoritesSource = $derived(
    getForgottenFavoritesSource($rewindReport?.jellyfinRewindReport),
  );

  let extraFeatures: FeatureProps["extraFeatures"] = $derived(() => {
    if (!$rewindReport?.jellyfinRewindReport) {
      return {
        fullReport: false,
        totalPlaytimeGraph: false,
        leastSkippedTracks: false,
        mostSkippedTracks: false,
        totalMusicDays: false,
        mostSuccessivePlays: false,
        listeningActivityDifference: false,
      };
    }
    return {
      //@ts-ignore: compatibility with the full report
      fullReport: $rewindReport?.jellyfinRewindReport?.type === `full`,
      totalPlaytimeGraph:
        $rewindReport?.jellyfinRewindReport?.playbackReportAvailable &&
        !$rewindReport?.jellyfinRewindReport?.playbackReportDataMissing,
      leastSkippedTracks:
        $rewindReport?.jellyfinRewindReport?.playbackReportAvailable &&
        !$rewindReport?.jellyfinRewindReport?.playbackReportDataMissing,
      mostSkippedTracks:
        $rewindReport?.jellyfinRewindReport?.playbackReportAvailable &&
        !$rewindReport?.jellyfinRewindReport?.playbackReportDataMissing,
      totalMusicDays:
        $rewindReport?.jellyfinRewindReport?.playbackReportAvailable &&
        !$rewindReport?.jellyfinRewindReport?.playbackReportDataMissing,
      mostSuccessivePlays: !!$rewindReport?.jellyfinRewindReport
        ?.generalStats.mostSuccessivePlays,
      listeningActivityDifference: !!$rewindReport?.jellyfinRewindReport
        ?.featureDelta,
    };
  });

  let currentFeatureIndex = $state(0);
  let features: () => {
    component: Component<FeatureProps, FeatureEvents>;
    label: string;
    skip?: boolean;
  }[] = () => [
    {
      component: Intro,
      label: "Intro",
    },
    {
      component: JellyfinSourceDisclaimer,
      label: "Data Source",
      skip: informationSource !== InformationSource.JELLYFIN,
    },
    {
      component: TotalPlaytime,
      label: "Total Playtime",
    },
    {
      component: TopTrack,
      label: "Top Track",
    },
    {
      component: TopTracks,
      label: "Top Tracks",
    },
    {
      component: DaysListened,
      label: "Days Listened",
    },
    {
      component: TopArtist,
      label: "Top Artist",
    },
    {
      component: TopArtists,
      label: "Top Artists",
    },
    {
      component: LibraryStats,
      label: "Library Stats",
    },
    {
      component: TopAlbum,
      label: "Top Album",
    },
    {
      component: TopAlbums,
      label: "Top Albums",
    },
    {
      component: FeatureDelta,
      label: "Listening Habits",
    },
    {
      skip: !$rewindReport?.jellyfinRewindReport?.tracks
        ?.forgottenFavoriteTracks[forgottenFavoritesSource]?.length,
      component: ForgottenFavorites,
      label: "Forgotten Favorites",
    },
    {
      component: TopGenres,
      label: "Top Genres",
    },
    {
      skip: !extraFeatures().leastSkippedTracks ||
        !$rewindReport?.jellyfinRewindReport?.tracks?.leastSkipped[
          informationSource
        ]?.length,
      component: LeastSkipped,
      label: "Least Skipped",
    },
    {
      component: MostSkipped,
      label: "Most Skipped",
    },
    //TODO most successive streams
    {
      component: Summary,
      label: "Summary",
    },
    {
      component: Outro,
      label: "Outro",
    },
  ];

  const visibleFeatures = $derived(
    features()
      .map((feature, index) => ({ index, feature }))
      .filter(({ feature }) => !feature.skip)
      .map(({ index, feature }) => ({ index, label: feature.label })),
  );

  const WHEEL_THRESHOLD = 20;
  const WHEEL_IDLE_MS = 120;
  let wheelDelta = 0;
  let wheelLocked = false;
  let wheelIdleTimer: ReturnType<typeof setTimeout> | undefined;

  let suppressClickUntil = 0;

  // Touch gesture handling
  const SWIPE_THRESHOLD = 50; // minimum distance for a swipe
  const SWIPE_DIRECTION_THRESHOLD = 10; // movement needed to lock the gesture axis
  const SWIPE_MAX_HORIZONTAL_DRIFT = 100; // maximum horizontal movement allowed

  type GestureState = "pending" | "swiping" | "scrolling";
  let activeTouchId: number | null = null;
  let gestureState: GestureState = "pending";
  let touchStartY = 0;
  let touchStartX = 0;

  function canScrollInDirection(
    target: EventTarget | null,
    direction: number,
  ): boolean {
    let element = target instanceof Element
      ? (target as HTMLElement)
      : null;
    while (
      element &&
      element !== document.body &&
      element !== document.documentElement
    ) {
      const style = getComputedStyle(element);
      if (
        /(auto|scroll)/.test(style.overflowY) &&
        element.scrollHeight > element.clientHeight
      ) {
        if (direction > 0) {
          if (
            element.scrollTop + element.clientHeight <
              element.scrollHeight - 1
          ) {
            return true;
          }
        } else if (direction < 0 && element.scrollTop > 0) {
          return true;
        }
      }
      element = element.parentElement;
    }
    return false;
  }

  function resetTouchGesture() {
    activeTouchId = null;
    gestureState = "pending";
  }

  function handleTouchStart(event: TouchEvent) {
    if (event.touches.length !== 1) {
      resetTouchGesture();
      return;
    }
    const touch = event.touches[0];
    activeTouchId = touch.identifier;
    touchStartX = touch.clientX;
    touchStartY = touch.clientY;
    gestureState = "pending";
  }

  function handleTouchMove(event: TouchEvent) {
    if (activeTouchId === null) return;
    if (event.touches.length !== 1) {
      gestureState = "scrolling";
      return;
    }
    const touch = Array.from(event.touches).find(
      (t) => t.identifier === activeTouchId,
    );
    if (!touch) return;

    const deltaX = touch.clientX - touchStartX;
    const deltaY = touch.clientY - touchStartY;

    if (gestureState === "pending") {
      if (
        Math.max(Math.abs(deltaX), Math.abs(deltaY)) <
          SWIPE_DIRECTION_THRESHOLD
      ) {
        return;
      }
      if (Math.abs(deltaY) > Math.abs(deltaX)) {
        // Swiping up scrolls the content down and vice versa
        if (canScrollInDirection(event.target, -deltaY)) {
          gestureState = "scrolling";
          return;
        }
        gestureState = "swiping";
      } else {
        gestureState = "scrolling";
        return;
      }
    }

    if (gestureState === "swiping") {
      event.preventDefault();
    }
  }

  function handleTouchEnd(event: TouchEvent) {
    if (activeTouchId === null) return;
    const touch = Array.from(event.changedTouches).find(
      (t) => t.identifier === activeTouchId,
    );
    if (!touch) return;

    const state = gestureState;
    const deltaY = touch.clientY - touchStartY;
    const deltaX = Math.abs(touch.clientX - touchStartX);
    resetTouchGesture();

    if (state === "scrolling" || event.touches.length > 0) return;

    if (
      Math.abs(deltaY) > SWIPE_THRESHOLD &&
      deltaX < SWIPE_MAX_HORIZONTAL_DRIFT
    ) {
      suppressClickUntil = Date.now() + 500;
      if (deltaY < 0) {
        // Swiped up - go to next feature
        nextFeature();
      } else {
        // Swiped down - go to previous feature
        prevFeature();
      }
    }
  }

  function handleTouchCancel() {
    resetTouchGesture();
  }

  function handleClick(event: MouseEvent) {
    if (Date.now() < suppressClickUntil) return;
    if (
      event.target instanceof Element &&
      event.target.closest(
        "button, a, input, textarea, select, label, [role='button'], [data-sidebar]",
      )
    ) {
      return;
    }
    if (event.clientY < window.innerHeight / 3) {
      prevFeature();
    } else {
      nextFeature();
    }
  }

  function resetWheelGesture() {
    wheelDelta = 0;
    wheelLocked = false;
  }

  function handleWheel(event: WheelEvent) {
    if (event.ctrlKey) return;
    if (
      event.deltaY === 0 ||
      Math.abs(event.deltaY) <= Math.abs(event.deltaX)
    ) {
      return;
    }

    clearTimeout(wheelIdleTimer);
    wheelIdleTimer = setTimeout(resetWheelGesture, WHEEL_IDLE_MS);

    if (canScrollInDirection(event.target, event.deltaY)) {
      wheelDelta = 0;
      return;
    }

    if (wheelLocked) return;

    wheelDelta += event.deltaY;
    if (Math.abs(wheelDelta) < WHEEL_THRESHOLD) return;

    const direction = wheelDelta;
    wheelDelta = 0;
    wheelLocked = true;

    if (direction > 0) {
      nextFeature();
    } else {
      prevFeature();
    }
  }

  const NEXT_FEATURE_KEYS = ["ArrowRight", "ArrowDown"];
  const PREVIOUS_FEATURE_KEYS = ["ArrowLeft", "ArrowUp"];

  function handleKeydown(event: KeyboardEvent) {
    if (event.defaultPrevented || event.repeat) return;
    if (event.ctrlKey || event.metaKey || event.altKey) return;
    if ($isAccuracyDisclaimerOpen) return;
    const target = event.target as HTMLElement | null;
    if (
      target?.isContentEditable ||
      /^(input|textarea|select)$/i.test(target?.tagName ?? "")
    ) {
      return;
    }
    if (NEXT_FEATURE_KEYS.includes(event.key)) {
      event.preventDefault();
      nextFeature();
    } else if (PREVIOUS_FEATURE_KEYS.includes(event.key)) {
      event.preventDefault();
      prevFeature();
    }
  }

  let featureInstances: Record<number, FeatureEvents> = {};
  let ignoreScrollEventsUntil = 0;

  function scrollToActive() {
    const element = document.getElementById(
      `feature-${currentFeatureIndex}`,
    );
    const content = element?.closest(".content");
    if (!element || !content) return;
    // Measure relative to the page container: while a page transition is
    // still animating out, the previous page above us would skew the offset.
    const offset = element.getBoundingClientRect().top -
      content.getBoundingClientRect().top;
    window.scrollTo({
      top: offset,
      behavior: "smooth",
    });
    // Smooth scrolling emits scroll events until it finishes; ignore them so
    // the animation isn't restarted on every frame.
    ignoreScrollEventsUntil = Date.now() + 1000;
  }

  function handleWindowScroll() {
    if (Date.now() < ignoreScrollEventsUntil) return;
    scrollToActive();
  }

  function nextFeature() {
    const oldPage = currentFeatureIndex;
    if (currentFeatureIndex < features().length - 1) {
      if (features()[currentFeatureIndex + 1].skip) {
        if (currentFeatureIndex + 2 < features().length) {
          currentFeatureIndex += 2;
        } else {
          // nop
        }
      } else {
        currentFeatureIndex += 1;
      }
    }
    featureInstances[currentFeatureIndex]?.onEnter?.();
    featureInstances[oldPage]?.onExit?.();
    scrollToActive();
  }
  function prevFeature() {
    const oldPage = currentFeatureIndex;
    if (currentFeatureIndex > 0) {
      if (features()[currentFeatureIndex - 1].skip) {
        if (currentFeatureIndex - 2 >= 0) {
          currentFeatureIndex -= 2;
        } else {
          // nop
        }
      } else {
        currentFeatureIndex -= 1;
      }
    }
    featureInstances[currentFeatureIndex]?.onEnter?.();
    featureInstances[oldPage]?.onExit?.();
    scrollToActive();
  }

  function goToFeature(index: number) {
    if (index === currentFeatureIndex) return;
    const oldPage = currentFeatureIndex;
    currentFeatureIndex = index;
    featureInstances[currentFeatureIndex]?.onEnter?.();
    featureInstances[oldPage]?.onExit?.();
    scrollToActive();
  }

  async function closeRewind() {
    pausePlayback();
    await reset();
    goto("/welcome");
  }

  // fade between two tracks over 1000ms
  async function fadeToNextTrack(trackInfo: { id: any }) {
    const player1: HTMLAudioElement | null = document.querySelector(
      `#audio-player-1`,
    );
    const player2: HTMLAudioElement | null = document.querySelector(
      `#audio-player-2`,
    );
    console.log(`player1:`, player1);
    console.log(`player2:`, player2);

    if (!player1 || !player2) {
      return;
    }

    // mark the currently active player as inactive, and the other as active
    let activePlayer, inactivePlayer;
    if (player1.paused) {
      activePlayer = player2;
      inactivePlayer = player1;
    } else {
      activePlayer = player1;
      inactivePlayer = player2;
    }
    activePlayer.setAttribute(`data-active`, `false`);
    inactivePlayer.setAttribute(`data-active`, `true`);
    await loadAudio(inactivePlayer, trackInfo);

    // While unfocused, only queue the track; regaining focus starts it.
    if (!soundMuted && !pausedForFocusLoss) {
      const generation = ++fadeGeneration;
      inactivePlayer.volume = 0;
      activePlayer.volume = 1;
      // play() rejects if playback is paused before it starts
      inactivePlayer.play().catch(() => {});
      inactivePlayer.volume = 0;

      // I hate Safari

      const fadePerStep = 0.05;
      const fadeDuration = 1000;
      const fadeStepsOut = Array(1 / fadePerStep)
        .fill(1)
        .map((_, i) => Number((1 - i * fadePerStep).toFixed(2)));
      const fadeStepsIn = Array(1 / fadePerStep)
        .fill(1)
        .map((_, i) => Number((i * fadePerStep).toFixed(2)));
      fadeStepsIn.unshift(0, 0, 0, 0, 0, 0, 0, 0, 0, 0);

      const doFade = (stepIndex: number) => () => {
        if (generation !== fadeGeneration) return;
        try {
          inactivePlayer.volume = fadeStepsIn[stepIndex];
          activePlayer.volume = fadeStepsOut[stepIndex] || 0;
          if (stepIndex === fadeStepsIn.length - 1) {
            // stop the active player
            activePlayer.pause();
            activePlayer.currentTime = 0;
            //!!! don't reset currentTime, otherwise the track will start from the beginning when resuming playback
          } else {
            setTimeout(
              doFade(stepIndex + 1),
              fadeDuration / fadeStepsIn.length,
            );
          }
        } catch (err) {
          console.error(`Error while fading tracks:`, err);
          inactivePlayer.volume = 1;
          activePlayer.volume = 0;
          activePlayer.pause();
        }
      };

      // fade
      doFade(0)();
    }
  }

  // Bumped by every fade so that a newer fade cancels the pending steps of an
  // older one (e.g. quickly leaving and returning to the window).
  let fadeGeneration = 0;

  // fade both tracks out over 1000ms
  function pausePlayback() {
    const player1: HTMLAudioElement | null = document.querySelector(
      `#audio-player-1`,
    );
    const player2: HTMLAudioElement | null = document.querySelector(
      `#audio-player-2`,
    );
    console.log(`player1:`, player1);
    console.log(`player2:`, player2);

    if (!player1 || !player2) {
      return;
    }

    // mark the currently active player for later
    let activePlayer, inactivePlayer;
    if (player1.paused) {
      activePlayer = player2;
      inactivePlayer = player1;
    } else {
      activePlayer = player1;
      inactivePlayer = player2;
    }
    // fadeToNextTrack already marks the incoming player; during a crossfade
    // both players are playing, so don't overwrite that mark with a guess.
    if (
      player1.getAttribute(`data-active`) !== `true` &&
      player2.getAttribute(`data-active`) !== `true`
    ) {
      activePlayer.setAttribute(`data-active`, `true`);
      inactivePlayer.setAttribute(`data-active`, `false`);
    }

    const generation = ++fadeGeneration;

    // Background tabs throttle timers, which would drag the fade out for
    // seconds, so stop right away when the page is hidden.
    if (document.hidden) {
      player1.pause();
      player2.pause();
      return;
    }

    player1.volume = 1;
    player2.volume = 1;

    const fadePerStep = 0.05;
    const fadeDuration = 750;
    const fadeSteps = Array(1 / fadePerStep)
      .fill(1)
      .map((_, i) => Number((1 - i * fadePerStep).toFixed(2)));

    const doFade = (stepIndex: number) => () => {
      if (generation !== fadeGeneration) return;
      try {
        player1.volume = fadeSteps[stepIndex];
        player2.volume = fadeSteps[stepIndex];
        if (stepIndex === fadeSteps.length - 1) {
          // stop the active player
          player1.pause();
          player2.pause();
          //!!! don't reset currentTime, otherwise the track will start from the beginning when resuming playback
        } else {
          setTimeout(
            doFade(stepIndex + 1),
            fadeDuration / fadeSteps.length,
          );
        }
      } catch (err) {
        console.error(`Error while fading tracks:`, err);
        player1.volume = 0;
        player2.volume = 0;
        player1.pause();
        player2.pause();
      }
    };

    // fade
    doFade(0)();
  }

  // uses the tag data to determine the previously active player and resumes playback by fading it in
  function resumePlayback() {
    const player1: HTMLAudioElement | null = document.querySelector(
      `#audio-player-1`,
    );
    const player2: HTMLAudioElement | null = document.querySelector(
      `#audio-player-2`,
    );
    console.log(`player1:`, player1);
    console.log(`player2:`, player2);

    if (!player1 || !player2) {
      return;
    }

    let activePlayer;
    if (player1.getAttribute(`data-active`) === `true`) {
      activePlayer = player1;
    } else {
      activePlayer = player2;
    }

    const generation = ++fadeGeneration;
    activePlayer.volume = 0;
    activePlayer.play().catch(() => {});

    const fadePerStep = 0.05;
    const fadeDuration = 750;
    const fadeSteps = Array(1 / fadePerStep)
      .fill(1)
      .map((_, i) => Number((i * fadePerStep).toFixed(2)));

    const doFade = (stepIndex: number) => () => {
      if (generation !== fadeGeneration) return;
      try {
        activePlayer.volume = fadeSteps[stepIndex];

        if (stepIndex !== fadeSteps.length - 1) {
          setTimeout(
            doFade(stepIndex + 1),
            fadeDuration / fadeSteps.length,
          );
        }
      } catch (err) {
        console.error(`Error while fading tracks:`, err);
        activePlayer.volume = 1;
      }
    };

    // fade
    doFade(0)();
  }

  const SOUND_MUTED_STORAGE_KEY = "soundMuted";

  function readSoundMuted() {
    try {
      return localStorage.getItem(SOUND_MUTED_STORAGE_KEY) === "true";
    } catch {
      // no localStorage while prerendering
      return false;
    }
  }

  let soundMuted = $state(readSoundMuted());

  let pausedForFocusLoss = false;

  function handleFocusLost() {
    scrollToActive();
    if (pausedForFocusLoss) return;
    pausedForFocusLoss = true;
    if (!soundMuted) pausePlayback();
  }

  function handleFocusRegained() {
    scrollToActive();
    if (!pausedForFocusLoss || document.hidden || !document.hasFocus()) return;
    pausedForFocusLoss = false;
    if (!soundMuted) resumePlayback();
  }

  function handleVisibilityChange() {
    if (document.hidden) {
      handleFocusLost();
    } else {
      handleFocusRegained();
    }
  }

  $effect(() => {
    try {
      localStorage.setItem(SOUND_MUTED_STORAGE_KEY, String(soundMuted));
    } catch {
      // ignore if storage is unavailable
    }
  });

  onMount(() => {
    const root = document.documentElement;
    root.classList.add("hideScrollbar", "disableOverscroll");
    // Browsers treat document-level touchmove listeners as passive by default,
    // so register explicitly as non-passive to allow preventDefault. Wheel
    // listeners on the root are passive by default too, which lets the browser
    // scroll before the handler sees the current scroll position.
    document.addEventListener("touchmove", handleTouchMove, { passive: false });
    document.addEventListener("wheel", handleWheel, { passive: false });
    return () => {
      document.removeEventListener("touchmove", handleTouchMove);
      document.removeEventListener("wheel", handleWheel);
      clearTimeout(wheelIdleTimer);
      root.classList.remove("hideScrollbar", "disableOverscroll");
      if (document.fullscreenElement) {
        document.exitFullscreen?.().catch(() => {});
      }
    };
  });
</script>

<svelte:document
  on:click={handleClick}
  on:touchstart={handleTouchStart}
  on:touchend={handleTouchEnd}
  on:touchcancel={handleTouchCancel}
  on:fullscreenchange={scrollToActive}
  on:visibilitychange={handleVisibilityChange}
/>
<svelte:window
  on:resize={scrollToActive}
  on:focus={handleFocusRegained}
  on:blur={handleFocusLost}
  on:scroll={handleWindowScroll}
  on:keydown={handleKeydown}
/>

{#snippet renderFeature(
  index: number,
  Feature: Component<FeatureProps, FeatureEvents>,
)}
  <div
    class="relative h-dvh overflow-x-hidden overflow-y-auto overscroll-contain hideScrollbar"
    id="feature-{index}"
  >
    <Feature
      bind:this={featureInstances[index]}
      {informationSource}
      {rankingMetric}
      {extraFeatures}
      onNextFeature={() => {
        nextFeature();
      }}
      onPreviousFeature={() => {
        prevFeature();
      }}
      {fadeToNextTrack}
      {pausePlayback}
      {resumePlayback}
    />
  </div>
{/snippet}

<div>
  {#each features() as feat, index}
    {#if !feat.skip}
      {@render renderFeature(index, feat.component)}
    {/if}
  {/each}
</div>

<RewindSidebar
  label={`Rewind ${$rewindReport?.jellyfinRewindReport?.year ?? year}`}
  features={visibleFeatures}
  currentIndex={currentFeatureIndex}
  onSelect={goToFeature}
/>

<audio id="audio-player-1" loop></audio>
<audio id="audio-player-2" loop></audio>

<div class="fixed top-0 right-0 z-10 px-4 py-3">
  <div id="volumeToggle">
    <!-- svelte-ignore event_directive_deprecated -->
    <button
      class="p-2 z-[150] flex items-center justify-center rounded-xl touch-manipulation active:bg-white/10"
      on:click|stopPropagation={() => {
        soundMuted ? resumePlayback() : pausePlayback();
        soundMuted = !soundMuted;
      }}
      type="button"
    >
      {#if soundMuted}
        <MuteVolumeIcon />
      {:else}
        <OnVolumeIcon />
      {/if}
    </button>
  </div>
</div>
<div class="fixed top-0 left-0 z-10 px-4 py-3">
  <div id="closeRewind">
    <!-- svelte-ignore event_directive_deprecated -->
    <button
      class="p-2 z-[150] flex items-center justify-center rounded-xl text-white touch-manipulation active:bg-white/10"
      on:click|stopPropagation={closeRewind}
      title="Close rewind"
      type="button"
    >
      <CloseIcon />
    </button>
  </div>
</div>

<style lang="scss">
  .volumeBox {
    position: fixed;
    bottom: 0;
    width: 100%;
    display: flex;
    justify-content: center;
    translate: 0 25%;
    opacity: 0.5;
    transition: 250ms ease-out;
    &:hover {
      translate: 0 -10%;
      opacity: 1;
    }
    div {
      background-color: rgba(255, 255, 255, 0.2);
      backdrop-filter: blur(60px);
      padding-right: 1.7rem;
      padding-left: 1.7rem;
      padding-top: 0.8rem;
      padding-bottom: 0.5rem;
      border-top-left-radius: 1.5rem;
      border-top-right-radius: 1.5rem;
      border-bottom-left-radius: 0.5rem;
      border-bottom-right-radius: 0.5rem;
      display: flex;
      align-items: center;
      column-gap: 1rem;
      input {
        $accent: rgb(241, 181, 57);
        accent-color: $accent;
        padding: 0;
      }
    }
  }
</style>
