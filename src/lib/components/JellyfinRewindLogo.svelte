<script lang="ts">
  let { class: className = "" }: { class?: string } = $props();
</script>

<header class={className}>
  <img src="/jellyfin/banner-dark.svg" alt="Jellyfin Rewind Logo" />
</header>

<style>
  /* Both are overridable from the parent via the class prop, since scoped
     styles would otherwise win over utility classes. */
  header {
    margin-left: var(--logo-margin, 3rem);
    margin-right: var(--logo-margin, 3rem);
  }
  img {
    margin: 0;
    padding: 0;
    max-width: var(--logo-max-width, 200px);
  }
</style>
