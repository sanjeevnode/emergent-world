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
  /* narrow: a row on the right, over the bar and over an open panel (the frame #bottom in App.svelte) */
  @media (max-width: 620px) {
    #zoom { position: static; flex-direction: row; align-self: flex-end; order: 1; flex: none; pointer-events: auto; }
  }
  /* low: a row at the bottom right, beside the bar */
  @media (min-width: 621px) and (max-height: 480px) {
    #zoom { position: static; flex-direction: row; grid-column: 3; grid-row: 2; pointer-events: auto; }
  }
</style>
