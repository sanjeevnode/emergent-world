import { expect, test } from 'vitest';
import { GRAZER, OLD, PERSON, SPECIES, STARVED, WATER } from '../src/engine/config.ts';
import { OUTPUTS, think } from '../src/engine/brain.ts';
import { spawn } from '../src/engine/creatures.ts';
import { makeSenses, sense } from '../src/engine/senses.ts';
import { eatPlants, settle, split, stepCost, takeTurn } from '../src/engine/turn.ts';
import type { World } from '../src/engine/world.ts';
import { cellAt, flatWorld, setPlants } from './helpers.ts';

const senses = makeSenses();
const drives = new Float64Array(OUTPUTS);

// One whole turn of one creature, the way the world does it.
function turn(w: World, i: number): void {
  sense(w, i, senses);
  think(w, i, senses.inputs, drives);
  takeTurn(w, i, senses, drives);
}

// A full meal: one bite for each tick that a meal can last (tests/clock.test.ts says how long the creature is then busy).
const MEAL = SPECIES[PERSON].bite * SPECIES[PERSON].eatTicks;

test('a person eats up to a full meal', () => {
  const w = flatWorld(8);
  setPlants(w, 20);
  const p = spawn(w, PERSON, 3, 3, 50);
  expect(eatPlants(w, p)).toBe(MEAL);
  expect(w.energy[p]).toBe(50 + MEAL);
  expect(w.plants[cellAt(w, 3, 3)]).toBe(20 - MEAL);
  expect(w.ledger.plantsEaten).toBe(MEAL);
});

test('a meal is never more than what is there', () => {
  const w = flatWorld(8);
  setPlants(w, 3);
  const p = spawn(w, PERSON, 3, 3, 50);
  expect(eatPlants(w, p)).toBe(3);
  expect(w.plants[cellAt(w, 3, 3)]).toBe(0);
  expect(eatPlants(w, p)).toBe(0);
});

test('surplus goes to the store', () => {
  const w = flatWorld(8);
  setPlants(w, 20);
  const p = spawn(w, PERSON, 3, 3, 99);
  eatPlants(w, p);
  expect(w.energy[p]).toBe(100);
  expect(w.store[p]).toBe(MEAL - 1);
});

test('a full store takes no more', () => {
  const w = flatWorld(8);
  setPlants(w, 10);
  const p = spawn(w, PERSON, 3, 3, 100);
  w.store[p] = 199;
  eatPlants(w, p);
  expect(w.store[p]).toBe(200);
  expect(w.plants[cellAt(w, 3, 3)]).toBe(9);
});

test('an animal has no store', () => {
  const w = flatWorld(8);
  setPlants(w, 10);
  const g = spawn(w, GRAZER, 3, 3, 59);
  eatPlants(w, g);
  expect(w.energy[g]).toBe(60);
  expect(w.store[g]).toBe(0);
  expect(w.plants[cellAt(w, 3, 3)]).toBe(9);
});

test('the store spoils', () => {
  const w = flatWorld(8);
  const p = spawn(w, PERSON, 3, 3, 100);
  w.store[p] = 100;
  settle(w, p, 0);
  expect(w.store[p]).toBeCloseTo(99.8, 10);
  expect(w.ledger.spoiled).toBeCloseTo(0.2, 10);
});

test('a store makes steps dearer', () => {
  const w = flatWorld(8);
  const p = spawn(w, PERSON, 3, 3, 50);
  expect(stepCost(w, p)).toBeCloseTo(0.3, 12);
  w.store[p] = 50;
  expect(stepCost(w, p)).toBeCloseTo(0.6, 12);
  const g = spawn(w, GRAZER, 3, 3, 30);
  expect(stepCost(w, g)).toBeCloseTo(0.1, 12);
});

