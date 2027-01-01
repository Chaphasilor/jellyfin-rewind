<script lang="ts">
  import type { JellyfinResponse_QuickConnectResult, Result } from "$lib/types";
  import jellyfin from "$lib/jellyfin";

  type Props = {
    serverUrl: string | undefined;
    authenticate: (secret: string) => Promise<Result<undefined>>;
    onAuthenticated: () => void;
    showFinampLink?: boolean;
    /** False while the initial availability check and code request are in flight. */
    settled?: boolean;
  };

  let {
    serverUrl,
    authenticate,
    onAuthenticated,
    showFinampLink = true,
    settled = $bindable(false),
  }: Props = $props();

  type Status =
    | "checking"
    | "waiting"
    | "authenticating"
    | "error"
    | "unavailable";

  let enabled = $state<boolean | null>(null);
  let request = $state<JellyfinResponse_QuickConnectResult | null>(null);
  let status = $state<Status>("checking");
  let error = $state<string | undefined>(undefined);
  let copied = $state(false);

  let pollTimer: ReturnType<typeof setInterval> | undefined;
  let pollInFlight = false;
  let session = 0;

  const checking = $derived(status === "checking" && enabled !== false);

  // The parent page shows its own loading indicator while the first check for a
  // server runs, so the spinner stays in one place instead of jumping to a
  // second spot right after connecting.
  $effect(() => {
    if (!checking) settled = true;
  });

  function stopPolling() {
    if (pollTimer !== undefined) {
      clearInterval(pollTimer);
      pollTimer = undefined;
    }
    pollInFlight = false;
    copied = false;
  }

  async function start() {
    const currentSession = ++session;
    stopPolling();
    request = null;
    error = undefined;
    status = "checking";

    const enabledResult = await jellyfin.quickConnectEnabled();
    if (currentSession !== session) return;
    if (!enabledResult.success) {
      // can't tell (e.g. server doesn't support Quick Connect), keep hidden
      enabled = null;
      status = "unavailable";
      return;
    }
    enabled = enabledResult.data;
    if (!enabled) return;

    await initiate(currentSession);
  }

  async function initiate(currentSession: number) {
    const result = await jellyfin.initiateQuickConnect();
    if (currentSession !== session) return;
    if (!result.success) {
      request = null;
      status = "error";
      error = result.reason;
      return;
    }
    request = result.data;
    status = "waiting";
    startPolling(currentSession, result.data.Secret);
  }

  function startPolling(currentSession: number, secret: string) {
    pollTimer = setInterval(async () => {
      if (pollInFlight) return;
      pollInFlight = true;
      try {
        const state = await jellyfin.getQuickConnectState(secret);
        if (currentSession !== session) return;
        if (!state.success) {
          stopPolling();
          request = null;
          status = "error";
          error = state.reason;
          return;
        }
        if (!state.data.Authenticated) return;
        stopPolling();
        status = "authenticating";
        const auth = await authenticate(secret);
        if (currentSession !== session) return;
        if (!auth.success) {
          request = null;
          status = "error";
          error = auth.reason;
          return;
        }
        request = null;
        onAuthenticated();
      } finally {
        pollInFlight = false;
      }
    }, 1000);
  }

  function fallbackCopyText(text: string): boolean {
    const textarea = document.createElement("textarea");
    textarea.value = text;
    textarea.setAttribute("readonly", "");
    textarea.style.position = "fixed";
    textarea.style.left = "-9999px";
    textarea.style.opacity = "0";
    document.body.appendChild(textarea);
    textarea.focus();
    textarea.select();
    textarea.setSelectionRange(0, text.length);

    let copiedSuccessfully = false;
    try {
      copiedSuccessfully = document.execCommand("copy");
    } catch (err) {
      console.error(`Fallback copy failed:`, err);
    }
    textarea.remove();
    return copiedSuccessfully;
  }

  async function copyCode() {
    if (!request) return;
    let copiedSuccessfully = false;
    if (navigator.clipboard?.writeText) {
      try {
        await navigator.clipboard.writeText(request.Code);
        copiedSuccessfully = true;
      } catch (err) {
        console.error(`Failed to copy Quick Connect code:`, err);
      }
    }
    if (!copiedSuccessfully) {
      copiedSuccessfully = fallbackCopyText(request.Code);
    }
    if (copiedSuccessfully) {
      copied = true;
      setTimeout(() => {
        copied = false;
      }, 2000);
    }
  }

  $effect(() => {
    const url = serverUrl;
    session++;
    stopPolling();
    request = null;
    error = undefined;
    enabled = null;
    status = "checking";
    settled = false;
    if (!url) return;
    start();
    return () => {
      session++;
      stopPolling();
    };
  });
