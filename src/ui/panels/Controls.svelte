<script module lang="ts">
  // Which groups are open. It is kept outside the panel, so that the panel looks the same when it is opened again.
  const open: Record<string, boolean> = $state({ Events: true });
</script>

<script lang="ts">
  import { FIXED, LEVERS } from '../../engine/config.ts';
  import type { Lever, LeverGroup } from '../../engine/config.ts';
  import { ICONS } from '../icons.ts';
  import { SPEEDS, showsDays } from '../pace.ts';
  import { cleanSeed, drought, newWorld, plague, resetLevers, setLever, sim } from '../sim.svelte.ts';

  // The groups of levers that change the running world at once, and one line about each.
  const NOW_GROUPS: { name: LeverGroup; about: string }[] = [
    { name: 'Climate', about: 'Rain and seasons' },
    { name: 'Land', about: 'Plants, fields and soil' },
    { name: 'People', about: 'Food stores, ideas and learning' },
    { name: 'Life', about: 'Life span, disease, mutation and animals' },
  ];
  // The groups of levers that only a new world uses.
  const START_GROUPS: LeverGroup[] = ['Map', 'Start'];

  const leversOf = (group: LeverGroup) => LEVERS.filter(l => l.group === group);

  // As many digits after the point as the lever's step has.
  function show(lever: Lever, value: number): string {
    if (lever.choices) return lever.choices[value - lever.min];
    const text = String(lever.step);
    const digits = text.includes('.') ? text.length - text.indexOf('.') - 1 : 0;
    return value.toFixed(digits);
  }

  let seedText = $state(String(sim.seed));

  function start(event: SubmitEvent) {
    event.preventDefault();
    newWorld(cleanSeed(seedText));
    seedText = String(sim.seed);
  }

  // true when the picture shows the days of the world at the chosen speed
  const daysShown = $derived(showsDays(SPEEDS[sim.speed].daysPerSecond));

  // A group that opens near the bottom of the panel would open out of sight. So the panel scrolls to it.
  function reveal(event: Event) {
    const group = event.currentTarget as HTMLDetailsElement;
    const panel = group.parentElement;
    if (!group.open || !panel) return;
    const room = panel.getBoundingClientRect(), box = group.getBoundingClientRect();
    if (box.bottom <= room.bottom) return;
    const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
    // a group that is taller than the panel shows its heading, a shorter one shows all of itself
    group.scrollIntoView({ block: box.height > room.height - 60 ? 'start' : 'end', behavior: calm ? 'auto' : 'smooth' });
  }
</script>

