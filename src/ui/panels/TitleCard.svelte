<script lang="ts">
  import { FIXED } from '../../engine/config.ts';
  import { SPEEDS, rateText } from '../pace.ts';
  import { sim } from '../sim.svelte.ts';

  // One step of the world (one "tick") is one day: every creature acts once. Years and days are counted from 1.
  const day = $derived(sim.tick % FIXED.yearLength + 1);
  // while the world runs: how many days pass in each second of real time
  const rate = $derived(sim.playing ? rateText(SPEEDS[sim.speed], sim.behind, sim.daysPerSecond) : '');
</script>

<!-- Only the name and the time: the date, the days passed, and how fast they pass. A new world is started in the panel "Controls". -->
<section id="title" class="panel" aria-label="World">
  <h1 class="title">Emergent World</h1>
  <p class="quiet num" title="One day is one step of the world: every creature acts once. A year has {FIXED.yearLength} days.">
    Year {sim.year + 1}, day {day}, {sim.wet ? 'wet' : 'dry'} season
  </p>
  <p class="quiet num">{sim.tick === 1 ? '1 day' : sim.tick.toLocaleString('en') + ' days'} since the start{rate ? ', ' + rate : ''}</p>
</section>

<style>
  #title { position: fixed; z-index: 5; top: var(--edge); left: var(--edge); padding: 12px 16px 12px; display: grid; gap: 4px; }
  h1 { margin-bottom: 2px; }
</style>
