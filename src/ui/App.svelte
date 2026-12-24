<script lang="ts">
  import { onMount } from 'svelte';
  import Charts from './panels/Charts.svelte';
  import Counts from './panels/Counts.svelte';
  import Dock from './panels/Dock.svelte';
  import Levers from './panels/Levers.svelte';
  import TitleCard from './panels/TitleCard.svelte';
  import ZoomCard from './panels/ZoomCard.svelte';
  import { advance, getWorld, newWorld, refresh, sim } from './sim.svelte.ts';
  import { IslandView } from './view/island.ts';

  let canvas: HTMLCanvasElement;
  let view: IslandView | null = null;
  let noWebgl = $state(false);

  onMount(() => {
    try {
      view = new IslandView(canvas);
    } catch {
      noWebgl = true;
      return;
    }
    const island = view;
    newWorld(sim.seed);

    const watcher = new ResizeObserver(() => island.resize());
    watcher.observe(canvas);

    let last = performance.now();
    let shownVersion = -1;
    let frame = 0;
    const loop = (now: number) => {
      frame = requestAnimationFrame(loop);
      // A frame never counts for more than 100 ms. After the tab was hidden, the world goes on from where it was.
      const ms = Math.min(100, now - last);
      last = now;
      const world = getWorld();
      if (!world) return;
      if (sim.worldVersion !== shownVersion) {
        island.setWorld(world);
        shownVersion = sim.worldVersion;
      }
      const alpha = advance(ms);
      island.sync(world, alpha);
      if (island.needsRender) island.render();
      refresh(now);
    };
    frame = requestAnimationFrame(loop);

    return () => {
      cancelAnimationFrame(frame);
      watcher.disconnect();
      island.dispose();
    };
  });
</script>

<!-- svelte-ignore a11y_no_noninteractive_tabindex -->
<canvas
  bind:this={canvas}
  id="island"
  tabindex="0"
  aria-label="The island. Drag or use the arrow keys to move, scroll or press plus and minus to zoom."
></canvas>

{#if noWebgl}
  <p id="no-webgl" class="panel">The island is drawn with WebGL, and this browser has WebGL turned off.</p>
{:else}
  <TitleCard />
  <Counts />
  {#if sim.showCharts}
    <Charts />
  {/if}
  {#if sim.showLevers}
    <Levers />
  {/if}
  <Dock />
  <ZoomCard zoomIn={() => view?.zoomBy(1.4)} zoomOut={() => view?.zoomBy(1 / 1.4)} fit={() => view?.fit()} />
{/if}

<style>
  #island {
    position: fixed; inset: 0; width: 100%; height: 100%; display: block;
    touch-action: none; cursor: grab; outline: none; user-select: none;
  }
  #island:active { cursor: grabbing; }
  #island:focus-visible { box-shadow: inset 0 0 0 2px var(--leaf); }
  #no-webgl { position: fixed; left: 50%; top: 50%; transform: translate(-50%, -50%); padding: 16px 20px; max-width: 320px; }
</style>
