<script lang="ts">
  import type { JellyfinResponse_SystemInfoPublic } from "$lib/types.ts";

  type Props = {
    serverInfo: JellyfinResponse_SystemInfoPublic;
    inline?: boolean;
  };

  let { serverInfo, inline = false }: Props = $props();

  const containerClass = $derived(
    inline
      ? "inline-flex w-80 max-w-full gap-2 px-3 py-1.5 align-middle"
      : "flex w-full gap-3 px-4 py-2",
  );
  const iconClass = $derived(inline ? "size-6" : "size-9");
  const version = $derived(serverInfo.Version.replace(/\.0$/, ""));
</script>

<div
  class="flex-row items-center rounded-xl border-2 border-[#00A4DC]/30 bg-[#00A4DC]/10 text-left {containerClass}"
>
  <img
    src="/media/jellyfin-icon-transparent.svg"
    alt="Jellyfin Logo"
    class="shrink-0 {iconClass}"
  />
  <div class="flex min-w-0 flex-1 flex-col">
    <span
      class="truncate font-semibold text-gray-100"
      title={serverInfo.ServerName || "Jellyfin Server"}
    >
      {serverInfo.ServerName || "Jellyfin Server"}
    </span>
    <span class="text-xs text-gray-400">v{version}</span>
  </div>
</div>
