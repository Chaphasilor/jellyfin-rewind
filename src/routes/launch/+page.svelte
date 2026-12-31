<script lang="ts">
  import { goto } from "$app/navigation";
  import RocketIcon from "$lib/components/icons/RocketIcon.svelte";
  import JellyfinRewindLogo from "$lib/components/JellyfinRewindLogo.svelte";
  import { rewindReport } from "$lib/globals";
  import jellyfin from "$lib/jellyfin";
  import { onMount } from "svelte";

  onMount(async () => {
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
    try {
      await document.documentElement.requestFullscreen?.();
    } catch (error) {
      console.warn(`Unable to enter fullscreen:`, error);
    }
    await goto("/rewind");
  }
</script>

<div class="p-6 text-center flex flex-col items-center">
  <JellyfinRewindLogo />

  <div class="mt-8">
    <h2>Your Rewind Report is ready!</h2>
    <p>Click the button below to start exploring and reliving.</p>
  </div>

  <button
    class="px-7 py-3 rounded-2xl text-[1.4rem] bg-[#00A4DC] hover:bg-[#0085B2] active:bg-[#0085B2] disabled:bg-[#00A4DC]/30 text-white font-semibold mt-12 flex flex-row gap-4 items-center mx-auto touch-manipulation"
    on:click={launchRewind}
  >
    <span>Launch Jellyfin Rewind</span>
    <RocketIcon />
  </button>
</div>
