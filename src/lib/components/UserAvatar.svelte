<script lang="ts">
  import type { User } from "$lib/types.ts";
  import jellyfin from "$lib/jellyfin";

  type Props = {
    user: User;
    token?: string;
  };

  let { user, token }: Props = $props();
  let failed = $state(false);

  const avatarUrl = $derived.by(() => {
    if (!user.PrimaryImageTag || !jellyfin.baseurl) return undefined;
    const params = new URLSearchParams({
      MaxWidth: "64",
      MaxHeight: "64",
      tag: user.PrimaryImageTag,
    });
    if (token) params.set("api_key", token);
    return `${jellyfin.baseurl}/Users/${user.id}/Images/Primary?${params}`;
  });
</script>

{#if avatarUrl && !failed}
  <img
    src={avatarUrl}
    alt="User avatar"
    class="inline-block size-6 shrink-0 rounded-full object-cover align-middle"
    onerror={() => {
      failed = true;
    }}
  />
{/if}
