<script lang="ts">
  import { ICONS } from '../icons.ts';

  let { zoomIn, zoomOut, fit }: { zoomIn: () => void; zoomOut: () => void; fit: () => void } = $props();
</script>

<nav id="zoom" class="panel" aria-label="Zoom">
  <button class="ib" aria-label="Zoom in" title="Zoom in" onclick={zoomIn}>
    <svg viewBox="0 0 24 24" aria-hidden="true"><path d={ICONS.plus} /></svg>
  </button>
  <button class="ib" aria-label="Zoom out" title="Zoom out" onclick={zoomOut}>
    <svg viewBox="0 0 24 24" aria-hidden="true"><path d={ICONS.minus} /></svg>
  </button>
  <button class="ib" aria-label="Show the whole island" title="Show the whole island" onclick={fit}>
    <svg viewBox="0 0 24 24" aria-hidden="true"><path d={ICONS.fit} /></svg>
  </button>
</nav>

<style>
  #zoom { position: fixed; z-index: 5; right: var(--edge); bottom: var(--edge); display: flex; flex-direction: column; gap: 2px; padding: 4px; }
</style>
