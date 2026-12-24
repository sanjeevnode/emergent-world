// What one creature senses in one tick: 13 numbers for its brain, and the places it could go to.
// Sensing only reads the world. It never changes it and never draws a random number,
// so the page can call it at any time to show what a creature senses.

import { FIXED, PERSON, SPECIES } from './config.ts';
import { season } from './land.ts';
import type { World } from './world.ts';

export const INPUTS = 13;
// the place of each sense in the list of inputs
export const I_ENERGY = 0, I_STORE = 1, I_PLANTS = 2, I_BEST_PLANTS = 3, I_SOIL = 4, I_TILLED = 5;
export const I_NEAR_PERSON = 6, I_NEAR_GRAZER = 7, I_NEAR_PREDATOR = 8, I_OWN_KIND = 9;
export const I_SEASON = 10, I_SEASON_LATER = 11, I_SKILL = 12;

// the four things a creature can go toward or away from. The target of a species is its id + 1.
export const T_PLANTS = 0, T_PERSON = 1, T_GRAZER = 2, T_PREDATOR = 3;

export type Senses = {
  inputs: Float64Array;   // the 13 senses, each about -1 to 1
  has: Uint8Array;        // for each target: 1 if there is one in view
  targetX: Int16Array;    // where each target is
  targetY: Int16Array;
  near: Int32Array;       // slot of the nearest creature of each species (at its target's place in the list), or -1
  nearDist: Int32Array;   // and how many cells away it is
  crowd: number;          // how many of its own kind are within FIXED.crowdReach cells (for disease)
  bestSkill: number;      // the highest skill among the people in view (for copying)
};

export function makeSenses(): Senses {
  return {
    inputs: new Float64Array(INPUTS),
    has: new Uint8Array(4),
    targetX: new Int16Array(4),
    targetY: new Int16Array(4),
    near: new Int32Array(4).fill(-1),
    nearDist: new Int32Array(4),
    crowd: 0,
    bestSkill: 0,
  };
}

export function sense(w: World, i: number, s: Senses): void {
  const size = w.size;
  const me = w.species[i];
  const kind = SPECIES[me];
  const vision = kind.vision;
  const x = w.x[i], y = w.y[i];
  const here = y * size + x;

  // the richest cell in view. It starts with the cell the creature stands on, so "nothing better anywhere" means "stay".
  let bestPlants = w.plants[here], bestDist = 0, bestX = x, bestY = y;
  let ownKind = 0, crowd = 0, bestSkill = 0;
  for (let t = 1; t < 4; t++) { s.has[t] = 0; s.near[t] = -1; s.nearDist[t] = vision + 1; }

  // The square of cells it can see. The direction of the scan changes from tick to tick and from creature to creature:
  // when two cells are equally good, the first one found wins, and a fixed direction would pull everybody the same way.
  const x0 = x - vision < 0 ? 0 : x - vision, x1 = x + vision >= size ? size - 1 : x + vision;
  const y0 = y - vision < 0 ? 0 : y - vision, y1 = y + vision >= size ? size - 1 : y + vision;
  const turn = i + w.tick;
  const flipX = (turn & 1) === 1, flipY = (turn & 2) === 2;
  for (let ny = 0; ny <= y1 - y0; ny++) {
    const cy = flipY ? y1 - ny : y0 + ny;
    const dy = cy > y ? cy - y : y - cy;
    for (let nx = 0; nx <= x1 - x0; nx++) {
      const cx = flipX ? x1 - nx : x0 + nx;
      const dx = cx > x ? cx - x : x - cx;
      const dist = dx > dy ? dx : dy;
      const cell = cy * size + cx;

      const plants = w.plants[cell];
      if (plants > bestPlants || (plants === bestPlants && dist < bestDist)) {
        bestPlants = plants; bestDist = dist; bestX = cx; bestY = cy;
      }

      for (let j = w.cellHead[cell]; j >= 0; j = w.nextInCell[j]) {
        if (j === i) continue;
        const other = w.species[j];
        const t = other + 1;
        if (dist < s.nearDist[t]) {
          s.nearDist[t] = dist; s.near[t] = j; s.has[t] = 1; s.targetX[t] = cx; s.targetY[t] = cy;
        }
        if (other === me) {
          ownKind++;
          if (dist <= FIXED.crowdReach) crowd++;
        }
        if (other === PERSON && w.skill[j] > bestSkill) bestSkill = w.skill[j];
      }
    }
  }
  s.has[T_PLANTS] = 1;
  s.targetX[T_PLANTS] = bestX;
  s.targetY[T_PLANTS] = bestY;
  s.near[T_PLANTS] = -1;
  s.nearDist[T_PLANTS] = bestDist;
  s.crowd = crowd;
  s.bestSkill = bestSkill;

  // the 13 inputs, each scaled to about -1 .. 1
  const inputs = s.inputs;
  const storeCap = w.settings.storeCap;
  inputs[I_ENERGY] = 2 * w.energy[i] / kind.maxEnergy - 1;
  inputs[I_STORE] = kind.canWork && storeCap > 0 ? 2 * Math.min(1, w.store[i] / storeCap) - 1 : -1;
  inputs[I_PLANTS] = 2 * w.plants[here] / FIXED.plantCap - 1;
  inputs[I_BEST_PLANTS] = 2 * bestPlants / FIXED.plantCap - 1;
  inputs[I_SOIL] = 2 * w.soil[here] - 1;
  inputs[I_TILLED] = 2 * w.tilled[here] - 1;
  for (let t = 1; t < 4; t++) {
    // 1 when it is on the next cell, a little above 0 at the edge of its view, 0 when there is none
    inputs[I_NEAR_PERSON + t - 1] = s.has[t] ? Math.min(1, (vision + 1 - s.nearDist[t]) / vision) : 0;
  }
  inputs[I_OWN_KIND] = 2 * Math.min(1, ownKind / FIXED.crowdScale) - 1;
  // the season as two numbers, a quarter of a year apart. One number alone could not tell "getting wetter" from "getting drier".
  inputs[I_SEASON] = season(w.tick);
  inputs[I_SEASON_LATER] = season(w.tick + FIXED.yearLength / 4);
  inputs[I_SKILL] = 2 * w.skill[i] / (1 + w.skill[i]) - 1;
}
