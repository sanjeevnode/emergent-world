// The whole state of one world, and how a new world is made.
//
// Why arrays and not one object for each cell: the world has thousands of cells and creatures,
// and plain arrays of numbers are the fastest thing to loop over. Cell (x, y) is at index y * size + x.

import { FIXED } from './config.ts';
import type { Settings } from './config.ts';
import { makeMap } from './map.ts';
import { makeRng } from './rng.ts';
import type { Rng } from './rng.ts';

export type World = {
  seed: number;
  settings: Settings;         // the world's own copy. Lever changes write into it.
  rng: Rng;
  tick: number;               // the next tick that will run
  size: number;

  // cells: fixed by the map
  terrain: Uint8Array;
  elevation: Float64Array;
  fertility: Float64Array;
  waterLine: number;
  rockLine: number;
  // cells: change while the world runs
  soil: Float64Array;         // 0.05 to 1. Health of the soil.
  plants: Float64Array;       // 0 to plantCap. Food on the cell.
  tilled: Float64Array;       // 0 to 1. How well the cell is worked as a field.
  fieldSkill: Float64Array;   // skill of the person who last worked the cell

  droughtUntil: number;       // a drought runs while tick < droughtUntil
  plagueUntil: number;        // the same for a plague
};

export function createWorld(seed: number, settings: Settings): World {
  const own: Settings = { ...settings };
  const map = makeMap(seed, own.size, own.water, own.mountains);
  const cells = map.size * map.size;

  const plants = new Float64Array(cells);
  for (let i = 0; i < cells; i++) plants[i] = FIXED.plantCap * map.fertility[i] * FIXED.startPlants;

  return {
    seed,
    settings: own,
    // the map used a generator from the plain seed. The run gets its own, so that the map and the run do not share numbers.
    rng: makeRng(seed ^ 0x51ed270b),
    tick: 0,
    size: map.size,
    terrain: map.terrain,
    elevation: map.elevation,
    fertility: map.fertility,
    waterLine: map.waterLine,
    rockLine: map.rockLine,
    soil: new Float64Array(cells).fill(1),
    plants,
    tilled: new Float64Array(cells),
    fieldSkill: new Float64Array(cells),
    droughtUntil: 0,
    plagueUntil: 0,
  };
}
