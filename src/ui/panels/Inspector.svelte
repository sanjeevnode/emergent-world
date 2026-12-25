<script lang="ts">
  import { INPUT_NAMES, OUTPUT_NAMES } from '../../engine/brain.ts';
  import { FIXED } from '../../engine/config.ts';
  import { ICONS } from '../icons.ts';
  import { select, sim } from '../sim.svelte.ts';

  const it = $derived(sim.inspected);
  const title = (name: string) => name[0].toUpperCase() + name.slice(1);
  const count = (ticks: number) => Math.floor(ticks).toLocaleString('en');
</script>

{#if it}
  <!-- under: in a small window the controls or the charts are open and take the place of this panel.
       beside: the controls are open, so in a window of middle width this panel ends where they begin. -->
  <aside
    id="inspector"
    class={['panel', { under: sim.showControls || sim.showCharts, beside: sim.showControls }]}
    aria-label="The creature you clicked"
  >
    <header>
      <h2 class="title">{title(it.species)}</h2>
      <button class="ib" aria-label="Close" title="Close" onclick={() => select(-1)}>
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d={ICONS.close} /></svg>
      </button>
    </header>
    <p class="quiet num">
      {count(it.age)} ticks old, can reach {count(it.lifespan)}, generation {it.generation}{it.settled ? ', settled here' : ''}
    </p>
    <p class="now num" title="A creature decides, and what it decided takes some ticks. While it is busy it does not look around. Then it decides again.">
      Now: <b>{it.doing}</b>{it.busyLeft > 0 ? `, busy for ${it.busyLeft} more ${it.busyLeft === 1 ? 'tick' : 'ticks'}` : ', then it decides again'}
    </p>
    {#if it.sick}
      <p class="sick">Sick. It ages {FIXED.sickAgeing} times as fast, so it will die early.</p>
    {/if}
    <p class="facts num">
      <span>Energy <b>{it.energy.toFixed(0)}</b> of {it.maxEnergy}</span>
      {#if it.canWork}
        <span>Store <b>{it.store.toFixed(0)}</b></span>
        <span>Skill <b>{it.skill.toFixed(2)}</b></span>
      {/if}
    </p>

    <div class="columns">
      <section>
        <h3>What it senses</h3>
        <ul>
          {#each it.senses as value, k}
            <li>
              <span>{INPUT_NAMES[k]}</span>
              <i class={['bar', { minus: value < 0 }]} style:--size={Math.min(1, Math.abs(value))}></i>
            </li>
          {/each}
        </ul>
      </section>
      <section>
        <h3>What it wants</h3>
        <ul>
          {#each it.drives as value, k}
            <li>
              <span>{OUTPUT_NAMES[k]}</span>
              <i class={['bar', { minus: value < 0 }]} style:--size={Math.min(1, Math.abs(value))}></i>
            </li>
          {/each}
        </ul>
        <p class="key quiet">
          A bar to the right: toward it, or yes. To the left: away from it, or no.
          For "hurry or rest": far to the right it hurries, far to the left it rests.
          {#if it.busyLeft > 0}It is busy and does not look around now: the bars show what it would sense and want.{/if}
        </p>
      </section>
    </div>
  </aside>
{/if}

<style>
  #inspector {
    /* under the title card, and it ends over the bottom bar, or over the charts when they are open (Charts.svelte says how tall they are) */
    position: fixed; z-index: 5; left: var(--edge); top: calc(var(--edge) + 136px); width: 452px; max-width: calc(100vw - 32px);
    max-height: calc(100vh - 228px - var(--charts-tall, 0px)); overflow-y: auto; padding: 4px 16px 14px;
    container-type: inline-size;      /* the two lists inside go by the width of the panel, not of the window */
  }
  #inspector.beside { max-width: calc(100vw - 2 * var(--edge) - 312px); }
  header { display: flex; align-items: center; justify-content: space-between; margin-right: -12px; }
  .now { margin-top: 2px; font-size: 13.5px; color: var(--ink-2); }
  .now b { font-weight: 650; color: var(--ink); }
  .sick { margin-top: 4px; font-size: 13.5px; color: var(--alarm); }
  .facts { display: flex; flex-wrap: wrap; gap: 2px 16px; margin-top: 4px; font-size: 14px; }
  .facts b { font: 650 16px/1 var(--display); }
  .columns { display: grid; grid-template-columns: 1.15fr 1fr; gap: 18px; margin-top: 10px; }
  h3 { margin: 0 0 4px; font: 650 14.5px/1.2 var(--display); }
  ul { list-style: none; margin: 0; padding: 0; }
  li { display: grid; grid-template-columns: 1fr 64px; align-items: center; gap: 8px; font-size: 12.5px; line-height: 1.5; color: var(--ink-2); white-space: nowrap; }
  li span { overflow: hidden; text-overflow: ellipsis; }

  /* a bar that grows from the middle: to the right for a positive number, to the left for a negative one */
  .bar { position: relative; height: 8px; background: var(--wash); }
  .bar::before { content: ""; position: absolute; left: 50%; top: -2px; bottom: -2px; width: 1px; background: var(--rule); }
  .bar::after { content: ""; position: absolute; top: 0; bottom: 0; left: 50%; width: calc(var(--size) * 50%); background: var(--leaf); }
  .bar.minus::after { left: auto; right: 50%; background: var(--person); }
  .key { margin-top: 8px; font-size: 12.5px; line-height: 1.35; }
  /* a panel of middle width: a long name takes two lines, and the bars are shorter */
  @container (max-width: 400px) {
    .columns { gap: 14px; }
    li { grid-template-columns: 1fr 44px; white-space: normal; line-height: 1.25; padding: 2px 0; }
  }
  /* a narrow panel: one list under the other */
  @container (max-width: 290px) { .columns { grid-template-columns: 1fr; } }

  /* narrow: a sheet over the bottom bar (the frame #bottom in App.svelte). It scrolls when it is taller than its room. */
  @media (max-width: 620px) {
    #inspector, #inspector.beside {
      position: static; order: 2; flex: 0 1 auto; min-height: 0; width: auto; max-width: none;
      max-height: 46vh; max-height: 46dvh; overscroll-behavior: contain; pointer-events: auto;
    }
  }
  /* low: a sheet on the right, over the bottom bar */
  @media (min-width: 621px) and (max-height: 480px) {
    #inspector, #inspector.beside {
      position: static; grid-column: 2 / 4; grid-row: 1; justify-self: end; align-self: end;
      max-width: calc(100vw - 2 * var(--edge) - 200px); max-height: 100%; overscroll-behavior: contain; pointer-events: auto;
    }
  }
  /* In a small window one panel is shown at a time. While the controls or the charts are open, this one waits:
     the creature stays chosen, and the panel comes back when the other one closes. */
  @media (max-width: 620px), (max-height: 480px) {
    #inspector.under { display: none; }
  }
</style>
