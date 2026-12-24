<script lang="ts">
  import { cleanSeed, newWorld, sim } from '../sim.svelte.ts';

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
  <p class="quiet num">
    Year {sim.year}, tick {sim.tick.toLocaleString('en')}, {sim.wet ? 'wet' : 'dry'} season
  </p>
  {#if sim.playing}
    <p class="quiet num">{sim.ticksPerSecond} ticks each second</p>
  {/if}
</section>

<style>
  #title { position: fixed; z-index: 5; top: var(--edge); left: var(--edge); padding: 12px 16px 12px; display: grid; gap: 8px; }
  form { display: flex; align-items: center; gap: 8px; }
</style>
