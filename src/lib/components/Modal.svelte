<script lang="ts">
  import { fade } from "svelte/transition";

  export let open: boolean;
  export let wide = false;
</script>

{#if open}
  <!-- svelte-ignore a11y_click_events_have_key_events -->
  <!-- svelte-ignore a11y_no_static_element_interactions -->
  <div
    class="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-2 backdrop-blur-sm sm:p-8"
    on:click|stopPropagation={() => (open = false)}
    on:touchstart|stopPropagation
    on:touchmove|stopPropagation
    on:touchend|stopPropagation
    on:touchcancel|stopPropagation
    on:scroll|stopPropagation={() => {}}
    on:wheel|stopPropagation={() => {}}
    in:fade={{ delay: 0, duration: 200 }}
    out:fade={{ delay: 0, duration: 200 }}
  >
    <div
      on:click|stopPropagation
      class="relative flex max-h-[calc(100dvh-1rem)] w-full {wide
        ? 'max-w-4xl'
        : 'max-w-2xl'} flex-col overflow-hidden rounded-2xl border border-white/10 bg-gradient-to-b from-[#0b1b2b] to-[#07121c] text-white shadow-2xl sm:max-h-[min(90dvh,900px)]"
    >
      <button
        class="absolute right-3 top-3 z-20 flex h-10 w-10 items-center justify-center rounded-full border border-white/10 bg-black/30 text-gray-300 transition hover:bg-white/10 hover:text-white sm:right-4 sm:top-4"
        title="Close dialog"
        aria-label="Close dialog"
        on:click={() => (open = false)}
      >
        <svg
          xmlns="http://www.w3.org/2000/svg"
          width="20"
          height="20"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          stroke-width="2"
          stroke-linecap="round"
          stroke-linejoin="round"
          class="icon icon-tabler icons-tabler-outline icon-tabler-x"
        >
          <path stroke="none" d="M0 0h24v24H0z" fill="none" />
          <path d="M18 6l-12 12" />
          <path d="M6 6l12 12" />
        </svg>
      </button>

      <div
        class="overflow-y-auto overscroll-contain px-4 pb-5 pt-14 sm:px-8 sm:pb-8 sm:pt-16"
      >
        <slot />
      </div>
    </div>
  </div>
{/if}
