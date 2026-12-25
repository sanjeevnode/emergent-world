import { expect, test } from 'vitest';
import { PERSON, SPECIES, defaultSettings } from '../src/engine/config.ts';
import { spawn } from '../src/engine/creatures.ts';
import { runWorld } from '../src/engine/run.ts';
import { eatPlants } from '../src/engine/turn.ts';
import { booksEnergy, flatWorld, livingEnergy, setPlants } from './helpers.ts';

test('no energy from nothing', () => {
  const w = runWorld(7, defaultSettings(), [], 2000);
  const b = w.ledger;
  // the run must have moved a lot of energy, or the test proves nothing
  expect(b.plantsEaten).toBeGreaterThan(10_000);
  expect(b.living).toBeGreaterThan(10_000);
  const turnover = b.start + b.plantsEaten + b.preyEaten;
  expect(Math.abs(livingEnergy(w) - booksEnergy(w))).toBeLessThan(turnover * 1e-9);
}, 60_000);

test('plants eaten leave the cells', () => {
  const w = flatWorld(8);
  setPlants(w, 20);
  const before = w.plants.reduce((sum, p) => sum + p, 0);
  const p = spawn(w, PERSON, 3, 3, 50);
  const meal = eatPlants(w, p);
  const after = w.plants.reduce((sum, p) => sum + p, 0);
  expect(meal).toBe(SPECIES[PERSON].bite * SPECIES[PERSON].eatTicks);      // one bite for each tick of a full meal
  expect(before - after).toBe(meal);
  expect(w.ledger.plantsEaten).toBe(meal);
});