<!-- the heading of a group: its name, one line about it, and a small arrow -->
{#snippet head(name: string, about: string)}
  <summary>
    <h3>{name}</h3>
    <span class="about">{about}</span>
    <svg viewBox="0 0 24 24" aria-hidden="true"><path d={ICONS.down} /></svg>
  </summary>
{/snippet}

{#snippet row(lever: Lever)}
  <div class="lever">
    <label for="lever-{lever.name}">{lever.label}</label>
    <output class="num" for="lever-{lever.name}">{show(lever, sim.levers[lever.name])}</output>
    {#if lever.choices}
      <div class="choice" role="group" aria-label={lever.label} id="lever-{lever.name}">
        {#each lever.choices as word, k}
          <button class="ib word" aria-pressed={sim.levers[lever.name] === lever.min + k} onclick={() => setLever(lever.name, lever.min + k)}>{word}</button>
        {/each}
      </div>
    {:else}
      <input
        id="lever-{lever.name}" type="range" min={lever.min} max={lever.max} step={lever.step} value={sim.levers[lever.name]}
        oninput={e => setLever(lever.name, Number(e.currentTarget.value))}
      />
    {/if}
    <p class="hint">{lever.hint}</p>
  </div>
{/snippet}

<aside id="controls" class="panel" aria-label="Controls">
  <header>
    <h2 class="title">Controls</h2>
    <button class="btn plain" title="Sets every slider back to the value it starts with" onclick={resetLevers}>Defaults</button>
  </header>

  <!-- no control: the words for time that the page uses, and what each stop of the speed slider means -->
  <details bind:open={open['Time']} ontoggle={reveal}>
    {@render head('Time', 'What a day is, and what the speeds mean')}
    <div class="body">
      <p class="hint">
        The world moves in steps. In one step every creature acts once: it walks one cell or works its field, and it eats.
        The plants grow a little, and every creature gets one step older.
      </p>
      <p class="hint">
        The page calls one step a day, because a year has {FIXED.yearLength} of them. A year is one round of the dry and the wet season.
      </p>
      <p class="hint">The speed says how many days pass in one second on your screen:</p>
      <table class="speeds">
        <tbody>
          {#each SPEEDS as stop, k (stop.label)}
            <tr class={{ on: k === sim.speed }}><th scope="row">{stop.label}</th><td>{stop.says}</td></tr>
          {/each}
        </tbody>
      </table>
    </div>
  </details>

  <details bind:open={open['New world']} ontoggle={reveal}>
    {@render head('New world', 'Seed, map and who lives there at the start')}
    <div class="body">
      <form onsubmit={start}>
        <label for="seed">Seed</label>
        <input id="seed" class="field" type="text" inputmode="numeric" autocomplete="off" bind:value={seedText} />
        <button class="btn" type="submit">New world</button>
      </form>
      <p class="hint">The seed is the number the world is made from. The same seed with the same settings makes the same world again.</p>
      <p class="hint">The settings below are used when you press New world.</p>
      {#each START_GROUPS as group}
        <h4>{group}</h4>
        {#each leversOf(group) as lever}
          {@render row(lever)}
        {/each}
      {/each}
    </div>
  </details>

  <details bind:open={open['Events']} ontoggle={reveal}>
    {@render head('Events', 'Drought and plague')}
    <div class="body events">
      <button class="btn" onclick={drought}>Drought</button>
      <p class="quiet num">
        {sim.droughtLeft > 0 ? `${sim.droughtLeft} days left` : `Rain times ${FIXED.droughtFactor} for ${FIXED.droughtTicks} days`}
      </p>
      <button class="btn" onclick={plague}>Plague</button>
      <p class="quiet num">
        {sim.plagueLeft > 0 ? `${sim.plagueLeft} days left` : `Disease times ${FIXED.plagueFactor} for ${FIXED.plagueTicks} days`}
      </p>
    </div>
  </details>

  {#each NOW_GROUPS as group}
    <details bind:open={open[group.name]} ontoggle={reveal}>
      {@render head(group.name, group.about)}
      <div class="body">
        {#each leversOf(group.name) as lever}
          {@render row(lever)}
        {/each}
      </div>
    </details>
  {/each}

  <details bind:open={open['Sky']} ontoggle={reveal}>
    {@render head('Sky', 'Day and night in the picture')}
    <div class="body">
      <div class="lever">
        <span class="label" id="day-night">Day and night</span>
        <output class="num">{sim.dayNight ? 'on' : 'off'}</output>
        <div class="choice" role="group" aria-labelledby="day-night">
          <button class="ib word" aria-pressed={!sim.dayNight} onclick={() => (sim.dayNight = false)}>off</button>
          <button class="ib word" aria-pressed={sim.dayNight} onclick={() => (sim.dayNight = true)}>on</button>
        </div>
        <p class="hint">
          The sun rises and sets once in each day of the world. You see it at the speed "{SPEEDS[0].label}", where {SPEEDS[0].says}.
          At the faster speeds a day is too short to show, and the light stays at noon.
          Only the picture changes: the rules of the world do not know day and night.
        </p>
        {#if sim.dayNight}
          <p class="hint now">{daysShown ? 'At this speed you see each day.' : 'At this speed the light stays at noon.'}</p>
        {/if}
      </div>
    </div>
  </details>
</aside>

<style>
  /* The panel is as tall as its groups need, up to the room between the counts above and the zoom buttons below. */
  #controls {
    position: fixed; z-index: 4; top: calc(var(--edge) + 44px); right: var(--edge);
    max-height: calc(100vh - 2 * var(--edge) - 204px); max-height: calc(100dvh - 2 * var(--edge) - 204px);
    width: 304px; max-width: calc(100vw - 32px); overflow-y: auto; overscroll-behavior: contain; padding: 0 16px 4px;
  }
  header {
    position: sticky; top: 0; z-index: 1; display: flex; align-items: center; justify-content: space-between;
    padding: 12px 0 10px; background: var(--paper); box-shadow: 0 1px 0 var(--rule);
  }

  /* a group: a heading that opens and closes what is under it */
  details { scroll-margin: 58px 0 4px; }      /* when the panel scrolls to a group, the group stays clear of the panel's heading */
  details + details { box-shadow: 0 -1px 0 var(--rule); }
  summary {
    display: grid; grid-template-columns: 1fr 24px; align-items: center; gap: 0 8px;
    padding: 10px 0; cursor: pointer; list-style: none; user-select: none;
  }
  summary::-webkit-details-marker { display: none; }
  summary:hover h3 { color: var(--leaf); }
  summary:focus-visible { outline: 2px solid var(--leaf); outline-offset: 2px; }
  h3 { font: 650 16px/1.2 var(--display); }
  .about { grid-column: 1; font-size: 12.5px; line-height: 1.35; color: var(--ink-2); }
  summary svg {
    grid-column: 2; grid-row: 1 / 3; width: 24px; height: 24px; fill: none; stroke: var(--ink-2); stroke-width: 1.8;
    stroke-linecap: round; stroke-linejoin: round; transition: transform 0.2s;
  }
  details[open] > summary svg { transform: rotate(180deg); }
  .body { padding: 0 0 14px; }

  form { display: flex; align-items: center; gap: 8px; padding-top: 2px; }
  form label { font-weight: 600; font-size: 14px; }
  form .field { flex: 1; min-width: 0; width: auto; }
  h4 { margin-top: 14px; font: 650 14px/1.2 var(--display); color: var(--ink-2); box-shadow: 0 1px 0 var(--rule); padding-bottom: 4px; }

  .events { display: grid; grid-template-columns: auto 1fr; align-items: center; gap: 8px 10px; padding-top: 2px; }
  .events .btn { justify-content: center; }

  .lever { display: grid; grid-template-columns: 1fr auto; align-items: baseline; gap: 0 10px; padding-top: 9px; }
  .lever label, .lever .label { font-weight: 600; font-size: 14px; }
  .lever output { font-size: 13.5px; color: var(--ink-2); }
  .lever input, .lever .choice, .lever .hint { grid-column: 1 / -1; }
  .hint { margin-top: 1px; font-size: 12.5px; line-height: 1.35; color: var(--ink-2); }
  form + .hint { margin-top: 8px; }
  .hint + .hint { margin-top: 6px; }
  .speeds { margin-top: 6px; border-collapse: collapse; font-size: 13px; line-height: 1.5; }
  .speeds th { padding: 0 14px 0 0; text-align: left; font-weight: 600; white-space: nowrap; }
  .speeds td { padding: 0; color: var(--ink-2); }
  .speeds tr.on th, .speeds tr.on td { color: var(--leaf); }
  .hint.now { margin-top: 6px; color: var(--ink); }
  .choice { display: flex; gap: 2px; margin: 4px 0 2px; box-shadow: inset 0 0 0 1px var(--rule); width: max-content; }
  .choice .ib { height: 32px; min-width: 0; padding: 0 11px; font-size: 13.5px; }
</style>
