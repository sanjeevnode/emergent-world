// The measurements: numbers that describe the whole society at one moment.
// The world records them every FIXED.measureEvery ticks. The charts and the compare command read these records.

import { FIXED, GRAZER, KILLED, OLD, PERSON, PREDATOR, SICK, STARVED } from './config.ts';
import { rainNow } from './land.ts';
import type { World } from './world.ts';

export type Measurement = {
  tick: number;
  people: number;
  grazers: number;
  predators: number;
  birthsPeople: number;      // births and deaths are counted since the record before
  birthsGrazers: number;
  birthsPredators: number;
  starved: number;           // people who died, by cause
  old: number;
  sick: number;
  killed: number;
  deathsGrazers: number;
  deathsPredators: number;
  villages: number;
  largestVillage: number;
  settledShare: number;      // share of the people who have not moved for FIXED.settleTicks ticks
  workShare: number;         // share of the people's turns that were spent working the land
  meanSkill: number;
  maxSkill: number;
  meanWealth: number;        // energy plus store
  gini: number;              // gap between rich and poor: 0 = all equal, 1 = one family owns all
  tilledCells: number;
  rain: number;
  collapses: number;         // how often the number of people fell by 40% or more within 300 ticks, since the start
};

export const MEASURE_KEYS: (keyof Measurement)[] = [
  'tick', 'people', 'grazers', 'predators', 'birthsPeople', 'birthsGrazers', 'birthsPredators',
  'starved', 'old', 'sick', 'killed', 'deathsGrazers', 'deathsPredators',
  'villages', 'largestVillage', 'settledShare', 'workShare', 'meanSkill', 'maxSkill', 'meanWealth', 'gini',
  'tilledCells', 'rain', 'collapses',
];

// The Gini index of the first n values. It sorts them (so the array changes).
// 0 means everybody has the same, 1 means one has everything.
export function gini(values: Float64Array, n: number): number {
  if (n === 0) return 0;
  const sorted = values.subarray(0, n).sort();
  let sum = 0, weighted = 0;
  for (let k = 0; k < n; k++) {
    sum += sorted[k];
    weighted += (k + 1) * sorted[k];
  }
  if (sum <= 0) return 0;
  return 2 * weighted / (n * sum) - (n + 1) / n;
}

let wealth = new Float64Array(1024);      // working space for the Gini index

// Reads the measurements from the world. It changes nothing.
export function measure(w: World): Measurement {
  if (wealth.length < w.cap) wealth = new Float64Array(w.cap);
  let people = 0, settled = 0, skillSum = 0, maxSkill = 0, wealthSum = 0;
  for (let i = 0; i < w.cap; i++) {
    if (!w.alive[i] || w.species[i] !== PERSON) continue;
    const owns = w.energy[i] + w.store[i];
    wealth[people++] = owns;
    wealthSum += owns;
    skillSum += w.skill[i];
    if (w.skill[i] > maxSkill) maxSkill = w.skill[i];
    if (w.still[i] >= FIXED.settleTicks) settled++;
  }

  let tilledCells = 0;
  for (let c = 0; c < w.tilled.length; c++) if (w.tilled[c] > FIXED.fieldAbove) tilledCells++;

  const deaths = w.tally.deaths;
  const allDeaths = (species: number) => deaths[species * 4 + STARVED] + deaths[species * 4 + OLD] + deaths[species * 4 + SICK] + deaths[species * 4 + KILLED];
  return {
    tick: w.tick,
    people,
    grazers: w.speciesCount[GRAZER],
    predators: w.speciesCount[PREDATOR],
    birthsPeople: w.tally.births[PERSON],
    birthsGrazers: w.tally.births[GRAZER],
    birthsPredators: w.tally.births[PREDATOR],
    starved: deaths[PERSON * 4 + STARVED],
    old: deaths[PERSON * 4 + OLD],
    sick: deaths[PERSON * 4 + SICK],
    killed: deaths[PERSON * 4 + KILLED],
    deathsGrazers: allDeaths(GRAZER),
    deathsPredators: allDeaths(PREDATOR),
    villages: 0,
    largestVillage: 0,
    settledShare: people > 0 ? settled / people : 0,
    workShare: w.tally.personTicks > 0 ? w.tally.workTicks / w.tally.personTicks : 0,
    meanSkill: people > 0 ? skillSum / people : 0,
    maxSkill,
    meanWealth: people > 0 ? wealthSum / people : 0,
    gini: gini(wealth, people),
    tilledCells,
    rain: rainNow(w),
    collapses: w.collapses,
  };
}

// Notices a collapse: the number of people is 40% or more below its highest value of the last 300 ticks.
// One collapse is counted once: after it, nothing is counted for 300 ticks.
export function countCollapse(w: World, people: number): void {
  const log = w.peopleLog;
  let peak = 0;
  for (const p of log) if (p > peak) peak = p;
  if (w.tick >= w.collapseQuietUntil && peak >= FIXED.collapseMinPeople && people <= peak * (1 - FIXED.collapseDrop)) {
    w.collapses++;
    w.collapseQuietUntil = w.tick + FIXED.collapseWindow;
  }
  log.push(people);
  if (log.length > FIXED.collapseWindow / FIXED.measureEvery) log.shift();
}

// Writes one record into the world's history and starts the counts for the next one.
export function record(w: World): void {
  countCollapse(w, w.speciesCount[PERSON]);
  w.history.push(measure(w));
  w.tally.births.fill(0);
  w.tally.deaths.fill(0);
  w.tally.workTicks = 0;
  w.tally.personTicks = 0;
}
