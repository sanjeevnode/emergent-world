<script lang="ts">
  import { ICONS } from '../icons.ts';
  import { SPEEDS, pause, play, setSpeed, sim, stepOnce } from '../sim.svelte.ts';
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
  {#each SPEEDS as speed, i}
    <button class="ib word" aria-pressed={sim.speed === i} onclick={() => setSpeed(i)}>{speed.label}</button>
  {/each}
  <span class="sep"></span>
  <button class="ib word" aria-pressed={sim.showLevers} onclick={() => (sim.showLevers = !sim.showLevers)}>
    <svg viewBox="0 0 24 24" aria-hidden="true"><path d={ICONS.levers} /></svg>
    Levers
  </button>
  <button class="ib word" aria-pressed={sim.showCharts} onclick={() => (sim.showCharts = !sim.showCharts)}>
    <svg viewBox="0 0 24 24" aria-hidden="true"><path d={ICONS.charts} /></svg>
    Charts
  </button>
</nav>

<style>
  #dock {
    position: fixed; z-index: 5; left: 50%; bottom: var(--edge); transform: translateX(-50%);
    display: flex; align-items: center; gap: 2px; padding: 4px; max-width: calc(100vw - 32px);
  }
</style>
