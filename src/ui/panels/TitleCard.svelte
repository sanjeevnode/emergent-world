<script lang="ts">
  import { FIXED } from '../../engine/config.ts';
  import { cleanSeed, newWorld, sim } from '../sim.svelte.ts';

  // One step of the world (one "tick") is one day: every creature acts once. Years and days are counted from 1.
  const day = $derived(sim.tick % FIXED.yearLength + 1);

  let seedText = $state(String(sim.seed));

  function start(event: SubmitEvent) {
    event.preventDefault();
    newWorld(cleanSeed(seedText));
    seedText = String(sim.seed);
  }
</script>

<section id="title" class="panel" aria-label="World">
  <h1 class="title">Emergent World</h1>
  <form onsubmit={start}>
    <label for="seed" class="quiet">Seed</label>
    <input id="seed" class="field" type="text" inputmode="numeric" autocomplete="off" bind:value={seedText} />
    <button class="btn" type="submit">New world</button>
  </form>
  <p class="quiet num" title="One day is one step of the world: every creature acts once. A year has {FIXED.yearLength} days.">
    Year {sim.year + 1}, day {day}, {sim.wet ? 'wet' : 'dry'} season
  </p>
  <p class="quiet num">
    {sim.tick.toLocaleString('en')} days since the start{#if sim.playing}, {sim.ticksPerSecond} each second{/if}
  </p>
</section>

<style>
  #title { position: fixed; z-index: 5; top: var(--edge); left: var(--edge); padding: 12px 16px 12px; display: grid; gap: 8px; }
  form { display: flex; align-items: center; gap: 8px; }
</style>
