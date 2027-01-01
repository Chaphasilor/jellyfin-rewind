<script lang="ts">
  import type { Progress } from "$lib/utility/Progress";
  import CheckmarkIcon from "$lib/components/icons/CheckmarkIcon.svelte";
  import Spinner from "$lib/components/Spinner.svelte";

  export let indeterminate = false;
  export let progress: Progress;
  let { current, max, name } = progress;

  let started = false;
  let completed = false;
  let percent = 0;

  $: started = $max > 0;
  $: completed = started && $current >= $max;
  $: percent = completed
    ? 100
    : Math.round(($current / Math.max($max, 1)) * 100);
</script>

<div class="step-collapse" class:open={started}>
  <div class="step-inner">
    <div class="step">
      <h4 class="step-title" class:completed>
        {name}<span class="status-icon" aria-hidden="true">
          <span class="dots" class:done={completed}>...</span>
          <span class="check" class:done={completed}>
            <CheckmarkIcon />
          </span>
        </span>
      </h4>

      <div class="details-collapse" class:collapsed={completed}>
        <div class="details-inner">
          <div class="details">
            {#if indeterminate}
              <div class="mt-4 flex justify-center">
                <Spinner sizeClass="size-8" />
              </div>
            {:else}
              <div class="progress">
                <p class="mt-4 font-mono tabular-nums">{$current} / {$max}</p>
                <div class="barbg">
                  <div class="percent tabular-nums">
                    {percent}%
                  </div>
                  <div
                    class="barfg"
                    style={`width: ${percent}%; transition: width 0.3s ease;`}
                  ></div>
                </div>
              </div>
            {/if}
          </div>
        </div>
      </div>
    </div>
  </div>
</div>

<style>
  .step-collapse {
    display: grid;
    grid-template-rows: 0fr;
    opacity: 0;
    transform: translateY(0.75rem);
    transition:
      grid-template-rows 450ms cubic-bezier(0.22, 1, 0.36, 1),
      opacity 300ms ease,
      transform 450ms cubic-bezier(0.22, 1, 0.36, 1);
  }

  .step-collapse.open {
    grid-template-rows: 1fr;
    opacity: 1;
    transform: translateY(0);
  }

  .step-inner {
    min-height: 0;
    overflow: hidden;
  }

  .step {
    padding-bottom: 0.5rem;
  }

  .details-collapse {
    display: grid;
    grid-template-rows: 1fr;
    transition: grid-template-rows 350ms cubic-bezier(0.22, 1, 0.36, 1);
  }

  .details-collapse.collapsed {
    grid-template-rows: 0fr;
  }

  .details-inner {
    min-height: 0;
    overflow: hidden;
    opacity: 1;
    transform: translateY(0);
    transition:
      opacity 250ms ease,
      transform 350ms cubic-bezier(0.22, 1, 0.36, 1);
  }

  .details-collapse.collapsed .details-inner {
    opacity: 0;
    transform: translateY(-0.5rem);
  }

  .step-title {
    margin: 0;
    font-size: 1.5rem;
    line-height: 2rem;
    font-weight: 700;
    text-align: center;
    transition:
      font-size 350ms cubic-bezier(0.22, 1, 0.36, 1) 150ms,
      line-height 350ms cubic-bezier(0.22, 1, 0.36, 1) 150ms,
      opacity 350ms ease 150ms;
  }

  .step-title.completed {
    font-size: 1.125rem;
    line-height: 1.75rem;
    font-weight: 600;
    opacity: 0.75;
  }

  .status-icon {
    position: relative;
    display: inline-flex;
    width: 1em;
    height: 1em;
    vertical-align: -0.125em;
    transition: margin-left 350ms cubic-bezier(0.22, 1, 0.36, 1) 150ms;
  }

  .step-title.completed .status-icon {
    margin-left: 0.25em;
  }

  .dots,
  .check {
    position: absolute;
    inset: 0;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    transition:
      opacity 250ms ease 150ms,
      transform 350ms cubic-bezier(0.34, 1.56, 0.64, 1) 150ms;
  }

  .dots {
    opacity: 1;
    transform: translateY(0) scale(1);
  }

  .dots.done {
    opacity: 0;
    transform: translateY(-0.2em) scale(0.7);
  }

  .check {
    opacity: 0;
    transform: scale(0.4);
  }

  .check.done {
    opacity: 1;
    transform: scale(1);
  }

  .check :global(svg) {
    width: 1em;
    height: 1em;
    stroke-width: 3;
  }
</style>
