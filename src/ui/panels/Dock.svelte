<script lang="ts">
  import { ICONS } from '../icons.ts';
  import { SPEEDS } from '../pace.ts';
  import { pause, play, setSpeed, sim, stepOnce } from '../sim.svelte.ts';
  import { isSmallWindow, togglePanel } from '../small.ts';

  const speed = $derived(SPEEDS[sim.speed]);
</script>

<nav id="dock" class="panel" aria-label="Time">
  {#if sim.playing}
    <button class="ib" aria-label="Pause" title="Pause" onclick={pause}>
      <svg viewBox="0 0 24 24" aria-hidden="true"><path d={ICONS.pause} /></svg>
    </button>
  {:else}
    <button class="ib" aria-label="Play" title="Play" onclick={play}>
      <svg class="solid" viewBox="0 0 24 24" aria-hidden="true"><path d={ICONS.play} /></svg>
    </button>
  {/if}
  <button class="ib" aria-label="One tick" title="One tick" onclick={stepOnce}>
    <svg viewBox="0 0 24 24" aria-hidden="true"><path d={ICONS.step} /></svg>
  </button>
  <span class="sep"></span>

  <!-- The speed: a slider with one stop for each entry of SPEEDS. The word over it is the name of the stop.
       What the stop means in real time (1 second = so many ticks) stands in the title card. -->
  <div class="speed" title="{speed.label}: {speed.says}">
    <p class="says">{speed.label}</p>
    <input
      type="range" min="0" max={SPEEDS.length - 1} step="1" value={sim.speed}
      aria-label="Speed" aria-valuetext="{speed.label}: {speed.says}"
      oninput={e => setSpeed(Number(e.currentTarget.value))}
    />
    <div class="stops" aria-hidden="true">
      {#each SPEEDS as stop, i (stop.label)}
        <i class={{ on: i === sim.speed }}></i>
      {/each}
    </div>
  </div>

  <span class="sep"></span>
  <button class="ib word" aria-pressed={sim.showControls} onclick={() => togglePanel(sim, 'showControls', isSmallWindow())}>
    <svg viewBox="0 0 24 24" aria-hidden="true"><path d={ICONS.controls} /></svg>
    <span>Controls</span>
  </button>
  <button class="ib word" aria-pressed={sim.showCharts} onclick={() => togglePanel(sim, 'showCharts', isSmallWindow())}>
    <svg viewBox="0 0 24 24" aria-hidden="true"><path d={ICONS.charts} /></svg>
    <span>Charts</span>
  </button>
</nav>

<style>
  #dock {
    position: fixed; z-index: 5; left: 50%; bottom: var(--edge); transform: translateX(-50%);
    display: flex; align-items: center; gap: 2px; padding: 4px; max-width: calc(100vw - 32px);
  }
  .speed { width: 176px; min-width: 110px; flex: 0 1 auto; padding: 0 8px; display: grid; }
  .says { font-size: 13.5px; line-height: 15px; font-weight: 600; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  .speed input { height: 20px; }
  /* one small mark under the line for each stop. The marks stand where the middle of the block stands. */
  .stops { display: flex; justify-content: space-between; padding: 0 4px; height: 5px; margin-top: -3px; pointer-events: none; }
  .stops i { width: 1px; height: 5px; background: rgba(43, 42, 39, 0.34); }
  .stops i.on { background: var(--ink); }
  /* for a finger: more room to press the slider, and the marks stand under the middle of the wider block (app.css) */
  @media (pointer: coarse) {
    .speed input { height: 26px; }
    .stops { padding: 0 6px; }
  }
  /* Where the bar with its words would reach the zoom buttons, the two panel buttons show only their drawing.
     Their names stay for screen readers. */
  @media (max-width: 680px), (max-height: 480px) {
    .ib.word { padding: 0 2px; }
    .ib.word span { position: absolute; width: 1px; height: 1px; overflow: hidden; clip: rect(0 0 0 0); white-space: nowrap; }
    .speed { padding: 0 4px; }
  }
  /* narrow: the bar lies across the window, at the bottom of the frame #bottom (App.svelte). The slider takes the room that is left. */
  @media (max-width: 620px) {
    #dock { position: static; transform: none; max-width: none; order: 3; flex: none; pointer-events: auto; }
    .speed { flex: 1 1 auto; width: auto; min-width: 56px; }
    .sep { margin: 8px 2px; }
  }
  /* low: the bar stands at the bottom right, left of the zoom buttons */
  @media (min-width: 621px) and (max-height: 480px) {
    #dock { position: static; transform: none; max-width: none; grid-column: 2; grid-row: 2; pointer-events: auto; }
  }
</style>
