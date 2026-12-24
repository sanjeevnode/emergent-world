<script lang="ts">
  import { FIXED, LEVERS, LEVER_GROUPS } from '../../engine/config.ts';
  import type { Lever } from '../../engine/config.ts';
  import { drought, plague, resetLevers, setLever, sim } from '../sim.svelte.ts';

  // As many digits after the point as the lever's step has.
  function show(lever: Lever, value: number): string {
    if (lever.choices) return lever.choices[value - lever.min];
    const text = String(lever.step);
    const digits = text.includes('.') ? text.length - text.indexOf('.') - 1 : 0;
    return value.toFixed(digits);
  }
</script>

<aside id="levers" class="panel" aria-label="Levers">
  <header>
    <h2 class="title">Levers</h2>
    <button class="btn plain" onclick={resetLevers}>Defaults</button>
  </header>

  <div class="events">
    <button class="btn" onclick={drought}>Drought</button>
    <p class="quiet num">
      {sim.droughtLeft > 0 ? `${sim.droughtLeft} ticks left` : `Rain times ${FIXED.droughtFactor} for ${FIXED.droughtTicks} ticks`}
    </p>
    <button class="btn" onclick={plague}>Plague</button>
    <p class="quiet num">
      {sim.plagueLeft > 0 ? `${sim.plagueLeft} ticks left` : `Disease times ${FIXED.plagueFactor} for ${FIXED.plagueTicks} ticks`}
    </p>
  </div>

  {#each LEVER_GROUPS as group}
    {@const levers = LEVERS.filter(l => l.group === group)}
    <section>
      <h3>{group}</h3>
      {#if levers[0].applies === 'newWorld'}
        <p class="quiet later">Used when you press New world.</p>
      {/if}
      {#each levers as lever}
        {@const value = sim.levers[lever.name]}
        <div class="lever">
          <label for="lever-{lever.name}">{lever.label}</label>
          <output class="num" for="lever-{lever.name}">{show(lever, value)}</output>
          {#if lever.choices}
            <div class="choice" role="group" aria-label={lever.label} id="lever-{lever.name}">
              {#each lever.choices as word, k}
                <button class="ib word" aria-pressed={value === lever.min + k} onclick={() => setLever(lever.name, lever.min + k)}>{word}</button>
              {/each}
            </div>
          {:else}
            <input
              id="lever-{lever.name}" type="range" min={lever.min} max={lever.max} step={lever.step} {value}
              oninput={e => setLever(lever.name, Number(e.currentTarget.value))}
            />
          {/if}
          <p class="hint">{lever.hint}</p>
        </div>
      {/each}
    </section>
  {/each}
</aside>

<style>
  #levers {
    position: fixed; z-index: 4; top: calc(var(--edge) + 44px); right: var(--edge); bottom: calc(var(--edge) + 160px);
    width: 304px; max-width: calc(100vw - 32px); overflow-y: auto; overscroll-behavior: contain; padding: 0 16px 14px;
  }
  header { position: sticky; top: 0; z-index: 1; display: flex; align-items: center; justify-content: space-between; padding: 12px 0 10px; background: var(--paper); box-shadow: 0 1px 0 var(--rule); }
  .events { display: grid; grid-template-columns: auto 1fr; align-items: center; gap: 8px 10px; padding: 12px 0 4px; }
  .events .btn { justify-content: center; }

  section { padding-top: 14px; }
  h3 { margin: 0 0 2px; font: 650 15px/1.2 var(--display); }
  .later { font-size: 12.5px; }

  .lever { display: grid; grid-template-columns: 1fr auto; align-items: baseline; gap: 0 10px; padding-top: 9px; }
  .lever label { font-weight: 600; font-size: 14px; }
  .lever output { font-size: 13.5px; color: var(--ink-2); }
  .lever input, .lever .choice, .lever .hint { grid-column: 1 / -1; }
  .hint { margin-top: 1px; font-size: 12.5px; line-height: 1.35; color: var(--ink-2); }
  .choice { display: flex; gap: 2px; margin: 4px 0 2px; box-shadow: inset 0 0 0 1px var(--rule); width: max-content; }
  .choice .ib { height: 32px; min-width: 0; padding: 0 11px; font-size: 13.5px; }

  /* the slider: a thin line and a small upright block. No round parts. */
  input[type="range"] { appearance: none; -webkit-appearance: none; width: 100%; height: 22px; margin: 0; background: transparent; cursor: pointer; }
  input[type="range"]::-webkit-slider-runnable-track { height: 2px; background: rgba(43, 42, 39, 0.28); }
  input[type="range"]::-moz-range-track { height: 2px; background: rgba(43, 42, 39, 0.28); }
  input[type="range"]::-webkit-slider-thumb { -webkit-appearance: none; width: 9px; height: 18px; margin-top: -8px; background: var(--ink); border: 0; border-radius: 0; }
  input[type="range"]::-moz-range-thumb { width: 9px; height: 18px; background: var(--ink); border: 0; border-radius: 0; }
  input[type="range"]:hover::-webkit-slider-thumb { background: var(--leaf); }
  input[type="range"]:focus-visible { outline: 2px solid var(--leaf); outline-offset: 2px; }
</style>