test('a hungry person eats from its store', () => {
  const w = flatWorld(8, { spoilage: 0 });
  const p = spawn(w, PERSON, 3, 3, 100);
  w.store[p] = 10;
  settle(w, p, 1.3);
  expect(w.energy[p]).toBe(100);
  expect(w.store[p]).toBeCloseTo(8.7, 10);
});

test('nobody pays what it does not have', () => {
  const w = flatWorld(8);
  const p = spawn(w, PERSON, 3, 3, 0.5);
  settle(w, p, 1);
  expect(w.energy[p]).toBe(0);
  expect(w.ledger.unpaid).toBeCloseTo(0.5, 12);
});

test('a rich family splits', () => {
  const w = flatWorld(8);
  const p = spawn(w, PERSON, 3, 3, 100);
  w.store[p] = 60;
  w.generation[p] = 4;
  const child = split(w, p);
  expect(child).toBeGreaterThanOrEqual(0);
  expect(w.energy[p]).toBe(50);
  expect(w.store[p]).toBe(30);
  expect(w.energy[child]).toBe(50);
  expect(w.store[child]).toBe(30);
  expect(w.generation[child]).toBe(5);
  expect(w.age[child]).toBe(0);
  expect(Math.abs(w.x[child] - 3)).toBeLessThanOrEqual(1);
  expect(Math.abs(w.y[child] - 3)).toBeLessThanOrEqual(1);
  expect(w.tally.births[PERSON]).toBe(1);
});

test('a poor family does not split', () => {
  const w = flatWorld(8);
  setPlants(w, 0);
  const p = spawn(w, PERSON, 3, 3, 100);
  w.store[p] = 30;
  turn(w, p);
  expect(w.count).toBe(1);
});

test('no energy, no life', () => {
  const w = flatWorld(8);
  setPlants(w, 0);
  const p = spawn(w, PERSON, 3, 3, 0.5);
  turn(w, p);
  expect(w.alive[p]).toBe(0);
  expect(w.count).toBe(0);
  expect(w.tally.deaths[PERSON * 4 + STARVED]).toBe(1);
});

test('old age', () => {
  const w = flatWorld(8);
  setPlants(w, 20);
  const p = spawn(w, PERSON, 3, 3, 80);
  w.age[p] = w.lifespan[p];
  turn(w, p);
  expect(w.alive[p]).toBe(0);
  expect(w.tally.deaths[PERSON * 4 + OLD]).toBe(1);
});

test('it walks to the richest cell', () => {
  const w = flatWorld(9);
  setPlants(w, 0);
  w.plants[cellAt(w, 6, 4)] = 20;
  const p = spawn(w, PERSON, 4, 4, 50);
  w.headX[p] = 1; w.headY[p] = 0;      // it was already going east, so the wander drive does not pull it off the straight line
  turn(w, p);
  expect(w.x[p]).toBe(5);
  expect(w.y[p]).toBe(4);
  expect(w.movedX[p]).toBe(1);
  expect(w.still[p]).toBe(0);
});

test('water stops it', () => {
  const w = flatWorld(9);
  setPlants(w, 0);
  w.plants[cellAt(w, 6, 4)] = 20;
  for (const y of [3, 4, 5]) w.terrain[cellAt(w, 5, y)] = WATER;
  const p = spawn(w, PERSON, 4, 4, 50);
  turn(w, p);
  expect(w.x[p]).toBeLessThanOrEqual(4);
  expect(w.terrain[cellAt(w, w.x[p], w.y[p])]).not.toBe(WATER);
});

test('it stays where the food is', () => {
  const w = flatWorld(9);
  setPlants(w, 0);
  w.plants[cellAt(w, 4, 4)] = 20;
  const p = spawn(w, PERSON, 4, 4, 50);
  turn(w, p);
  expect(w.x[p]).toBe(4);
  expect(w.y[p]).toBe(4);
  expect(w.still[p]).toBe(1);
  expect(w.energy[p]).toBe(50 + MEAL - 1);
});
