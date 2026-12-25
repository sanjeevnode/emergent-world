<script lang="ts">
  import { FIXED } from '../../engine/config.ts';
  import { SPEEDS, rateText } from '../pace.ts';
  import { sim } from '../sim.svelte.ts';

  // One tick is one step of the world. Years, and the ticks of a year, are counted from 1.
  const tickOfYear = $derived(sim.tick % FIXED.yearLength + 1);
  // how real time and ticks stand to each other: what the speed stop means, or what the computer really reaches
  const rate = $derived(rateText(SPEEDS[sim.speed], sim.playing, sim.behind, sim.ticksPerSecond));
</script>

<!-- Only the name and the time: the date, the ticks passed, and how fast they pass. A new world is started in the panel "Controls". -->
<section id="title" class="panel" aria-label="World">
  <h1 class="title">Emergent World</h1>
  <p class="quiet num" title="One tick is one step of the world. A creature decides, and what it decided takes some ticks. A year has {FIXED.yearLength} ticks.">
    Year {sim.year + 1}, tick {tickOfYear}, {sim.wet ? 'wet' : 'dry'} season
  </p>
  <p class="quiet num">{sim.tick === 1 ? '1 tick' : sim.tick.toLocaleString('en') + ' ticks'} since the start</p>
  <p class="quiet num" title="How many ticks run in one second on your screen">Speed: {rate}</p>
</section>

<style>
  #title { position: fixed; z-index: 5; top: var(--edge); left: var(--edge); padding: 12px 16px 12px; display: grid; gap: 4px; }
  h1 { margin-bottom: 2px; }
</style>
