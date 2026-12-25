// The whole state of one world, and how a new world is made.
//
// Why arrays and not one object for each cell or creature: the world has thousands of them,
// and plain arrays of numbers are the fastest thing to loop over.
// Cell (x, y) is at index y * size + x. A creature is a "slot": one index into every creature array.

import { BRIDGE, FIXED, GRAZER, LAND, PERSON, PREDATOR, RIVER, SPECIES } from './config.ts';
import type { Settings } from './config.ts';
import { WEIGHTS, initBrain } from './brain.ts';
import { spawn } from './creatures.ts';
import type { SimEvent } from './events.ts';
import { makeMap } from './map.ts';
import type { Measurement } from './measure.ts';
import { makeRng, randInt } from './rng.ts';
import type { Rng } from './rng.ts';

// The books of all energy. They let a test prove that no energy comes from nothing:
//   energy and stores of the living = start + arrived + plantsEaten + preyEaten - living - moving - working - attacking - building + unpaid - spoiled - lostAtDeath
export type Ledger = {
  start: number;         // energy of the creatures the world started with
  arrived: number;       // energy of the animals that walked in from outside the map
  plantsEaten: number;
  preyEaten: number;
  living: number;        // paid for being alive
  moving: number;        // paid for steps
  working: number;       // paid for work on the land
  attacking: number;     // paid for attacks
  building: number;      // food from the stores that was paid for bridges
  unpaid: number;        // costs that a creature could not pay because it had nothing left
  spoiled: number;       // stored food that rotted
  lostAtDeath: number;   // what the dead still carried
};

// Counts since the last record of the measurements.
export type Tally = {
  births: Int32Array;    // for each species
  deaths: Int32Array;    // at species * 4 + cause
  workTicks: number;     // ticks in which a person worked the land
  personTicks: number;   // all ticks of people
  ticks: number;         // all ticks of all creatures
  restTicks: number;     // of those, the ticks that a creature spent resting
  walks: number;         // all walks of all creatures
  hurried: number;       // of those, the walks that were made in a hurry
};

export type World = {
  seed: number;
  settings: Settings;         // the world's own copy. Lever changes write into it.
  rng: Rng;
  tick: number;               // the next tick that will run
  size: number;

  // ---- cells: fixed by the map, but for one thing: a RIVER cell becomes a BRIDGE cell when somebody builds a bridge on it
  terrain: Uint8Array;
  bridges: number;            // how many bridges there are
  elevation: Float64Array;
  fertility: Float64Array;
  waterLine: number;
  rockLine: number;
  // ---- cells: change while the world runs
  soil: Float64Array;         // 0.05 to 1. Health of the soil.
  plants: Float64Array;       // 0 to plantCap. Food on the cell.
  tilled: Float64Array;       // 0 to 1. How well the cell is worked as a field.
  fieldSkill: Float64Array;   // skill of the person who last worked the cell
  cellHead: Int32Array;       // first creature on the cell, or -1. The others follow through nextInCell.

  // ---- creatures: one slot each
  cap: number;                // number of slots = the most creatures that can live at once
  count: number;              // creatures alive
  full: boolean;              // true while every slot is taken: no births
  nextId: number;
  alive: Uint8Array;
  species: Uint8Array;
  x: Int16Array;
  y: Int16Array;
  id: Int32Array;             // never used twice, so the page can follow one creature
  energy: Float64Array;
  store: Float64Array;        // food put aside (people only)
  skill: Float64Array;        // people only
  age: Int32Array;            // in ticks. A sick creature's age goes up faster than time passes.
  sick: Uint8Array;           // 1 if it has the disease. It never gets well again.
  born: Int32Array;           // the tick it was born in. -1 for the creatures the world started with.
  lifespan: Int32Array;       // its own length of life in ticks, before the lever "Life span" multiplies it
  generation: Int32Array;
  headX: Int8Array;           // the way it is going. The wander drive keeps it on this way.
  headY: Int8Array;
  movedX: Int8Array;          // its move in the turn it is in. The page slides the picture along it.
  movedY: Int8Array;
  still: Int32Array;          // ticks since it last moved, not counting the ticks in which it rested
  worked: Uint8Array;         // 1 if it worked the land in the turn it is in
  // its clock (see clock.ts)
  busy: Uint8Array;           // ticks that its turn still lasts after the tick that runs. 0: it decides in its next tick.
  span: Uint8Array;           // how many ticks its whole turn takes
  act: Uint8Array;            // what its turn is made of: the sum of the marks A_WALK, A_WORK, ... of clock.ts
  nextInCell: Int32Array;
  prevInCell: Int32Array;
  free: Int32Array;           // the empty slots, as a pile
  freeCount: number;
  order: Int32Array;          // the order in which the creatures act in the current tick
  speciesCount: Int32Array;   // creatures alive of each species
  weights: Float32Array;      // the brains: WEIGHTS numbers for each slot

  // ---- things that last some ticks
  droughtUntil: number;       // a drought runs while tick < droughtUntil
  plagueUntil: number;        // the same for a plague

  // ---- events
  events: SimEvent[];         // every event of this run, in the order of their ticks
  eventCursor: number;        // how many of them have been applied

  // ---- books and measurements
  ledger: Ledger;
  tally: Tally;
  history: Measurement[];     // one record every FIXED.measureEvery ticks
  peopleLog: number[];        // the last people counts, to notice a collapse
  collapses: number;
  collapseQuietUntil: number; // after a collapse was counted, the next one can be counted from this tick
};

