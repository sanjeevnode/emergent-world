<script lang="ts">
  import { FIXED } from '../../engine/config.ts';
  import { sim } from '../sim.svelte.ts';

  const kinds = $derived([
    { label: 'People', colour: 'var(--person)', count: sim.people },
    { label: 'Grazers', colour: 'var(--grazer)', count: sim.grazers },
    { label: 'Predators', colour: 'var(--predator)', count: sim.predators },
  ]);
</script>

<aside id="counts" aria-label="Creatures alive">
  <ul>
    {#each kinds as kind}
      <li class="panel">
        <span class="sw" style:background={kind.colour}></span>
        <span class="quiet">{kind.label}</span>
        <b class="num">{kind.count.toLocaleString('en')}</b>
      </li>
    {/each}
  </ul>
  {#if sim.full}
    <p class="panel full" role="status">
      The world is full: {FIXED.maxCreatures.toLocaleString('en')} creatures. Nobody is born until some die.
    </p>
  {/if}
</aside>

<style>
  #counts { position: fixed; z-index: 5; top: var(--edge); right: var(--edge); display: grid; justify-items: end; gap: 8px; pointer-events: none; }
  ul { list-style: none; margin: 0; padding: 0; display: flex; gap: 4px; }
  li { display: flex; align-items: center; gap: 7px; height: 34px; padding: 0 11px 0 9px; white-space: nowrap; }
  li b { font: 650 16px/1 var(--display); min-width: 2ch; text-align: right; }
  .sw { width: 12px; height: 12px; flex: none; }
  .full { max-width: 300px; padding: 9px 12px; font-size: 13.5px; box-shadow: var(--shadow), inset 0 -2px 0 var(--alarm); }

  /* In a small window the counts are the right part of the frame #top (App.svelte), and the message "The world is full"
     is a row of its own under the time and the counts. */
  @media (max-width: 620px), (max-height: 480px) {
    #counts { display: contents; }
    ul { grid-column: 2; grid-row: 1; }
    /* width 0 and a least width: the message fills its row, and its long text does not push the columns of the frame apart */
    .full { grid-column: 1 / -1; justify-self: start; width: 0; min-width: min(100%, 424px); max-width: none; }
  }
  /* narrow: one count under the other, the numbers in one line */
  @media (max-width: 620px) {
    ul { flex-direction: column; }
    li { padding: 0 9px 0 8px; gap: 6px; }
    li .quiet { font-size: 12.5px; }
    li b { margin-left: auto; padding-left: 4px; }
    .full { min-width: 100%; }
  }
  /* very narrow: the colour and the number. The names stay for screen readers. */
  @media (max-width: 340px) {
    li .quiet { position: absolute; width: 1px; height: 1px; overflow: hidden; clip: rect(0 0 0 0); white-space: nowrap; }
  }
</style>
