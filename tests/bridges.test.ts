// Bridges: a person who wants to cross a river and has enough food in store builds one, and pays for it from the store.
// The bridge stays, and everybody can walk over it.

import { expect, test } from 'vitest';
import { BRIDGE, FIXED, GRAZER, LAND, PERSON, PREDATOR, RIVER, SPECIES, WATER, defaultSettings } from '../src/engine/config.ts';
import { OUTPUTS, think } from '../src/engine/brain.ts';
import { A_BUILD, A_EAT, A_WALK } from '../src/engine/clock.ts';
import { spawn, walkable } from '../src/engine/creatures.ts';
import { measure } from '../src/engine/measure.ts';
import { makeSenses, sense } from '../src/engine/senses.ts';
import { stepWorld } from '../src/engine/step.ts';
import { takeTurn } from '../src/engine/turn.ts';
import { createWorld } from '../src/engine/world.ts';
import type { World } from '../src/engine/world.ts';
import { booksEnergy, cellAt, flatWorld, livingEnergy, setPlants } from './helpers.ts';

const senses = makeSenses();
const drives = new Float64Array(OUTPUTS);

function turn(w: World, i: number): void {
  sense(w, i, senses);
  think(w, i, senses.inputs, drives);
  takeTurn(w, i, senses, drives);
}

// A world of 9 by 9 cells with a river from top to bottom in column 4, and the only food on the far bank, at (6, 4).
// A creature at (3, 4) that follows the fixed rules wants to go east: straight into the river.
// The soil is poor everywhere, so the fixed rules never make a person stop and work the land.
function riverWorld(kindOfWater = RIVER): World {
  const w = flatWorld(9, { spoilage: 0 });
  setPlants(w, 0);
  w.soil.fill(0.1);
  for (let y = 0; y < 9; y++) w.terrain[cellAt(w, 4, y)] = kindOfWater;
  w.plants[cellAt(w, 6, 4)] = 20;
  return w;
}

// A person on the near bank, on its way east, with this much food in store.
function personAtRiver(w: World, store: number): number {
  const p = spawn(w, PERSON, 3, 4, 50);
  w.store[p] = store;
  w.ledger.start += 50 + store;
  w.headX[p] = 1; w.headY[p] = 0;
  return p;
}

test('a person with enough food in store builds a bridge over the river in its way', () => {
  const w = riverWorld();
  const p = personAtRiver(w, 100);
  expect(walkable(w, 4, 4)).toBe(false);
  turn(w, p);
  expect(w.terrain[cellAt(w, 4, 4)]).toBe(BRIDGE);
  expect(w.bridges).toBe(1);
  expect(walkable(w, 4, 4)).toBe(true);
  // building took the place of its walk: it still stands on the bank
  expect(w.x[p]).toBe(3);
  expect(w.y[p]).toBe(4);
  // The bridge can be used at once. Its builder is busy with it for bridgeTicks ticks (and for a meal, if it ate).
  expect(w.act[p] & A_BUILD).toBe(A_BUILD);
  expect(w.act[p] & A_WALK).toBe(0);
  const meal = (w.act[p] & A_EAT) !== 0 ? 1 : 0;
  expect(w.span[p]).toBeGreaterThanOrEqual(FIXED.bridgeTicks + meal);
  expect(w.span[p]).toBeLessThanOrEqual(FIXED.bridgeTicks + meal * SPECIES[PERSON].eatTicks);
  expect(w.busy[p]).toBe(w.span[p] - 1);
  // the other cells of the river are as they were
  for (let y = 0; y < 9; y++) if (y !== 4) expect(w.terrain[cellAt(w, 4, y)]).toBe(RIVER);
});

test('the bridge is paid from the store, and the energy books still balance', () => {
  const w = riverWorld();
  const p = personAtRiver(w, 100);
  turn(w, p);
  expect(w.ledger.building).toBe(FIXED.bridgeCost);
  // it had 150 in all. It paid for the bridge and for one day of life, and nothing else.
  expect(w.energy[p] + w.store[p]).toBeCloseTo(150 - FIXED.bridgeCost - 1, 9);
  expect(Math.abs(livingEnergy(w) - booksEnergy(w))).toBeLessThan(1e-9);
});

test('a person with too little food in store builds nothing', () => {
  const w = riverWorld();
  const p = personAtRiver(w, FIXED.bridgeCost - 1);
  for (let t = 0; t < 5; t++) turn(w, p);
  expect(w.bridges).toBe(0);
  for (let y = 0; y < 9; y++) expect(w.terrain[cellAt(w, 4, y)]).toBe(RIVER);
  expect(w.x[p]).toBeLessThan(4);                    // it is still on the near bank
  expect(w.ledger.building).toBe(0);
});

