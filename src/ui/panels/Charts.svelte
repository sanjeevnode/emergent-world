<script lang="ts">
  import type { Measurement } from '../../engine/measure.ts';
  import { drawChart } from '../chart.ts';
  import { getHistory, sim } from '../sim.svelte.ts';

  type Line = { key: keyof Measurement; label: string; colour: string };
  type Chart = { title: string; lines: Line[]; top?: number; percent?: boolean };

  const CHARTS: Chart[] = [
    { title: 'Creatures', lines: [
      { key: 'people', label: 'people', colour: '#d9552e' },
      { key: 'grazers', label: 'grazers', colour: '#b98a3e' },
      { key: 'predators', label: 'predators', colour: '#4a4658' },
    ] },
    { title: 'Villages', lines: [
      { key: 'villages', label: 'villages', colour: '#2f6b3c' },
      { key: 'bridges', label: 'bridges', colour: '#a5713f' },
    ] },
    { title: 'Settled people', percent: true, top: 1, lines: [{ key: 'settledShare', label: 'share that stays in one place', colour: '#2f6b3c' }] },
    { title: 'Skill', lines: [
      { key: 'meanSkill', label: 'mean', colour: '#7a4bb0' },
      { key: 'maxSkill', label: 'highest', colour: '#c3a9e6' },
    ] },
    // the pace that the networks choose (engine/clock.ts): of all creatures, not only of the people
    { title: 'Pace', percent: true, lines: [
      { key: 'restShare', label: 'ticks at rest', colour: '#5b6fb0' },
      { key: 'hurryShare', label: 'walks in a hurry', colour: '#d9552e' },
    ] },
    { title: 'Rich-poor gap', top: 1, lines: [{ key: 'gini', label: '0 is equal, 1 is one family owns all', colour: '#a3261b' }] },
    { title: 'Rain', lines: [{ key: 'rain', label: '1 is normal', colour: '#3f7fb8' }] },
  ];

  let canvases: HTMLCanvasElement[] = $state([]);
  let latest: string[] = $state(CHARTS.map(() => ''));

  function show(value: number, chart: Chart): string {
    if (chart.percent) return Math.round(value * 100) + '%';
    return Number.isInteger(value) ? value.toLocaleString('en') : value.toFixed(2);
  }

  // Redraws when a new record of the measurements has arrived.
  $effect(() => {
    void sim.lastRecord;
    void sim.worldVersion;
    const history = getHistory();
    const ticks = history.map(m => m.tick);
    CHARTS.forEach((chart, c) => {
      const canvas = canvases[c];
      if (!canvas) return;
      drawChart(canvas, ticks, chart.lines.map(line => ({ values: history.map(m => m[line.key]), colour: line.colour })), chart.top);
      const last = history[history.length - 1];
      latest[c] = last ? show(last[chart.lines[0].key], chart) : '';
    });
  });
</script>

<!-- with the panel of the controls open, the charts end where that panel begins -->
<section id="charts" class={['panel', { beside: sim.showControls }]} aria-label="Charts over time">
  {#each CHARTS as chart, c}
    <figure>
      <figcaption>
        <b>{chart.title}</b>
        <span class="num">{latest[c]}</span>
      </figcaption>
      <canvas bind:this={canvases[c]} aria-hidden="true"></canvas>
      <p class="key">
        {#each chart.lines as line}
          <span><i style:background={line.colour}></i>{line.label}</span>
        {/each}
      </p>
    </figure>
  {/each}
</section>

<style>
  #charts {
    position: fixed; z-index: 6; left: var(--edge); right: calc(var(--edge) + 60px); bottom: calc(var(--edge) + 60px);
    display: grid; grid-template-columns: repeat(7, minmax(0, 1fr)); gap: 4px 18px; padding: 12px 16px 10px;
  }
  #charts.beside { right: calc(var(--edge) + 312px); grid-template-columns: repeat(4, minmax(0, 1fr)); }
  figure { margin: 0; min-width: 0; }
  figcaption { display: flex; justify-content: space-between; align-items: baseline; gap: 8px; font-size: 13.5px; }
  figcaption b { font: 650 14.5px/1.2 var(--display); white-space: nowrap; }
  figcaption span { color: var(--ink-2); }
  canvas { display: block; width: 100%; height: 62px; margin-top: 4px; }
  .key { display: flex; flex-wrap: wrap; gap: 0 10px; margin-top: 4px; font-size: 12.5px; line-height: 1.3; color: var(--ink-2); }
  .key span { display: inline-flex; align-items: center; gap: 5px; }
  .key i { width: 10px; height: 3px; flex: none; }
  @media (max-width: 1100px) { #charts, #charts.beside { grid-template-columns: repeat(4, minmax(0, 1fr)); } }
  @media (max-width: 620px) {
    #charts, #charts.beside { grid-template-columns: repeat(2, minmax(0, 1fr)); }
    #charts { right: var(--edge); }
  }
</style>
