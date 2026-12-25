<script lang="ts">
  import { ICONS } from '../icons.ts';
  import { SPEEDS, speedText } from '../pace.ts';
  import { pause, play, setSpeed, sim, stepOnce } from '../sim.svelte.ts';

  const speed = $derived(SPEEDS[sim.speed]);
  // what one second of real time is in the world right now
  const says = $derived(speedText(speed, sim.playing, sim.behind, sim.daysPerSecond));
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
  <button class="ib" aria-label="One day" title="One day" onclick={stepOnce}>
    <svg viewBox="0 0 24 24" aria-hidden="true"><path d={ICONS.step} /></svg>
  </button>
  <span class="sep"></span>

  <!-- The speed: a slider with one stop for each entry of SPEEDS. The line over it says the stop in real time. -->
  <div class="speed" title="Speed: how much time of the world passes in one second">
    <p class="says num">{says}</p>
    <input
      type="range" min="0" max={SPEEDS.length - 1} step="1" value={sim.speed}
      aria-label="Speed" aria-valuetext={speed.says}
      oninput={e => setSpeed(Number(e.currentTarget.value))}
    />
    <div class="stops" aria-hidden="true">
      {#each SPEEDS as stop, i (stop.label)}
        <i class={{ on: i === sim.speed }}></i>
      {/each}
    </div>
  </div>

  <span class="sep"></span>
  <button class="ib word" aria-pressed={sim.showControls} onclick={() => (sim.showControls = !sim.showControls)}>
    <svg viewBox="0 0 24 24" aria-hidden="true"><path d={ICONS.controls} /></svg>
    <span>Controls</span>
  </button>
  <button class="ib word" aria-pressed={sim.showCharts} onclick={() => (sim.showCharts = !sim.showCharts)}>
    <svg viewBox="0 0 24 24" aria-hidden="true"><path d={ICONS.charts} /></svg>
    <span>Charts</span>
  </button>
</nav>

<style>
  #dock {
    position: fixed; z-index: 5; left: 50%; bottom: var(--edge); transform: translateX(-50%);
    display: flex; align-items: center; gap: 2px; padding: 4px; max-width: calc(100vw - 32px);
  }
  .speed { width: 216px; min-width: 120px; flex: 0 1 auto; padding: 0 8px; display: grid; }
  .says { font-size: 12.5px; line-height: 15px; font-weight: 600; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  .speed input { height: 20px; }
  /* one small mark under the line for each stop. The marks stand where the middle of the block stands. */
  .stops { display: flex; justify-content: space-between; padding: 0 4px; height: 5px; margin-top: -3px; pointer-events: none; }
  .stops i { width: 1px; height: 5px; background: rgba(43, 42, 39, 0.34); }
  .stops i.on { background: var(--ink); }
  /* In a narrow window the two panel buttons show only their drawing. Their names stay for screen readers. */
  @media (max-width: 620px) {
    .ib.word { padding: 0 2px; }
    .ib.word span { position: absolute; width: 1px; height: 1px; overflow: hidden; clip: rect(0 0 0 0); white-space: nowrap; }
    .speed { padding: 0 4px; }
  }
</style>
