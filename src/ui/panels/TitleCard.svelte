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
    <span>Year {sim.year + 1}, tick {tickOfYear},</span> <span>{sim.wet ? 'wet' : 'dry'} season</span>
  </p>
  <p class="quiet num"><span>{sim.tick === 1 ? '1 tick' : sim.tick.toLocaleString('en') + ' ticks'}</span> <span>since the start</span></p>
  <p class="quiet num" title="How many ticks run in one second on your screen">Speed: {rate}</p>
</section>

<style>
  #title { position: fixed; z-index: 5; top: var(--edge); left: var(--edge); padding: 12px 16px 12px; display: grid; gap: 4px; }
  h1 { margin-bottom: 2px; }
  /* where a line breaks when the card is narrow: between its two parts, not inside one */
  p span { white-space: nowrap; }
  /* In a small window the card is the left part of the frame #top (App.svelte). A long line breaks, it pushes nothing away. */
  @media (max-width: 620px), (max-height: 480px) {
    #title { position: static; min-width: 0; padding: 10px 12px; pointer-events: auto; }
  }
</style>