// cap: the most creatures that can live at once. Tests pass a small number.
export function createWorld(seed: number, settings: Settings, cap: number = FIXED.maxCreatures): World {
  const own: Settings = { ...settings };
  const map = makeMap(seed, own.size, own.water, own.mountains, own.rivers);
  const cells = map.size * map.size;

  const plants = new Float64Array(cells);
  for (let i = 0; i < cells; i++) plants[i] = FIXED.plantCap * map.fertility[i] * FIXED.startPlants;

  // The soil of land starts at its best. The bed of a river is no soil: a creature that stands on a bridge
  // senses the poorest soil there is, so that it does not take the bridge for a good place for a field.
  const soil = new Float64Array(cells).fill(1);
  let bridges = 0;
  for (let i = 0; i < cells; i++) {
    if (map.terrain[i] === RIVER || map.terrain[i] === BRIDGE) soil[i] = FIXED.minSoil;
    if (map.terrain[i] === BRIDGE) bridges++;
  }

  const free = new Int32Array(cap);
  for (let k = 0; k < cap; k++) free[k] = cap - 1 - k;     // so that slot 0 is taken first

  const w: World = {
    seed,
    settings: own,
    // the map used a generator from the plain seed. The run gets its own, so that the map and the run do not share numbers.
    rng: makeRng(seed ^ 0x51ed270b),
    tick: 0,
    size: map.size,

    terrain: map.terrain,
    bridges,
    elevation: map.elevation,
    fertility: map.fertility,
    waterLine: map.waterLine,
    rockLine: map.rockLine,
    soil,
    plants,
    tilled: new Float64Array(cells),
    fieldSkill: new Float64Array(cells),
    cellHead: new Int32Array(cells).fill(-1),

    cap,
    count: 0,
    full: false,
    nextId: 1,
    alive: new Uint8Array(cap),
    species: new Uint8Array(cap),
    x: new Int16Array(cap),
    y: new Int16Array(cap),
    id: new Int32Array(cap),
    energy: new Float64Array(cap),
    store: new Float64Array(cap),
    skill: new Float64Array(cap),
    age: new Int32Array(cap),
    sick: new Uint8Array(cap),
    born: new Int32Array(cap),
    lifespan: new Int32Array(cap),
    generation: new Int32Array(cap),
    headX: new Int8Array(cap),
    headY: new Int8Array(cap),
    movedX: new Int8Array(cap),
    movedY: new Int8Array(cap),
    still: new Int32Array(cap),
    worked: new Uint8Array(cap),
    busy: new Uint8Array(cap),
    span: new Uint8Array(cap).fill(1),
    act: new Uint8Array(cap),
    nextInCell: new Int32Array(cap).fill(-1),
    prevInCell: new Int32Array(cap).fill(-1),
    free,
    freeCount: cap,
    order: new Int32Array(cap),
    speciesCount: new Int32Array(SPECIES.length),
    weights: new Float32Array(cap * WEIGHTS),

    droughtUntil: 0,
    plagueUntil: 0,

    events: [],
    eventCursor: 0,

    ledger: { start: 0, arrived: 0, plantsEaten: 0, preyEaten: 0, living: 0, moving: 0, working: 0, attacking: 0, building: 0, unpaid: 0, spoiled: 0, lostAtDeath: 0 },
    tally: { births: new Int32Array(SPECIES.length), deaths: new Int32Array(SPECIES.length * 4), workTicks: 0, personTicks: 0, ticks: 0, restTicks: 0, walks: 0, hurried: 0 },
    history: [],
    peopleLog: [],
    collapses: 0,
    collapseQuietUntil: 0,
  };

  populate(w);
  return w;
}

// Puts the first creatures on random land cells.
// Their ages are spread over the first half of a life, so that they do not all die of old age in the same year.
function populate(w: World): void {
  const land: number[] = [];
  for (let i = 0; i < w.terrain.length; i++) if (w.terrain[i] === LAND) land.push(i);
  if (land.length === 0) return;

  const wanted = [w.settings.startPeople, w.settings.startGrazers, w.settings.startPredators];
  for (const species of [PERSON, GRAZER, PREDATOR]) {
    for (let n = 0; n < wanted[species]; n++) {
      const cell = land[randInt(w.rng, land.length)];
      const x = cell % w.size, y = (cell - x) / w.size;
      const i = spawn(w, species, x, y, SPECIES[species].startEnergy);
      if (i < 0) return;
      w.age[i] = randInt(w.rng, Math.floor(w.lifespan[i] * w.settings.lifeSpan / 2));
      w.born[i] = -1;
      initBrain(w, i);
      w.ledger.start += w.energy[i];
    }
  }
}
