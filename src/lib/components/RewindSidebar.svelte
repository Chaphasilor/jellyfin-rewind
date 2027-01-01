<script lang="ts">
  import type { SidebarItem } from "$lib/types";
  import Sidebar from "./Sidebar.svelte";

  type RewindFeatureLink = {
    index: number;
    label: string;
  };

  let {
    label,
    features,
    currentIndex,
    onSelect,
  }: {
    label: string;
    features: RewindFeatureLink[];
    currentIndex: number;
    onSelect: (index: number) => void;
  } = $props();

  function statusFor(index: number): SidebarItem["status"] {
    if (index === currentIndex) return "current";
    return index < currentIndex ? "complete" : "upcoming";
  }

  const items: SidebarItem[] = $derived(
    features.map((feature) => ({
      id: String(feature.index),
      label: feature.label,
      status: statusFor(feature.index),
      onSelect: () => onSelect(feature.index),
    })),
  );
</script>

<Sidebar {label} {items} relocate />
