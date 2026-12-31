<script lang="ts">
  export let sizeClass = "size-5";
</script>

<!--
  The wrapper (not the svg) carries the animation and is promoted to its own
  compositor layer, so the spinner keeps spinning while the main thread is busy
  generating the report.
-->
<div
  class="animate-spin {sizeClass}"
  style="will-change: transform"
  aria-hidden="true"
>
  <svg
    class="size-full text-[#00A4DC]"
    xmlns="http://www.w3.org/2000/svg"
    fill="none"
    viewBox="0 0 24 24"
  >
    <circle
      class="opacity-25"
      cx="12"
      cy="12"
      r="10"
      stroke="currentColor"
      stroke-width="4"
    />
    <path
      class="opacity-75"
      fill="currentColor"
      d="M4 12a8 8 0 018-8v4a4 4 0 00-4 4H4z"
    />
  </svg>
</div>
