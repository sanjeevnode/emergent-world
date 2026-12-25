<script lang="ts">
  import { onMount, tick } from 'svelte';
  import Charts from './panels/Charts.svelte';
  import Controls from './panels/Controls.svelte';
  import Counts from './panels/Counts.svelte';
  import Dock from './panels/Dock.svelte';
  import Inspector from './panels/Inspector.svelte';
  import Tags from './panels/Tags.svelte';
  import TitleCard from './panels/TitleCard.svelte';
  import ZoomCard from './panels/ZoomCard.svelte';
  import { SPEEDS, dayPart, showsDays } from './pace.ts';
  import { advance, getWorld, newWorld, refresh, select, selected, sim, tickShare } from './sim.svelte.ts';
  import { SMALL_WINDOW, fitPanels, isSmallWindow, roomForCreature } from './small.ts';
  import { IslandView } from './view/island.ts';
  import { WAKE } from './view/sky.ts';

  let canvas: HTMLCanvasElement;
  let view: IslandView | null = null;
  let noWebgl = $state(false);
  let tags: Tags | undefined = $state();
  const point = { x: 0, y: 0 };

  onMount(() => {
    try {
      view = new IslandView(canvas);
    } catch {
      noWebgl = true;
      return;
    }
    const island = view;
    // While developing, the picture and the world can be reached from the browser's console, to measure and to try things.
    if (import.meta.env.DEV) (window as unknown as { dev: unknown }).dev = { island, getWorld };
    newWorld(sim.seed);
    island.onPick = slot => {
      const small = isSmallWindow();
      // in a small window the panel of the creature takes the place of the controls and the charts
      if (slot >= 0) roomForCreature(sim, small);
      select(slot);
      // the panel is on the page after Svelte has written it there
      if (slot >= 0 && small) void tick().then(() => keepInSight(slot));
    };
    // In a small window the panel of a creature lies over a part of the island. If the creature that was picked
    // stands under it, the picture moves, so that you still see whom you picked.
    const keepInSight = (slot: number) => {
      const panel = document.getElementById('inspector'), time = document.getElementById('title'), zoom = document.getElementById('zoom');
      if (!panel || !time || !zoom) return;
      const box = panel.getBoundingClientRect(), top = time.getBoundingClientRect().bottom;
      // The room that is left for the island: in a narrow window over the panel and left of the zoom buttons,
      // in a low one left of the panel.
      const narrow = matchMedia('(max-width: 620px)').matches;
      const right = narrow ? zoom.getBoundingClientRect().left : box.left;
      const bottom = narrow ? box.top : window.innerHeight;
      island.creatureOnScreen(slot, point);
      const edge = 28;
      if (point.x > edge && point.x < right - edge && point.y > top + edge && point.y < bottom - edge) return;
      island.bringCreatureTo(slot, right / 2, top + (bottom - top) * 0.6);
    };
    // a window that becomes small (a phone that is turned, a window that is dragged) has room for one panel
    const smallWindow = matchMedia(SMALL_WINDOW);
    const fit = () => fitPanels(sim, smallWindow.matches);
    smallWindow.addEventListener('change', fit);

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
      // Day and night: the sun of the picture takes DAY_TICKS ticks for one day and night (pace.ts).
      // It rises and sets only when such a day lasts long enough to see. The first tick of a day is the early morning.
      const days = sim.dayNight && showsDays(SPEEDS[sim.speed].ticksPerSecond);
      island.pass(ms, sim.playing, days ? dayPart(world.tick, tickShare()) + WAKE : null);
      island.setSelected(selected());
      island.sync(world, alpha);
      if (island.needsRender) island.render();
      refresh(now);
      // the paper tags follow their creature or stand on their cell
      for (const tag of sim.tags) {
        const shown = tag.slot >= 0 ? island.creatureOnScreen(tag.slot, point) : island.cellOnScreen(tag.x, tag.y, 2.6, point);
        tags?.place(tag.key, point.x, point.y, shown);
      }
    };
    frame = requestAnimationFrame(loop);

    return () => {
      cancelAnimationFrame(frame);
      smallWindow.removeEventListener('change', fit);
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
  aria-label="The island. Drag or use the arrow keys to move. Scroll, use two fingers, or press plus and minus to zoom."
></canvas>

{#if noWebgl}
  <p id="no-webgl" class="panel">The island is drawn with WebGL, and this browser has WebGL turned off.</p>
{:else}
  <Tags bind:this={tags} />
  <!-- Two frames around the panels. In a wide window they do nothing: each panel stands on its own place at the
       edge of the window. In a small window (a phone) they lay the panels out, so that no panel can lie over another:
       #top holds the time and the counts side by side, #bottom holds the rest. The styles below say how. -->
  <div id="top">
    <TitleCard />
    <Counts />
  </div>
  <div id="bottom">
    <Inspector />
    {#if sim.showCharts}
      <Charts />
    {/if}
    {#if sim.showControls}
      <Controls />
    {/if}
    <Dock />
    <ZoomCard zoomIn={() => view?.zoomBy(1.4)} zoomOut={() => view?.zoomBy(1 / 1.4)} fit={() => view?.fit()} />
  </div>
{/if}

<style>
  #island {
    position: fixed; inset: 0; width: 100%; height: 100%; display: block;
    touch-action: none; cursor: grab; outline: none; user-select: none;
  }
  #island:active { cursor: grabbing; }
  #island:focus-visible { box-shadow: inset 0 0 0 2px var(--leaf); }
  #no-webgl { position: fixed; left: 50%; top: 50%; transform: translate(-50%, -50%); padding: 16px 20px; max-width: 320px; }

  /* The two frames. In a wide window they are not there for the layout. */
  #top, #bottom { display: contents; }

  /* A narrow window: a phone held upright.
     Top: the time on the left, the counts in a column on the right.
     Bottom, from the bottom up: the bar across the window, one panel as a sheet over it, the zoom buttons over that.
     A press goes through the frames to the island: only the panels in them take it. */
  @media (max-width: 620px) {
    #top {
      position: fixed; z-index: 5; top: var(--edge); left: var(--edge); right: var(--edge);
      display: grid; grid-template-columns: minmax(0, auto) auto; justify-content: space-between; align-items: start; gap: 6px;
      pointer-events: none;
    }
    #bottom {
      position: fixed; z-index: 5; left: var(--edge); right: var(--edge); bottom: var(--edge);
      max-height: calc(100vh - 2 * var(--edge)); max-height: calc(100dvh - 2 * var(--edge));
      display: flex; flex-direction: column; gap: 8px; pointer-events: none;
    }
  }

  /* A low window: a phone on its side.
     Top: the time on the left, the counts in a row on the right.
     Bottom right: the bar and the zoom buttons in one row, and one panel over them, as tall as the window allows.
     The island keeps the left and the middle. */
  @media (min-width: 621px) and (max-height: 480px) {
    #top {
      position: fixed; z-index: 5; top: var(--edge); left: var(--edge); right: var(--edge);
      display: grid; grid-template-columns: minmax(0, auto) auto; justify-content: space-between; align-items: start; gap: 6px;
      pointer-events: none;
    }
    #bottom {
      /* it begins under the row of the counts */
      position: fixed; z-index: 5; top: calc(var(--edge) + 42px); left: var(--edge); right: var(--edge); bottom: var(--edge);
      display: grid; grid-template-columns: minmax(0, 1fr) auto auto; grid-template-rows: minmax(0, 1fr) auto; gap: 8px;
      pointer-events: none;
    }
  }
</style>
