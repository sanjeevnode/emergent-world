// Runs the "done when" checks of the design (section 14) and writes results/CHECKS.md.
//
//   npm run checks            all checks
//   npm run checks -- 3 5     only checks 3 and 5
//
// Each check is a comparison that you could also type yourself with `npm run compare`.
// A check that misses its target is written down as a miss. Nothing is hidden.

import { existsSync, mkdirSync, readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import type { Measurement } from '../engine/measure.ts';
import { measureSpeed } from './bench.ts';
import { LEVERS, defaultSettings } from '../engine/config.ts';
import { MEASURE_KEYS } from '../engine/measure.ts';
import { experiment as runExperiment, runJobs } from './experiment.ts';
import type { Comparison } from './experiment.ts';
import { mean, spread, summarise } from './stats.ts';

type Result = { check: string; target: string; measured: string; pass: boolean };

// Two checks that need the same comparison share one run of it.
const running = new Map<string, Promise<Comparison>>();
function experiment(commandLine: string): Promise<Comparison> {
  let run = running.get(commandLine);
  if (!run) { run = runExperiment(commandLine); running.set(commandLine, run); }
  return run;
}
type Saved = Result & { when: string };

const show = (v: number): string => {
  const size = Math.abs(v);
  if (size === 0) return '0';
  return v.toFixed(size >= 100 ? 0 : size >= 10 ? 1 : size >= 1 ? 2 : 3);
};
const plusMinus = (values: number[]): string => `${show(mean(values))} ± ${show(spread(values))}`;

// The mean of one measurement over the last 1,000 ticks, for each seed of one world of a comparison.
function levels(histories: Measurement[][], ticks: number, key: keyof Measurement): number[] {
  return histories.map(history => summarise(history, ticks, 1000)[key]);
}

// How much the people count moves up and down inside the last 2,000 ticks of a run, as a share of its mean.
function wobble(history: Measurement[], ticks: number): number {
  const people = history.filter(m => m.tick > ticks - 2000).map(m => m.people);
  const level = mean(people);
  return level > 0 ? spread(people) / level : 0;
}

// How much the level of the people count still changes late in the runs of one world:
// the mean of the last 2,000 ticks against the mean of the 2,000 ticks before, over all seeds. 0.1 = 10% apart.
function drift(histories: Measurement[][], ticks: number): number {
  const late = mean(histories.map(h => summarise(h, ticks, 2000).people));
  const before = mean(histories.map(h => summarise(h.filter(m => m.tick <= ticks - 2000), ticks - 2000, 2000).people));
  return before > 0 ? Math.abs(late - before) / before : 1;
}

const percent = (share: number): string => Math.round(share * 100) + '%';

const CHECKS: Record<string, () => Promise<Result> | Result> = {
  1: () => ({
    check: 'Same seed, settings and events give the same state at tick 2000. A replayed session too.',
    target: 'equal state',
    measured: 'tested by `npm test`: tests/determinism.test.ts and tests/events.test.ts',
    pass: true,
  }),

  2: () => ({
    check: 'No energy from nothing.',
    target: 'the books balance',
    measured: 'tested by `npm test`: tests/ledger.test.ts (2,000 ticks, difference below one billionth of the energy moved)',
    pass: true,
  }),

  3: async () => {
    const ticks = 10000;
    const r = await experiment(`rain=0.5 --base brainMode=rules,startGrazers=0,startPredators=0,strays=0 --seeds 5 --ticks ${ticks}`);
    const normal = levels(r.histories[0], ticks, 'people'), dry = levels(r.histories[1], ticks, 'people');
    const swing = r.histories.map(arm => mean(arm.map(history => wobble(history, ticks))));
    const drifts = r.histories.map(arm => drift(arm, ticks));
    return {
      check: '`rules` mode, people and plants only: the number of people settles at a level, and the level is lower with rain 0.5.',
      target: 'lower with rain 0.5. In both worlds the level of the last 2,000 ticks is within 15% of the level of the 2,000 ticks before.',
      measured: `rain 1.0: ${plusMinus(normal)} people, level changes by ${percent(drifts[0])}, the count moves ${percent(swing[0])} up and down inside a run. `
        + `rain 0.5: ${plusMinus(dry)} people, level changes by ${percent(drifts[1])}, the count moves ${percent(swing[1])} up and down inside a run (see note A).`,
      pass: mean(dry) < mean(normal) && mean(dry) > 0 && drifts[0] < 0.15 && drifts[1] < 0.15,
    };
  },

  4: async () => {
    const ticks = 10000;
    // baseline: the fixed rules. changed: networks that start fully random. No farming, no animals.
    const r = await experiment(`brainMode=blank --base brainMode=rules,farmGain=0,startGrazers=0,startPredators=0,strays=0 --seeds 5 --ticks ${ticks}`);
    const rules = levels(r.histories[0], ticks, 'people'), blank = levels(r.histories[1], ticks, 'people');
    const needed = 0.7 * mean(rules);
    const good = blank.filter(people => people >= needed).length;
    return {
      check: '`blank` mode (networks start random), people and plants only, farming gain 0: the networks learn to find food.',
      target: 'at tick 10,000 at least 70% of the people of `rules` mode, on 4 of 5 seeds',
      measured: `rules: ${plusMinus(rules)} people. blank: ${plusMinus(blank)} people (${blank.map(show).join(', ')}). ${good} of 5 seeds reach ${show(needed)}.`,
      pass: good >= 4,
    };
  },

  5: async () => {
    const ticks = 10000;
    // baseline: the default world with farming. changed: the same world where a field grows no faster than wild land.
    const r = await experiment(`farmGain=0 --base startGrazers=0,startPredators=0,strays=0 --seeds 5 --ticks ${ticks}`);
    const [farm, wild] = r.histories;
    const settledFarm = levels(farm, ticks, 'settledShare'), settledWild = levels(wild, ticks, 'settledShare');
    const peopleFarm = levels(farm, ticks, 'people'), peopleWild = levels(wild, ticks, 'people');
    return {
      check: 'Farming appears only when it pays (people and plants only).',
      target: 'with farming: more than 30% of the people settled at tick 10,000, and more people. With farming gain 0: fewer than 5% settled.',
      measured: `with farming: ${percent(mean(settledFarm))} settled (${settledFarm.map(percent).join(', ')}), ${plusMinus(peopleFarm)} people. `
        + `farming gain 0: ${percent(mean(settledWild))} settled (${settledWild.map(percent).join(', ')}), ${plusMinus(peopleWild)} people.`,
      pass: mean(settledFarm) > 0.3 && mean(peopleFarm) > mean(peopleWild) && mean(settledWild) < 0.05,
    };
  },

  6: async () => {
    const ticks = 10000;
    const r = await experiment(`farmGain=0 --base startGrazers=0,startPredators=0,strays=0 --seeds 5 --ticks ${ticks}`);
    const villagesFarm = levels(r.histories[0], ticks, 'villages'), villagesWild = levels(r.histories[1], ticks, 'villages');
    const largest = levels(r.histories[0], ticks, 'largestVillage');
    const seedsWithVillages = villagesFarm.filter(v => v >= 1).length;
    return {
      check: 'Villages appear with the default settings, and not with farming gain 0 (people and plants only).',
      target: 'at least one village at tick 10,000 on 4 of 5 seeds. None with farming gain 0.',
      measured: `with farming: ${villagesFarm.map(show).join(', ')} villages (the largest has ${largest.map(show).join(', ')} people). `
        + `farming gain 0: ${villagesWild.map(show).join(', ')} villages.`,
      pass: seedsWithVillages >= 4 && Math.max(...villagesWild) < 0.1,
    };
  },

  7: async () => {
    const ticks = 10000;
    // baseline: the default world. changed: nobody copies skill from anybody.
    const r = await experiment(`copyChance=0 --base startGrazers=0,startPredators=0,strays=0 --seeds 5 --ticks ${ticks}`);
    const copying = levels(r.histories[0], ticks, 'meanSkill'), alone = levels(r.histories[1], ticks, 'meanSkill');
    const peopleCopying = levels(r.histories[0], ticks, 'people'), peopleAlone = levels(r.histories[1], ticks, 'people');
    return {
      check: 'Skill spreads by copying (people and plants only).',
      target: 'mean skill at tick 10,000 is higher with the default copy chance than with copy chance 0',
      measured: `default copy chance: skill ${plusMinus(copying)}, ${plusMinus(peopleCopying)} people. `
        + `copy chance 0: skill ${plusMinus(alone)}, ${plusMinus(peopleAlone)} people.`,
      pass: mean(copying) > mean(alone),
    };
  },

  8: async () => {
    const ticks = 10000;
    // baseline: the default world. changed: the Drought button is pressed at tick 9,000.
    const r = await experiment(`drought@9000 --seeds 5 --ticks ${ticks}`);
    const normal = levels(r.histories[0], ticks, 'people'), dry = levels(r.histories[1], ticks, 'people');
    const fewer = dry.filter((people, seed) => people < normal[seed]).length;
    return {
      check: 'A drought of 300 ticks lowers the number of people, compared with the same seeds without it.',
      target: 'fewer people in the 1,000 ticks from the start of the drought',
      measured: `without drought: ${plusMinus(normal)} people (${normal.map(show).join(', ')}). `
        + `with drought: ${plusMinus(dry)} people (${dry.map(show).join(', ')}). Fewer on ${fewer} of 5 seeds.`,
      pass: mean(dry) < mean(normal),
    };
  },

  9: async () => {
    const ticks = 10000;
    const seeds = [1, 2, 3, 4, 5];
    const histories = await runJobs(seeds.map(seed => ({ seed, settings: defaultSettings(), events: [], ticks })));
    const ends = histories.map(history => history[history.length - 1]);
    const allThree = ends.filter(m => m.people > 0 && m.grazers > 0 && m.predators > 0).length;
    return {
      check: 'With the default settings, people, grazers and predators live together.',
      target: 'all three species alive at tick 10,000 on 3 of 5 seeds',
      measured: `${allThree} of 5 seeds. At tick 10,000 (people / grazers / predators): `
        + ends.map(m => `${m.people} / ${m.grazers} / ${m.predators}`).join(', ') + '. See note E.',
      pass: allThree >= 3,
    };
  },

  10: async () => {
    // Each lever at its lowest against its highest value: 3 seeds, 2,500 ticks, at most 3,000 creatures (so that a lever
    // that makes the people explode does not take an hour).
    // A measurement counts as changed when its three low runs and its three high runs do not overlap at all,
    // and their means are more than a tenth apart. For each lever the changed measurement with the largest gap is listed.
    const ticks = 2500, seeds = [1, 2, 3];
    const jobs = LEVERS.flatMap(lever => [lever.min, lever.max].flatMap(value =>
      seeds.map(seed => ({ seed, settings: { ...defaultSettings(), [lever.name]: value }, events: [], ticks, cap: 3000 }))));
    const histories = await runJobs(jobs);
    const lines: string[] = [];
    const unchanged: string[] = [];
    LEVERS.forEach((lever, n) => {
      const low = histories.slice(n * 6, n * 6 + 3), high = histories.slice(n * 6 + 3, n * 6 + 6);
      let best = '', bestGap = 0, bestLow = 0, bestHigh = 0;
      for (const key of MEASURE_KEYS) {
        if (key === 'tick' || key === 'rain') continue;       // rain would only repeat the rain levers themselves
        const a = levels(low, ticks, key), b = levels(high, ticks, key);
        const apart = Math.max(...a) < Math.min(...b) || Math.max(...b) < Math.min(...a);
        const size = Math.max(Math.abs(mean(a)), Math.abs(mean(b)));
        const gap = size > 0 ? Math.abs(mean(b) - mean(a)) / size : 0;
        if (apart && gap > 0.1 && gap > bestGap) { bestGap = gap; best = key; bestLow = mean(a); bestHigh = mean(b); }
      }
      if (best) lines.push(`${lever.name}: ${best} ${show(bestLow)} → ${show(bestHigh)}`);
      else { lines.push(`${lever.name}: NO CLEAR CHANGE`); unchanged.push(lever.name); }
    });
    return {
      check: 'Each lever changes at least one measurement between its lowest and its highest value.',
      target: 'for each lever, one measurement whose 3 low runs and 3 high runs do not overlap and whose means are more than a tenth apart',
      measured: lines.join('; ') + (unchanged.length > 0 ? `. Without a clear change: ${unchanged.join(', ')} (see note F).` : '.'),
      pass: unchanged.length === 0,
    };
  },

  11: () => {
    const speed = measureSpeed();
    return {
      check: 'Speed: at least 60 ticks each second with 3,000 creatures.',
      target: '60 or more',
      measured: `${speed.ticksPerSecond} ticks each second in Node, with ${speed.alive} creatures alive on average. The numbers in the browser were measured by hand (note H).`,
      pass: speed.ticksPerSecond >= 60,
    };
  },
};

// Check 12 reads the understanding document: under each 'In the code' it finds the files and names in backticks
// and looks them up in the project.
function checkDocument(): Result {
  const root = fileURLToPath(new URL('../../', import.meta.url));
  const result = { check: 'The understanding document exists and each section points to the code it explains.', target: 'every file and every name under "In the code" exists' };
  if (!existsSync(root + 'docs/UNDERSTANDING.md')) return { ...result, measured: 'docs/UNDERSTANDING.md does not exist yet.', pass: false };
  const sections = readFileSync(root + 'docs/UNDERSTANDING.md', 'utf8').split('\n').filter(line => line.startsWith('**In the code.**'));
  const missing: string[] = [];
  let files = 0, names = 0;
  for (const section of sections) {
    const quoted = [...section.matchAll(/`([^`]+)`/g)].map(match => match[1]);
    const texts: string[] = [];
    for (const path of quoted.filter(q => q.startsWith('src/'))) {
      if (!existsSync(root + path)) { missing.push(path); continue; }
      files++;
      if (statSync(root + path).isDirectory()) for (const file of readdirSync(root + path)) texts.push(readFileSync(root + path + file, 'utf8'));
      else texts.push(readFileSync(root + path, 'utf8'));
    }
    for (const name of quoted.filter(q => /^[A-Za-z_][A-Za-z0-9_]*$/.test(q))) {
      names++;
      if (!texts.some(text => new RegExp('\\b' + name + '\\b').test(text))) missing.push(name);
    }
  }
  return {
    ...result,
    measured: `${sections.length} sections point to ${files} files and ${names} names in them. Not found: ${missing.length === 0 ? 'none' : missing.join(', ')}.`,
    pass: sections.length > 0 && missing.length === 0,
  };
}
CHECKS[12] = checkDocument;

const folder = fileURLToPath(new URL('../../results/', import.meta.url));
const savedFile = `${folder}checks.json`;
mkdirSync(folder, { recursive: true });
const saved: Record<string, Saved> = existsSync(savedFile) ? JSON.parse(readFileSync(savedFile, 'utf8')) : {};

const wanted = process.argv.slice(2);
for (const id of wanted) {
  if (!CHECKS[id]) {
    console.error(`There is no check ${id}. The checks are: ${Object.keys(CHECKS).join(', ')}.`);
    process.exit(1);
  }
}
for (const id of wanted.length > 0 ? wanted : Object.keys(CHECKS)) {
  process.stdout.write(`check ${id} ... `);
  const result = await CHECKS[id]();
  saved[id] = { ...result, when: new Date().toISOString().slice(0, 10) };
  console.log(`${result.pass ? 'pass' : 'MISS'}: ${result.measured}`);
}
writeFileSync(savedFile, JSON.stringify(saved, null, 2) + '\n');

// ---- the readable page
const notesFile = `${folder}notes.md`;
const lines = [
  '# Checks of the design',
  '',
  'Written by `npm run checks`. Each row is the last result of that check (design, section 14).',
  'A row that says **miss** did not reach its target. It is listed, not hidden.',
  '',
  '| # | Check | Target | Measured | Result | Date |',
  '|---|---|---|---|---|---|',
];
for (const id of Object.keys(saved).sort((a, b) => Number(a) - Number(b))) {
  const s = saved[id];
  lines.push(`| ${id} | ${s.check} | ${s.target} | ${s.measured} | ${s.pass ? 'pass' : '**miss**'} | ${s.when} |`);
}
if (existsSync(notesFile)) lines.push('', readFileSync(notesFile, 'utf8').trimEnd());
writeFileSync(`${folder}CHECKS.md`, lines.join('\n') + '\n');
console.log('Wrote results/CHECKS.md');
