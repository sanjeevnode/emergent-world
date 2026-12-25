// Adding, removing and moving a creature.
// Each cell keeps a chain of the creatures that stand on it (cellHead, nextInCell, prevInCell),
// so "who is near me" never has to look at all creatures of the world.

import { BRIDGE, FIXED, LAND, SPECIES } from './config.ts';
import { rand, randInt } from './rng.ts';
import type { World } from './world.ts';

// The eight neighbour cells, clockwise from east.
export const DIR_X = [1, 1, 0, -1, -1, -1, 0, 1];
export const DIR_Y = [0, 1, 1, 1, 0, -1, -1, -1];

// Creatures walk on land and over bridges. The edge of the map is a wall.
export function walkable(w: World, x: number, y: number): boolean {
  if (x < 0 || y < 0 || x >= w.size || y >= w.size) return false;
  const under = w.terrain[y * w.size + x];
  return under === LAND || under === BRIDGE;
}

function link(w: World, i: number): void {
  const cell = w.y[i] * w.size + w.x[i];
  const first = w.cellHead[cell];
  w.prevInCell[i] = -1;
  w.nextInCell[i] = first;
  if (first >= 0) w.prevInCell[first] = i;
  w.cellHead[cell] = i;
}

function unlink(w: World, i: number): void {
  const before = w.prevInCell[i], after = w.nextInCell[i];
  if (before >= 0) w.nextInCell[before] = after;
  else w.cellHead[w.y[i] * w.size + w.x[i]] = after;
  if (after >= 0) w.prevInCell[after] = before;
}

// Adds a creature and returns its slot. Returns -1 when the world is full.
// It gets its own lifespan: the species' maximum age, a little longer or shorter, so that a generation does not die on one day.
export function spawn(w: World, species: number, x: number, y: number, energy: number): number {
  if (w.freeCount === 0) { w.full = true; return -1; }
  const i = w.free[--w.freeCount];
  const kind = SPECIES[species];

  w.alive[i] = 1;
  w.species[i] = species;
  w.x[i] = x;
  w.y[i] = y;
  w.id[i] = w.nextId++;
  w.energy[i] = energy;
  w.store[i] = 0;
  w.skill[i] = 0;
  w.age[i] = 0;
  w.sick[i] = 0;
  w.born[i] = w.tick;
  w.lifespan[i] = Math.floor(kind.maxAge * (1 - FIXED.lifespanSpread + 2 * FIXED.lifespanSpread * rand(w.rng)));
  w.generation[i] = 0;
  const way = randInt(w.rng, 8);
  w.headX[i] = DIR_X[way];
  w.headY[i] = DIR_Y[way];
  w.movedX[i] = 0;
  w.movedY[i] = 0;
  w.still[i] = 0;
  w.worked[i] = 0;
  w.busy[i] = 0;          // it is free: it decides in its first tick
  w.span[i] = 1;
  w.act[i] = 0;

  link(w, i);
  w.count++;
  w.speciesCount[species]++;
  if (w.freeCount === 0) w.full = true;
  return i;
}

// Takes a dead creature out of the world, counts the cause, and books what it still carried as lost.
export function remove(w: World, i: number, cause: number): void {
  unlink(w, i);
  w.alive[i] = 0;
  w.count--;
  w.speciesCount[w.species[i]]--;
  w.tally.deaths[w.species[i] * 4 + cause]++;
  w.ledger.lostAtDeath += w.energy[i] + w.store[i];
  w.free[w.freeCount++] = i;
  w.full = false;
}

export function moveTo(w: World, i: number, x: number, y: number): void {
  unlink(w, i);
  w.x[i] = x;
  w.y[i] = y;
  link(w, i);
}
