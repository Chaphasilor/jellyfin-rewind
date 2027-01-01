<script lang="ts">
  import { rewindReport } from "$lib/globals";
  import { onMount } from "svelte";
  import type { FeatureProps } from "$lib/types";
  import { showAsNumber } from "$lib/utility/format";
  import Unavailable from "$lib/components/Unavailable.svelte";
  import UnavailableReasonOldReport from "$lib/components/UnavailableReasonOldReport.svelte";

  const { informationSource, rankingMetric, extraFeatures }: FeatureProps =
    $props();

  // svelte-ignore non_reactive_update
  let unavailableOverlay: Unavailable;

  export function onEnter() {}
  export function onExit() {
    unavailableOverlay?.closeModal();
  }

  onMount(() => {});
</script>

<div class="slide">
  <h2 class="slide-title">Your Listening Habits</h2>
  <h3 class="slide-copy font-medium">...compared to last year!</h3>

  <div class="mt-[clamp(0.75rem,4dvh,3rem)] w-full px-4 flex flex-col items-center gap-1 text-sm sm:text-base">
    <div class="font-semibold text-[clamp(0.9rem,2.4dvh,1.25rem)]">
      This year, you listened to <span
        class="font-semibold text-sky-500 font-quicksand text-[clamp(1.2rem,4dvh,1.9rem)]"
      >{
        extraFeatures().listeningActivityDifference
          ? showAsNumber(
            Math.abs(
              $rewindReport.jellyfinRewindReport?.featureDelta
                ?.listeningActivityDifference?.totalPlaytime[
                  informationSource
                ] ?? 0,
            ).toFixed(0),
          )
          : `???`
      }</span>
      {
        !extraFeatures().listeningActivityDifference ||
            ($rewindReport.jellyfinRewindReport?.featureDelta
                ?.listeningActivityDifference
                ?.totalPlaytime[informationSource] ?? 0) >= 0
          ? `more`
          : `less`
      } minutes than in {
        $rewindReport.jellyfinRewindReport
          ?.featureDelta?.year ??
          $rewindReport.jellyfinRewindReport?.year - 1
      }.
    </div>
  </div>

  <div class="slide-scroll mt-[clamp(0.75rem,4dvh,4rem)] w-full px-4 flex flex-col items-center gap-1">
    <span class="font-semibold text-[clamp(0.9rem,2.4dvh,1.25rem)] mb-1">You listened to</span>
    <div>
      <span class="font-semibold text-[clamp(0.9rem,2.4dvh,1.25rem)]"><span
          class="text-sky-500 font-quicksand text-[clamp(1.2rem,4dvh,1.9rem)]"
        >{
          extraFeatures().listeningActivityDifference
            ? showAsNumber(
              Math.abs(
                $rewindReport.jellyfinRewindReport?.featureDelta
                  ?.listeningActivityDifference?.uniquePlays.tracks ??
                  0,
              ),
            )
            : `???`
        }</span>
        {
          !extraFeatures().listeningActivityDifference ||
              ($rewindReport.jellyfinRewindReport?.featureDelta
                  ?.listeningActivityDifference?.uniquePlays.tracks ??
                  0) >= 0
            ? `more`
            : `less`
        } unique tracks.</span>
    </div>
    <div>
      <span class="font-semibold text-[clamp(0.9rem,2.4dvh,1.25rem)]"><span
          class="text-sky-500 font-quicksand text-[clamp(1.2rem,4dvh,1.9rem)]"
        >{
          extraFeatures().listeningActivityDifference
            ? showAsNumber(
              Math.abs(
                $rewindReport.jellyfinRewindReport?.featureDelta
                  ?.listeningActivityDifference?.uniquePlays
                  .artists ?? 0,
              ),
            )
            : `???`
        }</span>
        {
          !extraFeatures().listeningActivityDifference ||
              ($rewindReport.jellyfinRewindReport?.featureDelta
                  ?.listeningActivityDifference?.uniquePlays
                  .artists ?? 0) >= 0
            ? `more`
            : `less`
        } unique artists.</span>
    </div>
    <div>
      <span class="font-semibold text-[clamp(0.9rem,2.4dvh,1.25rem)]"><span
          class="text-sky-500 font-quicksand text-[clamp(1.2rem,4dvh,1.9rem)]"
        >{
          extraFeatures().listeningActivityDifference
            ? showAsNumber(
              Math.abs(
                $rewindReport.jellyfinRewindReport?.featureDelta
                  ?.listeningActivityDifference?.uniquePlays.albums ??
                  0,
              ),
            )
            : `???`
        }</span>
        {
          !extraFeatures().listeningActivityDifference ||
              ($rewindReport.jellyfinRewindReport?.featureDelta
                  ?.listeningActivityDifference?.uniquePlays.albums ??
                  0) >= 0
            ? `more`
            : `less`
        } unique albums.</span>
    </div>
  </div>

  <div class="slide-scroll mt-[clamp(0.75rem,4dvh,3rem)] w-full px-4 flex flex-col items-center gap-1">
    <div class="font-semibold text-[clamp(0.9rem,2.4dvh,1.25rem)]">
      You {
        !extraFeatures().listeningActivityDifference ||
            ($rewindReport.jellyfinRewindReport?.featureDelta
                ?.favoriteDifference ?? 0) >= 0
          ? `added`
          : `removed`
      }
      <span class="font-semibold text-sky-500 font-quicksand text-[clamp(1.2rem,4dvh,1.9rem)]">{
        extraFeatures().listeningActivityDifference
          ? showAsNumber(
            Math.abs(
              $rewindReport.jellyfinRewindReport?.featureDelta
                ?.favoriteDifference ?? 0,
            ),
          )
          : `???`
      }</span> favorites.
    </div>
  </div>

  {#if extraFeatures().listeningActivityDifference}
    <div class="mt-auto mb-auto w-full px-4 pb-2">
      <span class="font-semibold text-[clamp(0.9rem,2.4dvh,1.25rem)]">{
        ($rewindReport.jellyfinRewindReport?.featureDelta
            ?.listeningActivityDifference?.totalPlays[informationSource] ??
            0) >=
            0
          ? `Keep it up!`
          : `What's going on there?`
      }</span>
    </div>
  {/if}

  {#if !extraFeatures().listeningActivityDifference}
    <Unavailable bind:this={unavailableOverlay}>
      <UnavailableReasonOldReport
        closeModal={() => unavailableOverlay.closeModal()}
      />
    </Unavailable>
  {/if}
</div>
