// The compare command: runs the default world and a changed world with the same seeds
// and prints each measurement as mean ± spread for both. See args.ts for how to write a comparison.
//
//   npm run compare -- rain=0.5 --seeds 8 --ticks 10000

import { mkdirSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { MEASURE_KEYS } from '../engine/measure.ts';
import type { Measurement } from '../engine/measure.ts';
import { parseArgs } from './args.ts';
import type { CompareArgs } from './args.ts';
import { runComparison } from './experiment.ts';
import { mean, spread, summarise } from './stats.ts';

// A number with about three meaningful digits.
function show(v: number): string {
  const size = Math.abs(v);
  if (size === 0) return '0';
  return v.toFixed(size >= 100 ? 0 : size >= 10 ? 1 : size >= 1 ? 2 : 3);
}

function toCsv(history: Measurement[]): string {
  const lines = [MEASURE_KEYS.join(',')];
  for (const m of history) lines.push(MEASURE_KEYS.map(key => m[key]).join(','));
  return lines.join('\n') + '\n';
}

let args: CompareArgs;
try {
  args = parseArgs(process.argv.slice(2));
} catch (error) {
  console.error((error as Error).message);
  process.exit(1);
}

console.log(`Comparing ${args.seeds} seeds, ${args.ticks} ticks each. The numbers are means over the last ${args.last} ticks.`);
const result = await runComparison(args, (done, all) => process.stderr.write(`\r  run ${done} of ${all} done`));
process.stderr.write('\n');

// one summary line for each run, then mean and spread between the seeds
const summaries = result.histories.map(arm => arm.map(history => summarise(history, args.ticks, args.last)));
console.log('');
console.log(`${'measurement'.padEnd(18)}${'baseline'.padStart(20)}${'changed'.padStart(20)}`);
for (const key of MEASURE_KEYS) {
  if (key === 'tick') continue;
  const cells = summaries.map(arm => {
    const values = arm.map(s => s[key]);
    return `${show(mean(values))} ± ${show(spread(values))}`.padStart(20);
  });
  console.log(`${key.padEnd(18)}${cells.join('')}`);
}

// the numbers of every run, and the settings next to them
const folder = fileURLToPath(new URL('../../results/', import.meta.url));
mkdirSync(folder, { recursive: true });
result.arms.forEach((arm, a) => {
  result.histories[a].forEach((history, s) => writeFileSync(`${folder}${args.name}-${arm.label}-seed${s + 1}.csv`, toCsv(history)));
});
writeFileSync(`${folder}${args.name}.settings.json`, JSON.stringify({ args, arms: result.arms }, null, 2) + '\n');
console.log('');
console.log(`Saved ${args.seeds * 2} files with the numbers of each run, and the settings, as results/${args.name}-*.`);
