import { expect, test } from 'vitest';
import { GRAZER, PREDATOR } from '../src/engine/config.ts';
import { stepWorld } from '../src/engine/step.ts';
import { booksEnergy, flatWorld, livingEnergy } from './helpers.ts';

test('an animal walks in at the edge of the map', () => {
  const w = flatWorld(16, { strays: 1 });
  stepWorld(w);
  expect(w.count).toBe(1);
  const i = 0;
  const onEdge = w.x[i] === 0 || w.y[i] === 0 || w.x[i] === 15 || w.y[i] === 15;
  expect(onEdge).toBe(true);
  expect([GRAZER, PREDATOR]).toContain(w.species[i]);
  expect(w.ledger.arrived).toBe(w.energy[i]);
});

test('nobody comes when the lever is at 0', () => {
  const w = flatWorld(16, { strays: 0 });
  for (let t = 0; t < 500; t++) stepWorld(w);
  expect(w.count).toBe(0);
});

test('about three in ten are predators', () => {
  let predators = 0, all = 0;
  for (let n = 0; n < 500; n++) {
    const w = flatWorld(16, { strays: 1 });
    // another roll of the dice for each world: the first number of a generator depends on its whole state
    w.rng[0] = Math.imul(n + 1, 0x9e3779b9);
    w.rng[1] = Math.imul(n + 7, 0x85ebca6b);
    stepWorld(w);
    if (w.count === 1) { all++; if (w.species[0] === PREDATOR) predators++; }
  }
  expect(all).toBe(500);
  expect(predators / all).toBeGreaterThan(0.23);
  expect(predators / all).toBeLessThan(0.37);
});

test('the lever sets how often they come', () => {
  const w = flatWorld(16, { strays: 0.02, regrow: 0 });
  w.plants.fill(0);                      // no food at all: nothing is born, so every new id is an animal that walked in
  let arrivals = 0;
  for (let t = 0; t < 5000; t++) {
    const before = w.nextId;
    stepWorld(w);
    arrivals += w.nextId - before;
  }
  expect(w.tally.births[0] + w.tally.births[1] + w.tally.births[2]).toBe(0);
  expect(arrivals).toBeGreaterThan(60);  // 100 are expected
  expect(arrivals).toBeLessThan(140);
});

test('the books count what walks in', () => {
  const w = flatWorld(16, { strays: 0.5 });
  for (let t = 0; t < 300; t++) stepWorld(w);
  expect(w.ledger.arrived).toBeGreaterThan(0);
  const turnover = w.ledger.arrived + w.ledger.plantsEaten + w.ledger.preyEaten;
  expect(Math.abs(livingEnergy(w) - booksEnergy(w))).toBeLessThan(turnover * 1e-9);
});
