// For one lever: which measurement shows its effect most surely?
// Check 10 asks that five worlds at the lever's lowest value and five at its highest do not overlap at all.
// With so few worlds a lever with a real effect misses now and then. Before a row of check 10 is named, this tool
// runs many worlds at both ends of the lever and counts, for every measurement and several stretches of ticks,
// in how many ways to pick five worlds against five the two groups would be clearly apart.
//
//   node tools/scan.ts mutation seeds=101-120 ticks=4000
//
// seeds=101-120 runs twenty worlds for each end (these are the seeds for trying things out: never the seeds of
// check 10 itself). ticks= is how long each world runs. min.mutation=0 and max.mutation=3 try other ends.
// It prints the twelve steadiest rows. "room" is the gap between the two groups, in units of the larger spread:
// below 0 the groups overlap, and a row with a room of 1 or more is a safe one.
// It runs in one process: forty worlds of 4,000 ticks take some minutes.
import { LEVERS, defaultSettings } from '../src/engine/config.ts';
import { MEASURE_KEYS } from '../src/engine/measure.ts';
import { runWorld } from '../src/engine/run.ts';
import { mean, spread } from '../src/cli/stats.ts';

const CAP = 3000;            // the most creatures in a world, as in check 10
const [name, ...rest] = process.argv.slice(2);
const lever = LEVERS.find(l => l.name === name);
if (!lever) throw new Error(`Name a lever first, for example: node tools/scan.ts mutation seeds=101-120. The levers are: ${LEVERS.map(l => l.name).join(', ')}.`);
let seeds: number[] = [], ticks = 4000, low = lever.min, high = lever.max;
for (const arg of rest) {
  const [k, v] = arg.split('=');
  if (k === 'seeds') { const [first, end = first] = v.split('-').map(Number); for (let s = first; s <= end; s++) seeds.push(s); }
  else if (k === 'ticks') ticks = Number(v);
  else if (k === 'min.' + name) low = Number(v);
  else if (k === 'max.' + name) high = Number(v);
  else throw new Error('unknown ' + arg);
}
if (seeds.length < 10) throw new Error('Give at least ten seeds, for example seeds=101-120: five against five are picked from them.');

// the stretches of ticks that are looked at: the ones check 10 uses, as far as the worlds run long enough
const WINDOWS: [number, number][] = [[300, 600], [1500, 2500], [0, 2500], [3000, 4000], [2000, 4000], [0, 4000], [5000, 6000], [0, 6000]];
const windows = WINDOWS.filter(([, to]) => to <= ticks);
const keys = MEASURE_KEYS.filter(k => k !== 'tick' && k !== 'rain');

// the mean of every measurement in every stretch, for one world
function levels(seed: number, value: number): Record<string, number> {
  const history = runWorld(seed, { ...defaultSettings(), [lever!.name]: value }, [], ticks, CAP).history;
  const out: Record<string, number> = {};
  for (const [from, to] of windows) {
    const rows = history.filter(m => m.tick > from && m.tick <= to);
    for (const key of keys) out[`${key}, ticks ${from + 1} to ${to}`] = mean(rows.map(m => m[key] as number));
  }
  return out;
}
const started = performance.now();
const atLow = seeds.map(seed => levels(seed, low)), atHigh = seeds.map(seed => levels(seed, high));

// the rule of check 10 (clearlyApart in src/cli/checks.ts)
function clearlyApart(a: number[], b: number[]): boolean {
  const apart = Math.max(...a) < Math.min(...b) || Math.max(...b) < Math.min(...a);
  const size = Math.max(Math.abs(mean(a)), Math.abs(mean(b)));
  return apart && size > 0 && Math.abs(mean(b) - mean(a)) / size > 0.1;
}
// 4,000 ways to pick five worlds for each side. The picks come from a small generator with a fixed start,
// so the tool prints the same numbers each time.
let state = 12345;
const next = (n: number): number => { state = (Math.imul(state, 1103515245) + 12345) >>> 0; return state % n; };
function pick(values: number[]): number[] {
  const left = values.slice(), out: number[] = [];
  for (let k = 0; k < 5; k++) out.push(left.splice(next(left.length), 1)[0]);
  return out;
}
const show = (v: number): string => { const s = Math.abs(v); return s === 0 ? '0' : v.toFixed(s >= 100 ? 0 : s >= 10 ? 1 : s >= 1 ? 2 : 3); };
const found = Object.keys(atLow[0]).map(row => {
  const a = atLow.map(w => w[row]), b = atHigh.map(w => w[row]);
  let clear = 0;
  for (let n = 0; n < 4000; n++) if (clearlyApart(pick(a), pick(b))) clear++;
  const gap = Math.max(Math.min(...a) - Math.max(...b), Math.min(...b) - Math.max(...a));
  const wide = Math.max(spread(a), spread(b));
  return { row, clear: clear / 4000, room: wide > 0 ? gap / wide : gap > 0 ? 99 : 0, a, b };
}).sort((p, q) => q.clear - p.clear || q.room - p.room);

console.log(`${lever.name} ${low} against ${high}, seeds ${seeds[0]} to ${seeds[seeds.length - 1]}, ${ticks} ticks (${((performance.now() - started) / 1000).toFixed(0)} s).`);
console.log('The steadiest rows: clear in this share of the picks of five against five, the room between the groups, and the two groups.');
for (const f of found.slice(0, 12)) {
  console.log(`${String(Math.round(100 * f.clear)).padStart(4)}%  room ${f.room.toFixed(2).padStart(6)}  ${f.row}: ${show(mean(f.a))} (${show(Math.min(...f.a))} to ${show(Math.max(...f.a))}) against ${show(mean(f.b))} (${show(Math.min(...f.b))} to ${show(Math.max(...f.b))})`);
}
