<script lang="ts">
  import { goto } from "$app/navigation";
  import { page } from "$app/state";
  import { playbackReportingInspectionResult, rewindReport } from "$lib/globals";
  import jellyfin from "$lib/jellyfin";
  import { PlaybackReportingIssueAction, type SidebarItem } from "$lib/types";
  import Sidebar from "./Sidebar.svelte";

  type Step = {
    path: string;
    label: string;
    // Conditional steps are only part of the flow when they apply.
    applies?: () => boolean;
  };

  type Group = Step & { children?: Step[] };

  const groups: Group[] = [
    {
      path: "/welcome",
      label: "Welcome",
      children: [
        { path: "/login", label: "Login" },
        {
          path: "/adminLogin",
          label: "Admin Login",
          applies: () => {
            const mainUser = jellyfin.targetUser ?? jellyfin.user;
            return !mainUser || !mainUser.isAdmin;
          },
        },
        {
          path: "/playbackReportingIssues",
          label: "Playback Reporting",
          applies: () =>
            !$playbackReportingInspectionResult ||
            $playbackReportingInspectionResult.issue !==
              PlaybackReportingIssueAction.CONFIGURED_CORRECTLY,
        },
        {
          path: "/importOfflinePlayback",
          label: "Offline Playback",
          applies: () =>
            !$playbackReportingInspectionResult ||
            !!$playbackReportingInspectionResult.offlineImportAvailable,
        },
        { path: "/importLastYearsReport", label: "Last Year's Report" },
        { path: "/loading", label: "Generate Report" },
      ],
    },
    { path: "/launch", label: "Launch" },
  ];

  // The report generation runs while the page is open, so there is no point
  // going back to it.
  const NON_REVISITABLE = "/loading";

  const pathname = $derived(page.url.pathname.replace(/\/+$/, "") || "/");

  const visibleGroups = $derived(
    groups.map((group) => ({
      ...group,
      children: (group.children ?? []).filter(
        (step) => step.path === pathname || !step.applies || step.applies(),
      ),
    })),
  );

  const flatSteps = $derived(
    visibleGroups.flatMap((group) => [group, ...(group.children ?? [])]),
  );

  const currentIndex = $derived(
    flatSteps.findIndex((step) => step.path === pathname),
  );

  const hasReport = $derived(!!$rewindReport?.jellyfinRewindReport);

  // Nothing left to set up when the user is already logged in and the report
  // has been generated (either before or during this session).
  const isSetUp = $derived(!!jellyfin.user && !!jellyfin.userId && hasReport);

  const inSetup = $derived(
    (visibleGroups[0].children ?? []).some((step) => step.path === pathname),
  );

  let setupExpanded = $state<boolean | undefined>(undefined);

  // The substeps should never hide the step the user is currently on.
  const expanded = $derived(setupExpanded ?? (inSetup || !isSetUp));

  const items: SidebarItem[] = $derived.by(() => {
    if (currentIndex === -1) return [];
    const canGoBack = flatSteps[currentIndex].path !== NON_REVISITABLE;

    // With a report at hand everything is done, so every step (except the
    // report generation) is reachable
    const selectableFor = (step: Step, index: number) =>
      canGoBack &&
      index !== currentIndex &&
      step.path !== NON_REVISITABLE &&
      (index < currentIndex || hasReport);

    const disabledReasonFor = (
      step: Step,
      status: SidebarItem["status"],
      selectable: boolean,
    ) => {
      if (selectable || status === "current" || status === "active") {
        return undefined;
      }
      if (!canGoBack) {
        return "Not available while the report is being generated";
      }
      if (step.path === NON_REVISITABLE && hasReport) {
        return "Delete the saved report to generate a new one";
      }
      return "Complete the previous steps first";
    };

    const itemFor = (step: Step, index: number): SidebarItem => {
      const selectable = selectableFor(step, index);
      const status: SidebarItem["status"] = index === currentIndex
        ? "current"
        : index < currentIndex || hasReport
        ? "complete"
        : "upcoming";
      return {
        id: step.path,
        label: step.label,
        status,
        onSelect: selectable ? () => goto(step.path) : undefined,
        disabledReason: disabledReasonFor(step, status, selectable),
      };
    };

    return visibleGroups.map((group) => {
      const children = group.children ?? [];
      const groupIndex = flatSteps.indexOf(group);
      const lastChildIndex = groupIndex + children.length;
      const inGroup = currentIndex >= groupIndex &&
        currentIndex <= lastChildIndex;
      const selectable = selectableFor(group, groupIndex);
      const status: SidebarItem["status"] = inGroup
        ? currentIndex === groupIndex
          ? "current"
          : "active"
        : currentIndex > lastChildIndex
        ? "complete"
        : "upcoming";
      const item: SidebarItem = {
        id: group.path,
        label: group.label,
        status,
        onSelect: selectable ? () => goto(group.path) : undefined,
        disabledReason: disabledReasonFor(group, status, selectable),
      };
      if (children.length === 0) return item;
      item.children = children.map((child, offset) =>
        itemFor(child, groupIndex + 1 + offset)
      );
      item.expanded = expanded;
      item.onToggle = () => {
        setupExpanded = !expanded;
      };
      return item;
    });
  });
</script>

{#if items.length > 0}
  <Sidebar label="Setup" {items} />
{/if}
