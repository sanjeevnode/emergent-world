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
</style>
