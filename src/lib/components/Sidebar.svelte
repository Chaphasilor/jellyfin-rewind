<script lang="ts">
  import type { SidebarItem } from "$lib/types";
  import type { Action } from "svelte/action";
  import { cubicOut } from "svelte/easing";
  import { slide } from "svelte/transition";
  import ChevronIcon from "./icons/ChevronIcon.svelte";
  import LockIcon from "./icons/LockIcon.svelte";

  let {
    label,
    items,
    relocate = false,
  }: {
    label: string;
    items: SidebarItem[];
    relocate?: boolean;
  } = $props();

  let nav: HTMLElement | undefined = $state();

  // Fixed children of a transitioning page get positioned relative to the
  // sliding element, so move the sidebar out of the page body entirely.
  const toBody: Action<HTMLElement, boolean> = (node, enabled) => {
    if (!enabled) return;
    document.body.appendChild(node);
    return {
      destroy() {
        node.remove();
      },
    };
  };

  function itemClass(status: SidebarItem["status"], selectable: boolean) {
    if (status === "current") {
      return "bg-[#00A4DC] text-white font-semibold";
    }
    if (status === "active") {
      return "text-white font-semibold hover:bg-white/10";
    }
    if (status === "complete") {
      return selectable
        ? "text-gray-400 font-medium hover:bg-[#0085B2] hover:text-white"
        : "text-gray-400 font-medium cursor-not-allowed";
    }
    return selectable
      ? "text-gray-500 font-medium"
      : "text-gray-600 font-medium cursor-not-allowed";
  }

  $effect(() => {
    // Keep the current item visible when the list is taller than the sidebar.
    void items;
    const active = nav?.querySelector<HTMLElement>('[aria-current="step"]');
    if (!nav || !active) return;
    const navRect = nav.getBoundingClientRect();
    const activeRect = active.getBoundingClientRect();
    if (activeRect.top < navRect.top) {
      nav.scrollTop -= navRect.top - activeRect.top + 8;
    } else if (activeRect.bottom > navRect.bottom) {
      nav.scrollTop += activeRect.bottom - navRect.bottom + 8;
    }
  });
</script>

{#snippet renderItem(item: SidebarItem)}
  <li>
    <div
      class="flex items-center rounded-lg text-sm transition {itemClass(
        item.status,
        !!item.onSelect,
      )}"
    >
      {#if item.onSelect}
        <button
          type="button"
          class="flex-1 px-3 py-1.5 text-left focus:outline-none focus-visible:outline-none"
          aria-current={item.status === "current" ? "step" : undefined}
          onclick={() => item.onSelect?.()}
        >
          {item.label}
        </button>
      {:else if item.status === "current" || item.status === "active"}
        <span
          class="flex-1 px-3 py-1.5 text-left"
          aria-current={item.status === "current" ? "step" : undefined}
        >
          {item.label}
        </span>
      {:else}
        <!-- disabled buttons swallow hover events, so the wrapper carries the tooltip -->
        <span class="flex flex-1 cursor-not-allowed" title={item.disabledReason}>
          <button
            type="button"
            class="pointer-events-none flex w-full items-center justify-between gap-2 px-3 py-1.5 text-left"
            disabled
          >
            {item.label}
            {#if item.status === "upcoming"}
              <LockIcon />
            {/if}
          </button>
        </span>
      {/if}
      {#if item.children?.length}
        <button
          type="button"
          class="px-2 py-1.5 focus:outline-none focus-visible:outline-none"
          aria-expanded={item.expanded}
          aria-label={item.expanded ? "Hide substeps" : "Show substeps"}
          onclick={() => item.onToggle?.()}
        >
          <span
            class="block transition-transform {item.expanded ? "rotate-180" : ""}"
          >
            <ChevronIcon />
          </span>
        </button>
      {/if}
    </div>
    {#if item.children?.length && item.expanded}
      <ol
        class="mt-0.5 flex flex-col gap-0.5 pl-3"
        transition:slide={{ duration: 200, easing: cubicOut }}
      >
        {#each item.children as child (child.id)}
          {@render renderItem(child)}
        {/each}
      </ol>
    {/if}
  </li>
{/snippet}

<!-- data-sidebar lets the rewind ignore clicks that are meant for the sidebar -->
<nav
  class="hidden xl:flex fixed left-12 top-1/2 z-20 w-56 max-h-[calc(100dvh-4rem)] -translate-y-1/2 flex-col overflow-x-hidden overflow-y-auto hideScrollbar"
  bind:this={nav}
  aria-label={label}
  data-sidebar
  use:toBody={relocate}
>
  <ol class="flex flex-col gap-0.5">
    {#each items as item (item.id)}
      {@render renderItem(item)}
    {/each}
  </ol>
</nav>