</script>

{#snippet spinner()}
  <svg
    class="size-4 animate-spin text-[#00A4DC]"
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
{/snippet}

{#if checking && settled}
  <div
    class="flex w-full flex-row items-center justify-center gap-2 my-2 text-sm text-gray-400"
  >
    {@render spinner()}
    <span>Loading Quick Connect...</span>
  </div>
{:else if !checking && enabled !== null}
  <div class="flex flex-col items-center gap-2 w-full">
    {#if enabled === false}
      <p class="text-sm text-gray-500 dark:text-gray-400 text-balance">
        Quick Connect is disabled on this server.
      </p>
    {:else if request}
      <p class="font-medium text-gray-400">Use Quick Connect code</p>
      <button
        type="button"
        class="font-mono text-3xl font-bold tracking-[0.3em] pl-[calc(1rem_+_0.3em)] pr-4 py-2 rounded-xl border-2 border-[#00A4DC] hover:bg-[#0085B2] text-gray-200 hover:text-white transition-colors"
        title="Copy code"
        onclick={copyCode}
      >
        {request.Code}
      </button>
      {#if status === "waiting" && !copied}
        <p class="text-xs text-gray-500">Click to copy</p>
      {/if}
      {#if status === "authenticating"}
        <p class="flex flex-row items-center gap-2 text-sm text-gray-400">
          {@render spinner()}
          Logging you in...
        </p>
      {:else if copied}
        <p class="text-sm text-green-400">Copied to clipboard!</p>
      {:else}
        <p class="text-sm text-gray-400 text-balance max-w-md text-center">
          Open the Jellyfin app or website, click on your user icon, and select
          Quick Connect.
        </p>
      {/if}
      {#if status === "waiting" && showFinampLink}
        <a
          href="finamp://internal/settings"
          class="group px-3 py-1 rounded-lg text-sm border-2 border-[#00A4DC] hover:bg-[#0085B2] font-medium text-gray-200 hover:text-white flex flex-row gap-2 items-center"
        >
          <img
            class="size-5 group-hover:hidden"
            src="/media/finamp_cropped.svg"
            alt="Finamp Logo"
          />
          <img
            class="size-5 hidden group-hover:block"
            src="/media/finamp_white.svg"
            alt="Finamp Logo"
          />
          <span>Authorize in Finamp</span>
        </a>
      {/if}
    {:else if status === "error"}
      <p class="text-sm text-red-300 text-balance">
        {error ?? "Quick Connect failed."}
      </p>
      <button
        type="button"
        class="px-3 py-1 rounded-lg text-sm border-2 border-[#00A4DC] hover:bg-[#0085B2] font-medium text-gray-200 hover:text-white"
        onclick={start}
      >
        Get a new code
      </button>
    {:else if status === "authenticating"}
      <p class="flex flex-row items-center gap-2 text-sm text-gray-400">
        {@render spinner()}
        Logging you in...
      </p>
    {/if}
  </div>
  {#if enabled}
    <p class="text-gray-500 dark:text-gray-400 my-2 text-center">- or -</p>
  {/if}
{/if}
