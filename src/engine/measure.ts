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
  settledShare: number;      // share of the people who have not moved for FIXED.settleTicks ticks (ticks of rest are not counted)
  workShare: number;         // share of the people's ticks that were spent working the land
  hurryShare: number;        // share of all walks, of all creatures, that were made in a hurry
  restShare: number;         // share of all ticks, of all creatures, that were spent resting
  meanSkill: number;
  maxSkill: number;
  meanWealth: number;        // energy plus store
  gini: number;              // gap between rich and poor: 0 = all equal, 1 = one family owns all
  tilledCells: number;
  bridges: number;           // bridges over rivers that people have built, since the start
  rain: number;
  collapses: number;         // how often the number of people fell by 40% or more within 300 ticks, since the start
};

// One village: where its middle is and how many people it has.
export type Village = { x: number; y: number; size: number };

export const MEASURE_KEYS: (keyof Measurement)[] = [
  'tick', 'people', 'grazers', 'predators', 'birthsPeople', 'birthsGrazers', 'birthsPredators',
  'starved', 'old', 'sick', 'killed', 'deathsGrazers', 'deathsPredators',
  'villages', 'largestVillage', 'settledShare', 'workShare', 'hurryShare', 'restShare', 'meanSkill', 'maxSkill', 'meanWealth', 'gini',
  'tilledCells', 'bridges', 'rain', 'collapses',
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
let seen = new Uint8Array(1024);          // working space for findVillages: 1 for each person already put into a group
let queue = new Int32Array(1024);

// A village is not a thing in the rules. It is only this measurement:
// a group of at least FIXED.villageMin settled people, each at most FIXED.villageReach cells from another one of the group.
// (A person is settled when it has not moved for FIXED.settleTicks ticks.) The largest village comes first.
export function findVillages(w: World): Village[] {
  if (seen.length < w.cap) { seen = new Uint8Array(w.cap); queue = new Int32Array(w.cap); }
  seen.fill(0);
  const settled = (i: number) => w.species[i] === PERSON && w.still[i] >= FIXED.settleTicks;
  const reach = FIXED.villageReach;
  const villages: Village[] = [];

  for (let first = 0; first < w.cap; first++) {
    if (!w.alive[first] || seen[first] || !settled(first)) continue;
    // collect everybody who can be reached from this person through settled neighbours
    let head = 0, tail = 0, sumX = 0, sumY = 0;
    queue[tail++] = first;
    seen[first] = 1;
    while (head < tail) {
      const i = queue[head++];
      sumX += w.x[i];
      sumY += w.y[i];
      for (let y = w.y[i] - reach; y <= w.y[i] + reach; y++) {
        for (let x = w.x[i] - reach; x <= w.x[i] + reach; x++) {
          if (x < 0 || y < 0 || x >= w.size || y >= w.size) continue;
          for (let j = w.cellHead[y * w.size + x]; j >= 0; j = w.nextInCell[j]) {
            if (!seen[j] && settled(j)) { seen[j] = 1; queue[tail++] = j; }
          }
        }
      }
    }
    // the middle of the group, to the nearest cell (floor of x + 0.5 is rounding, written with an allowed function)
    if (tail >= FIXED.villageMin) villages.push({ x: Math.floor(sumX / tail + 0.5), y: Math.floor(sumY / tail + 0.5), size: tail });
  }
  return villages.sort((a, b) => b.size - a.size);
}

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

  const villages = findVillages(w);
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
    villages: villages.length,
    largestVillage: villages.length > 0 ? villages[0].size : 0,
    settledShare: people > 0 ? settled / people : 0,
    workShare: w.tally.personTicks > 0 ? w.tally.workTicks / w.tally.personTicks : 0,
    hurryShare: w.tally.walks > 0 ? w.tally.hurried / w.tally.walks : 0,
    restShare: w.tally.ticks > 0 ? w.tally.restTicks / w.tally.ticks : 0,
    meanSkill: people > 0 ? skillSum / people : 0,
    maxSkill,
    meanWealth: people > 0 ? wealthSum / people : 0,
    gini: gini(wealth, people),
    tilledCells,
    bridges: w.bridges,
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
  w.tally.ticks = 0;
  w.tally.restTicks = 0;
  w.tally.walks = 0;
  w.tally.hurried = 0;
}