test('an animal builds nothing', () => {
  for (const species of [GRAZER, PREDATOR]) {
    const w = riverWorld();
    const a = spawn(w, species, 3, 4, 30);
    w.headX[a] = 1; w.headY[a] = 0;
    if (species === PREDATOR) spawn(w, GRAZER, 6, 4, 30);      // something to want on the far bank
    for (let t = 0; t < 5; t++) if (w.alive[a]) turn(w, a);
    expect(w.bridges).toBe(0);
    expect(w.x[a]).toBeLessThan(4);
  }
});

test('a lake cannot be bridged, only a river', () => {
  const w = riverWorld(WATER);
  const p = personAtRiver(w, 150);
  for (let t = 0; t < 5; t++) turn(w, p);
  expect(w.bridges).toBe(0);
  for (let y = 0; y < 9; y++) expect(w.terrain[cellAt(w, 4, y)]).toBe(WATER);
});

test('the builder crosses its bridge, and so does everybody else', () => {
  const w = riverWorld();
  const p = personAtRiver(w, 100);
  turn(w, p);                                        // builds
  turn(w, p);                                        // steps on the bridge
  expect(w.x[p]).toBe(4);
  turn(w, p);
  expect(w.x[p]).toBe(5);                            // the far bank
  expect(w.bridges).toBe(1);                         // one bridge was enough

  // an animal that comes later uses the same bridge
  const g = spawn(w, GRAZER, 3, 4, 30);
  w.headX[g] = 1; w.headY[g] = 0;
  for (let t = 0; t < 3; t++) turn(w, g);
  expect(w.x[g]).toBeGreaterThan(4);
  const hunter = spawn(w, PREDATOR, 3, 4, 150);
  w.headX[hunter] = 1; w.headY[hunter] = 0;
  for (let t = 0; t < 2; t++) turn(w, hunter);
  expect(w.x[hunter]).toBeGreaterThan(4);            // a predator too: the far bank is no safe place
  expect(w.bridges).toBe(1);
});

test('a person does not pay for a second bridge near one that is there', () => {
  expect(FIXED.bridgeApart).toBeGreaterThanOrEqual(1);
  const w = riverWorld();
  w.terrain[cellAt(w, 4, 5)] = BRIDGE;               // one cell beside the place where it wants to cross
  w.bridges = 1;
  const p = personAtRiver(w, 150);
  turn(w, p);
  expect(w.bridges).toBe(1);
  expect(w.terrain[cellAt(w, 4, 4)]).toBe(RIVER);
  expect(w.ledger.building).toBe(0);
  // it takes the bridge that is there
  expect(w.x[p]).toBe(4);
  expect(w.y[p]).toBe(5);
});

test('far enough from the next bridge, a second one is built', () => {
  const w = riverWorld();
  const far = 4 + FIXED.bridgeApart + 1;
  if (far < 9) {
    w.terrain[cellAt(w, 4, far)] = BRIDGE;
    w.bridges = 1;
  }
  const p = personAtRiver(w, 150);
  turn(w, p);
  expect(w.terrain[cellAt(w, 4, 4)]).toBe(BRIDGE);
});

test('a bridge stays, and nothing grows on it', () => {
  const w = riverWorld();
  const p = personAtRiver(w, 100);
  turn(w, p);
  const bridge = cellAt(w, 4, 4);
  w.energy[p] = 0.5;                                 // the builder dies of hunger: the bridge needs nobody
  for (let t = 0; t < 400; t++) stepWorld(w);
  expect(w.count).toBe(0);
  expect(w.terrain[bridge]).toBe(BRIDGE);
  expect(w.plants[bridge]).toBe(0);
  expect(w.tilled[bridge]).toBe(0);
});

test('nobody makes a field on a bridge', () => {
  const w = riverWorld();
  const bridge = cellAt(w, 4, 4);
  w.terrain[bridge] = BRIDGE;
  w.bridges = 1;
  // well fed, and the soil is made good: on land the fixed rules would now have it work
  w.soil.fill(1);
  const p = spawn(w, PERSON, 4, 4, 90);
  for (let t = 0; t < 3; t++) {
    if (w.x[p] !== 4) break;
    turn(w, p);
    expect(w.tilled[bridge]).toBe(0);
  }
  expect(w.worked[p]).toBe(0);
});

test('the measurements count the bridges', () => {
  const w = riverWorld();
  expect(measure(w).bridges).toBe(0);
  const p = personAtRiver(w, 100);
  turn(w, p);
  expect(measure(w).bridges).toBe(1);
});

test('the bed of a river has the poorest soil, so nobody who stands on a bridge takes it for good land', () => {
  const w = createWorld(7, { ...defaultSettings(), startPeople: 0, startGrazers: 0, startPredators: 0 }, 100);
  let rivers = 0;
  for (let i = 0; i < w.terrain.length; i++) {
    if (w.terrain[i] === RIVER) { rivers++; expect(w.soil[i]).toBe(FIXED.minSoil); }
    else if (w.terrain[i] === LAND) expect(w.soil[i]).toBe(1);
  }
  expect(rivers).toBeGreaterThan(20);
});
