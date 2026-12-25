// Runs the "done when" checks of the design (section 14) and writes results/CHECKS.md.
//
//   npm run checks            all checks (about half an hour)
//   npm run checks 3 5        only checks 3 and 5
//
// Each check is a comparison that you could also type yourself with `npm run compare`.
// A check that misses its target is written down as a miss. Nothing is hidden.

import { execSync, spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { LEVERS, defaultSettings } from '../engine/config.ts';
import type { LeverName } from '../engine/config.ts';
import { MEASURE_KEYS } from '../engine/measure.ts';
import type { Measurement } from '../engine/measure.ts';
import { measureSpeed } from './bench.ts';
import { experiment as runExperiment, runJobs } from './experiment.ts';
import type { Comparison } from './experiment.ts';
import { mean, spread, summarise } from './stats.ts';

type Result = { check: string; target: string; measured: string; pass: boolean };
type Saved = Result & { when: string; code: string };

const root = fileURLToPath(new URL('../../', import.meta.url));

// Two checks that need the same comparison share one run of it.
const running = new Map<string, Promise<Comparison>>();
function experiment(commandLine: string): Promise<Comparison> {
  let run = running.get(commandLine);
  if (!run) { run = runExperiment(commandLine); running.set(commandLine, run); }
  return run;
}

const show = (v: number): string => {
  const size = Math.abs(v);
  if (size === 0) return '0';
  return v.toFixed(size >= 100 ? 0 : size >= 10 ? 1 : size >= 1 ? 2 : 3);
};
const plusMinus = (values: number[]): string => `${show(mean(values))} ± ${show(spread(values))}`;
const percent = (share: number): string => Math.round(share * 100) + '%';

// The mean of one measurement over the last 1,000 ticks (or the last `last` ticks), for each seed of one world of a comparison.
function levels(histories: Measurement[][], ticks: number, key: keyof Measurement, last = 1000): number[] {
  return histories.map(history => summarise(history, ticks, last)[key]);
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

// Runs some of the project's test files. True if all of them pass.
function testsPass(files: string[]): boolean {
  return spawnSync(`npx vitest run ${files.join(' ')}`, { cwd: root, shell: true, stdio: 'ignore' }).status === 0;
}

// Check 10: the measurement that each lever is expected to change, written down before the run.
// Why it has to be named first: if the check simply took whichever of the 24 measurements differs most,
// almost any lever would pass by luck.
// ticks: how long the worlds run. last: the measurement is averaged over this many ticks at the end.
type Expected = { key: keyof Measurement; ticks?: number; last?: number };
const USUAL = { ticks: 2500, last: 1000 };
// A world forgets how it started within about 1,000 ticks, so the start counts are measured early.
const EARLY = { ticks: 600, last: 300 };
// A death by disease or by a predator is a rare event. It is counted over the whole run, not only over its last part.
const WHOLE_RUN = { ticks: 2500, last: 2500 };
// Skill is built up slowly, from one generation to the next. What a lever does to it shows late.
const LATE = { ticks: 4000, last: 1000 };
//
// This table was changed after the first run on the rules of 2026-12-24 (8 of its 23 rows, results/notes.md, note F).
// The new rows were chosen with seeds 21 to 25 and 101 to 110, which is why check 10 ran on seeds 31 to 35 then.
// On 2026-12-25 the world got sickness, rivers and bridges, and two new levers ("Life span" and "Rivers").
// All 25 rows were tried on seeds 101 to 105 with the new rules. 24 were clear. "Mountains" was not, and got a
// new row, which was clear on seeds 101 to 110. So the check moved on again, to seeds 41 to 45.
// Later on 2026-12-25 every creature got a clock (engine/clock.ts). On seeds 41 to 45, 24 rows were clear and
// "Mutation" was not. All rows were then tried on seeds 101 to 110: "Animals from outside" was not clear there either.
// Both got new rows, which were clear on seeds 101 to 110. So the check moved on to seeds 51 to 55.
// There "Animals from outside" was clear and "Mutation" was not (the share of settled people: 0.741 against 0.542,
// with one run inside the range of the others). The largest village was clearly apart on seeds 51 to 55, 101 to 105
// and 106 to 110, so it became the row of "Mutation", and the check moved on to seeds 61 to 65.
// There it missed again by one run (84.0 people against 34.4). Round 3: the share of settled people over 2,000
// ticks, chosen with seeds 101 to 120, and the check moved on to seeds 71 to 75.
// There "Mutation" missed a third time (0.775 against 0.594, with an overlap), and "Skill gain" missed too: one world
// with the highest skill gain had few people. Round 4: "Skill gain" got the row "largestVillage", chosen with seeds
// 101 to 120. "Mutation" kept its row, the steadiest there is. The check moved on to seeds 81 to 85.
// There "Skill gain" was clear. "Mutation" missed a fourth time, and "Mountains" missed (23.9 grazers born against
// 17.6, with an overlap). Round 5, the last one allowed: "Mountains" got the row "grazers over the whole run", chosen
// with seeds 101 to 120, and the check moved on to seeds 91 to 95. "Mutation" has no better row. What the check
// says on seeds 91 to 95 stands, pass or miss. (It passed: 25 of 25.)
// Still later on 2026-12-25 the networks got a seventh output, "hurry or rest". On seeds 91 to 95, 24 rows were
// clear and "Mutation" was not. A fault of the measurement was found with it: a creature that rests does not move
// and was counted as settled. That was corrected (the ticks of a rest do not count), "Mutation" got the row
// "hurryShare", chosen with seeds 101 to 120, and the check moved on to seeds 121 to 125.
// There "Mutation" was clear (0.034 against 0.882) and "Rivers" was not: one world with eight rivers had no bridge yet.
// Round 2: "Rivers" is measured after 6,000 ticks, and the check moved on to seeds 131 to 135.
// To try a row on seeds of your choice: node tools/levers.ts
const EXPECTED: Record<LeverName, Expected> = {
  rain: { key: 'people' },
  // strong seasons: the dry half of the year is longer than a body lasts, so the people fall and rise again and again
  seasonStrength: { key: 'collapses' },
  regrow: { key: 'people' }, farmGain: { key: 'tilledCells' }, soilWear: { key: 'tilledCells' },
  // soil that never gets well again is used up field by field, and that takes many years
  soilRecover: { key: 'tilledCells', ticks: 6000 },
  storeCap: { key: 'people' },
  // food that rots fast means no stores. Then the people become few, or they live without staying in one place:
  // either way there are hardly any villages
  spoilage: { key: 'villages' },
  ideaChance: { key: 'meanSkill' }, teachLoss: { key: 'meanSkill', ...LATE }, copyChance: { key: 'meanSkill' },
  // Where skill makes a field give much more, a village of skilled farmers feeds many more people: the largest
  // village becomes several times as large. (Until the clock of 2026-12-25 this row was "people". With the clock
  // the people of one world in forty stayed few although the skill gain was at its highest, and on seeds 71 to 75
  // such a world made the row unclear. The largest village was apart in all forty worlds on seeds 101 to 120.)
  skillGain: { key: 'largestVillage', ...LATE },
  // with short lives almost everybody dies of old age, with long lives hardly anybody does
  lifeSpan: { key: 'old', ...WHOLE_RUN },
  disease: { key: 'sick', ...WHOLE_RUN },
  // With no mutation a child has its parent's habit of pace, and the habit that lasts is to hurry rarely: a hurried
  // walk costs more for each cell. With the largest mutation a child's network is almost a new one. Its outputs are
  // extreme, so it hurries always or rests always, and those who always rest starve. So most walks are hurried.
  // (The rows before this one: fields early in a run, until the clock of 2026-12-25. Then the share of settled people
  // and the largest village, which each missed by one run, on four sets of seeds, and passed on a fifth. With hurry
  // and rest the share of settled people no longer differed at all: 0.80 against 0.84 on seeds 91 to 95. The share
  // of hurried walks was apart in all forty worlds on seeds 101 to 120: 0.05 against 0.85.)
  mutation: { key: 'hurryShare' },
  huntPeople: { key: 'killed', ...WHOLE_RUN },
  // The animals from outside add to the predators, from the first tick on. Since the clock of 2026-12-25 the predators
  // also live on an island that nobody comes to, but there are fewer of them. Their number swings with their prey,
  // so it is averaged over the whole run. (Before the clock they died out without newcomers, and the late part of
  // the run showed that.)
  strays: { key: 'predators', ...WHOLE_RUN },
  // a larger island has room for far more grazers. On the smallest one there are almost none.
  size: { key: 'grazers' },
  water: { key: 'grazers' },
  // Rock leaves less land, and land is what feeds the grazers: there are fewer of them. How many there are at one
  // moment swings with the predators, so their number is averaged over the whole run.
  // (Before the clock of 2026-12-25 this row was the grazers in ticks 1,501 to 2,500, and then the grazers born in
  // the whole run. The births missed on seeds 81 to 85. On seeds 101 to 120 the number of grazers over the whole run
  // had more than twice the room between the two groups of worlds that the births had.)
  mountains: { key: 'grazers', ...WHOLE_RUN },
  // Where there are rivers, people build bridges over them. Without rivers there is nothing to bridge.
  // Since the clock of 2026-12-25 people put less food aside and build late: after 2,500 ticks a world with eight
  // rivers can still be without a bridge (one of five was, on seeds 121 to 125). After 6,000 ticks each of twenty
  // such worlds on seeds 101 to 120 had 4 bridges or more.
  rivers: { key: 'bridges', ticks: 6000 },
  brainMode: { key: 'tilledCells' },
  startPeople: { key: 'people', ...EARLY }, startGrazers: { key: 'people', ...EARLY }, startPredators: { key: 'people', ...EARLY },
};

// True when no low run lies inside the range of the high runs (or the other way round) and the means are more than a tenth apart.
function clearlyApart(low: number[], high: number[]): boolean {
  const apart = Math.max(...low) < Math.min(...high) || Math.max(...high) < Math.min(...low);
  const size = Math.max(Math.abs(mean(low)), Math.abs(mean(high)));
  return apart && size > 0 && Math.abs(mean(high) - mean(low)) / size > 0.1;
}

const CHECKS: Record<string, () => Promise<Result> | Result> = {
  1: () => {
    const files = ['tests/determinism.test.ts', 'tests/events.test.ts', 'tests/invariants.test.ts'];
    return {
      check: 'Same seed, settings and events give the same state at tick 2000. A replayed session too.',
      target: 'equal state',
      measured: `ran ${files.join(', ')}`,
      pass: testsPass(files),
    };
  },

  2: () => {
    const files = ['tests/ledger.test.ts', 'tests/hunting.test.ts', 'tests/strays.test.ts', 'tests/invariants.test.ts'];
    return {
      check: 'No energy from nothing.',
      target: 'the books balance: after 2,000 ticks, and after every single tick of four smaller worlds',
      measured: `ran ${files.join(', ')} (the difference must stay below one billionth of the energy moved)`,
      pass: testsPass(files),
    };
  },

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
    // baseline: the default world. changed: the same world where a field grows no faster than wild land.
    const r = await experiment(`farmGain=0 --seeds 5 --ticks ${ticks}`);
    const [farm, wild] = r.histories;
    const settledFarm = levels(farm, ticks, 'settledShare'), settledWild = levels(wild, ticks, 'settledShare');
    const peopleFarm = levels(farm, ticks, 'people'), peopleWild = levels(wild, ticks, 'people');
    return {
      check: 'Farming appears only when it pays (default world, with animals).',
      target: 'with farming: more than 30% of the people settled at tick 10,000, and more people. With farming gain 0: fewer than 5% settled.',
      measured: `with farming: ${percent(mean(settledFarm))} settled (${settledFarm.map(percent).join(', ')}), ${plusMinus(peopleFarm)} people. `
        + `farming gain 0: ${percent(mean(settledWild))} settled (${settledWild.map(percent).join(', ')}), ${plusMinus(peopleWild)} people.`,
      pass: mean(settledFarm) > 0.3 && mean(peopleFarm) > mean(peopleWild) && mean(settledWild) < 0.05,
    };
  },

  6: async () => {
    const ticks = 10000;
    const r = await experiment(`farmGain=0 --seeds 5 --ticks ${ticks}`);
    const villagesFarm = levels(r.histories[0], ticks, 'villages'), villagesWild = levels(r.histories[1], ticks, 'villages');
    const largest = levels(r.histories[0], ticks, 'largestVillage');
    const seedsWithVillages = villagesFarm.filter(v => v >= 1).length;
    return {
      check: 'Villages appear with the default settings, and not with farming gain 0.',
      target: 'at least one village at tick 10,000 on 4 of 5 seeds. None with farming gain 0.',
      measured: `with farming: ${villagesFarm.map(show).join(', ')} villages (the largest has ${largest.map(show).join(', ')} people). `
        + `farming gain 0: ${villagesWild.map(show).join(', ')} villages.`,
      pass: seedsWithVillages >= 4 && Math.max(...villagesWild) < 0.1,
    };
  },

  7: async () => {
    const ticks = 10000;
    // baseline: the default world. changed: nobody copies skill from anybody.
    const r = await experiment(`copyChance=0 --seeds 5 --ticks ${ticks}`);
    const copying = levels(r.histories[0], ticks, 'meanSkill'), alone = levels(r.histories[1], ticks, 'meanSkill');
    const peopleCopying = levels(r.histories[0], ticks, 'people'), peopleAlone = levels(r.histories[1], ticks, 'people');
    return {
      check: 'Skill spreads by copying (default world, with animals).',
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
    // Each lever at its lowest against its highest value: 5 seeds, usually 2,500 ticks, at most 3,000 creatures
    // (so that a lever that makes the people explode does not take an hour).
    // The lever passes when the 5 low runs and the 5 high runs of its expected measurement (EXPECTED, above) do not
    // overlap at all and their means are more than a tenth apart. By luck alone that happens in 2 of 252 cases.
    // Seeds 131 to 135. A measurement in EXPECTED that was named after a look at some seeds can no longer be tested
    // fairly on those seeds. Seeds 11 to 15, 21 to 25, 31 to 35, 41 to 45, 51 to 55, 61 to 65, 71 to 75, 81 to 85,
    // 91 to 95 and 121 to 125 were used up that way, and 101 to 120 for trying things out.
    // Whoever changes EXPECTED after a look at results moves the check on to seeds nobody has looked at (141 to 145 are next).
    const seeds = [131, 132, 133, 134, 135], per = seeds.length;
    const jobs = LEVERS.flatMap(lever => [lever.min, lever.max].flatMap(value =>
      seeds.map(seed => ({ seed, settings: { ...defaultSettings(), [lever.name]: value }, events: [], ticks: EXPECTED[lever.name].ticks ?? USUAL.ticks, cap: 3000 }))));
    const histories = await runJobs(jobs);
    const lines: string[] = [];
    const unclear: string[] = [];
    LEVERS.forEach((lever, n) => {
      const low = histories.slice(n * 2 * per, n * 2 * per + per), high = histories.slice(n * 2 * per + per, (n + 1) * 2 * per);
      const { key, ticks = USUAL.ticks, last = USUAL.last } = EXPECTED[lever.name];
      const a = levels(low, ticks, key, last), b = levels(high, ticks, key, last);
      if (clearlyApart(a, b)) { lines.push(`${lever.name}: ${key} ${show(mean(a))} → ${show(mean(b))}`); return; }
      // not the expected one: look for any other measurement. That is weaker evidence, and it is marked as such.
      unclear.push(lever.name);
      const other = MEASURE_KEYS.find(k => k !== 'tick' && k !== 'rain' && k !== key && clearlyApart(levels(low, ticks, k, last), levels(high, ticks, k, last)));
      lines.push(`${lever.name}: ${key} ${show(mean(a))} → ${show(mean(b))}, NOT CLEAR`
        + (other ? ` (found by search: ${other} ${show(mean(levels(low, ticks, other, last)))} → ${show(mean(levels(high, ticks, other, last)))})` : ''));
    });
    return {
      check: 'Each lever changes at least one measurement between its lowest and its highest value.',
      target: 'for each lever, the 5 low runs and the 5 high runs of the measurement named for it do not overlap, and the means are more than a tenth apart',
      measured: lines.join('; ') + (unclear.length > 0 ? `. Not clear: ${unclear.join(', ')} (see note F).` : '.'),
      pass: unclear.length === 0,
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

  // Reads the understanding document: under each "In the code" it finds the files and names in backticks
  // and looks them up in the project.
  12: () => {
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
        if (statSync(root + path).isDirectory()) {
          const dir = path.endsWith('/') ? path : path + '/';
          for (const file of readdirSync(root + dir)) texts.push(readFileSync(root + dir + file, 'utf8'));
        } else {
          texts.push(readFileSync(root + path, 'utf8'));
        }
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
  },
};

// Which code a result belongs to: the commit, and a mark if files were changed after it.
function codeNow(): string {
  try {
    const commit = execSync('git rev-parse --short HEAD', { cwd: root }).toString().trim();
    const changed = execSync('git status --porcelain -- src tests', { cwd: root }).toString().trim() !== '';
    return changed ? commit + ' + changes' : commit;
  } catch {
    return 'unknown';
  }
}

const folder = root + 'results/';
const savedFile = folder + 'checks.json';
mkdirSync(folder, { recursive: true });
const saved: Record<string, Saved> = existsSync(savedFile) ? JSON.parse(readFileSync(savedFile, 'utf8')) : {};

// Writes what is known so far: the saved results and the readable page.
function writePages(): void {
  writeFileSync(savedFile, JSON.stringify(saved, null, 2) + '\n');
  const lines = [
    '# Checks of the design',
    '',
    'Written by `npm run checks`. Each row is the last result of that check (design, section 14).',
    'A row that says **miss** did not reach its target. It is listed, not hidden.',
    'The last column says which commit of the code the row was measured on.',
    '',
    '| # | Check | Target | Measured | Result | Date | Code |',
    '|---|---|---|---|---|---|---|',
  ];
  for (const id of Object.keys(saved).sort((a, b) => Number(a) - Number(b))) {
    const s = saved[id];
    lines.push(`| ${id} | ${s.check} | ${s.target} | ${s.measured} | ${s.pass ? 'pass' : '**miss**'} | ${s.when} | ${s.code ?? ''} |`);
  }
  const notesFile = folder + 'notes.md';
  if (existsSync(notesFile)) lines.push('', readFileSync(notesFile, 'utf8').trimEnd());
  writeFileSync(folder + 'CHECKS.md', lines.join('\n') + '\n');
}

const wanted = process.argv.slice(2);
for (const id of wanted) {
  if (!CHECKS[id]) {
    console.error(`There is no check ${id}. The checks are: ${Object.keys(CHECKS).join(', ')}.`);
    process.exit(1);
  }
}
const code = codeNow();
for (const id of wanted.length > 0 ? wanted : Object.keys(CHECKS)) {
  process.stdout.write(`check ${id} ... `);
  const result = await CHECKS[id]();
  saved[id] = { ...result, when: new Date().toISOString().slice(0, 10), code };
  console.log(`${result.pass ? 'pass' : 'MISS'}: ${result.measured}`);
  writePages();      // after each check, so that an error in a later one does not lose a long run
}
console.log('Wrote results/CHECKS.md');
