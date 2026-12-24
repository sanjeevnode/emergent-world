// Check 10 for single levers, on seeds of your choice, with the number of every seed.
// For tuning: it shows how steady the effect of a lever is, before check 10 names a measurement for it.
//
//   node tools/levers.ts soilRecover:tilledCells:6000 mutation:grazers seeds=101-105 also=1
//
// A lever is written as name:measurement:ticks:last. ticks is how long the worlds run, last is how many ticks at the
// end the measurement is averaged over. Both can be left out: then they are 2500 and 1000, as in check 10.
// The measurement can be left out too: then it is people.
// seeds=101-105 runs seeds 101 to 105, and that is also what runs without seeds=. Here seeds=5 means seed 5 alone,
// not five seeds as in the two other tools. Use at least five seeds: with one seed, any two numbers that are
// more than a tenth apart count as clearly apart.
// also=1 lists every other measurement that is clearly apart.
// min.mutation=0.05 and max.mutation=0.3 try another lowest or highest value of a lever.
// base.strays=0 changes a lever in all worlds. F.x, P.x, G.x and D.x set numbers that are not levers, as in tools/probe.ts.
//
// Do not use the seeds of check 10 itself here (see `seeds` in check 10 of src/cli/checks.ts). A measurement that was
// chosen after a look at those seeds proves nothing on them.
// shortcut: it writes into the constants of config.ts with a cast, so it is not type-checked. A tool for tuning only.
import { FIXED, LEVERS, SPECIES, defaultSettings } from '../src/engine/config.ts';
import { MEASURE_KEYS } from '../src/engine/measure.ts';
import type { Measurement } from '../src/engine/measure.ts';
import { runWorld } from '../src/engine/run.ts';
import { mean, spread, summarise } from '../src/cli/stats.ts';

const CAP = 3000;        // at most this many creatures, as in check 10

// A wrong name stops the tool. Without this, the worlds would run with the default value and say nothing.
function leverNamed(name: string): string {
  if (!LEVERS.some(l => l.name === name)) throw new Error(`There is no lever named "${name}". The levers are: ${LEVERS.map(l => l.name).join(', ')}.`);
  return name;
}
function known(table: object, name: string): string {
  if (!(name in table)) throw new Error(`There is no number named "${name}" there. The numbers are: ${Object.keys(table).join(', ')}.`);
  return name;
}
let seeds = [101, 102, 103, 104, 105], also = false;
const wanted: { name: string; key: keyof Measurement; ticks: number; last: number }[] = [];
const lowest: Record<string, number> = {}, highest: Record<string, number> = {}, base: Record<string, number> = {};
for (const arg of process.argv.slice(2)) {
  const equals = arg.indexOf('=');
  const k = equals < 0 ? arg : arg.slice(0, equals), value = Number(arg.slice(equals + 1));
  if (equals < 0) {
    const [name, key = 'people', ticks = '2500', last = '1000'] = arg.split(':');
    if (!MEASURE_KEYS.includes(key as keyof Measurement)) throw new Error(`There is no measurement "${key}". The measurements are: ${MEASURE_KEYS.join(', ')}.`);
    wanted.push({ name, key: key as keyof Measurement, ticks: Number(ticks), last: Number(last) });
  } else if (k === 'seeds') {
    const [first, end = first] = arg.slice(equals + 1).split('-').map(Number);
    seeds = [];
    for (let seed = first; seed <= end; seed++) seeds.push(seed);
  }
  else if (k === 'also') also = value === 1;
  else if (k.startsWith('min.')) lowest[leverNamed(k.slice(4))] = value;
  else if (k.startsWith('max.')) highest[leverNamed(k.slice(4))] = value;
  else if (k.startsWith('base.')) base[leverNamed(k.slice(5))] = value;
  else if (k.startsWith('P.')) (SPECIES[0] as any)[known(SPECIES[0], k.slice(2))] = value;
  else if (k.startsWith('G.')) (SPECIES[1] as any)[known(SPECIES[1], k.slice(2))] = value;
  else if (k.startsWith('D.')) (SPECIES[2] as any)[known(SPECIES[2], k.slice(2))] = value;
  else if (k.startsWith('F.')) (FIXED as any)[known(FIXED, k.slice(2))] = value;
  else throw new Error('unknown ' + arg);
}
if (wanted.length === 0) throw new Error('Name at least one lever, for example: node tools/levers.ts rain:people seeds=101-105');

const show = (v: number): string => {
  const size = Math.abs(v);
  if (size === 0) return '0';
  return v.toFixed(size >= 100 ? 0 : size >= 10 ? 1 : size >= 1 ? 2 : 3);
};

// The rule of check 10 (clearlyApart in src/cli/checks.ts): no low run lies inside the range of the high runs,
// or the other way round, and the means are more than a tenth apart.
function clearlyApart(low: number[], high: number[]): boolean {
  const apart = Math.max(...low) < Math.min(...high) || Math.max(...high) < Math.min(...low);
  const size = Math.max(Math.abs(mean(low)), Math.abs(mean(high)));
  return apart && size > 0 && Math.abs(mean(high) - mean(low)) / size > 0.1;
}

for (const { name, key, ticks, last } of wanted) {
  const lever = LEVERS.find(l => l.name === name);
  if (!lever) throw new Error(`There is no lever named "${name}". The levers are: ${LEVERS.map(l => l.name).join(', ')}.`);
  const from = lowest[name] ?? lever.min, to = highest[name] ?? lever.max;
  const started = performance.now();
  const run = (value: number) => seeds.map(seed =>
    summarise(runWorld(seed, { ...defaultSettings(), ...base, [name]: value } as any, [], ticks, CAP).history, ticks, last));
  const low = run(from), high = run(to);
  const a = low.map(s => s[key]), b = high.map(s => s[key]);
  console.log(`${name} ${from} against ${to}: ${key}, mean of ticks ${ticks - last + 1} to ${ticks}, seeds ${seeds[0]} to ${seeds[seeds.length - 1]}: ${clearlyApart(a, b) ? 'clearly apart' : 'NOT CLEAR'}`);
  console.log(`  lowest value:  ${a.map(show).join(', ')}   (${show(mean(a))} ± ${show(spread(a))})`);
  console.log(`  highest value: ${b.map(show).join(', ')}   (${show(mean(b))} ± ${show(spread(b))})`);
  if (also) {
    const others = MEASURE_KEYS.filter(k => k !== 'tick' && k !== 'rain' && k !== key && clearlyApart(low.map(s => s[k]), high.map(s => s[k])));
    console.log(`  also clearly apart: ${others.map(k => `${k} ${show(mean(low.map(s => s[k])))} → ${show(mean(high.map(s => s[k])))}`).join('; ') || 'nothing'}`);
  }
  console.log(`  done in ${((performance.now() - started) / 1000).toFixed(0)} s`);
}
