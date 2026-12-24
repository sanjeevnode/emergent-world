import { expect, test } from 'vitest';
import { PERSON, STARVED, defaultSettings } from '../src/engine/config.ts';
import { moveTo, remove, spawn, walkable } from '../src/engine/creatures.ts';
import { makeRng, randInt } from '../src/engine/rng.ts';
import { stepWorld } from '../src/engine/step.ts';
import { createWorld } from '../src/engine/world.ts';
import { allOnLand, flatWorld } from './helpers.ts';

test('each cell knows its creatures', () => {
  const w = flatWorld(16, {}, 300);
  const dice = makeRng(99);
  const living: number[] = [];
  for (let n = 0; n < 500; n++) {
    const what = randInt(dice, 3);
    if (what === 0 || living.length === 0) {
      const i = spawn(w, PERSON, randInt(dice, 16), randInt(dice, 16), 50);
      if (i >= 0) living.push(i);
    } else if (what === 1) {
      moveTo(w, living[randInt(dice, living.length)], randInt(dice, 16), randInt(dice, 16));
    } else {
      const k = randInt(dice, living.length);
      remove(w, living[k], STARVED);
      living.splice(k, 1);
    }
  }
  expect(w.count).toBe(living.length);
  expect(w.speciesCount[PERSON]).toBe(living.length);

  // walk the chain of every cell: it must hold exactly the living creatures that stand there
  const found = new Set<number>();
  for (let cell = 0; cell < 16 * 16; cell++) {
    for (let i = w.cellHead[cell]; i >= 0; i = w.nextInCell[i]) {
      expect(w.alive[i]).toBe(1);
      expect(w.y[i] * 16 + w.x[i]).toBe(cell);
      expect(found.has(i)).toBe(false);
      found.add(i);
    }
  }
  expect(found.size).toBe(living.length);
});

test('only land can be walked on', () => {
  const w = flatWorld(8);
  expect(walkable(w, 3, 3)).toBe(true);
  expect(walkable(w, -1, 3)).toBe(false);
  expect(walkable(w, 3, 8)).toBe(false);
  w.terrain[3 * 8 + 3] = 0;
  expect(walkable(w, 3, 3)).toBe(false);
});

test('a full world refuses births', () => {
  const w = createWorld(3, { ...defaultSettings(), size: 64, startPeople: 40, startGrazers: 0, startPredators: 0, strays: 0 }, 50);
  expect(w.count).toBe(40);
  for (let n = 0; n < 10; n++) expect(spawn(w, PERSON, w.x[0], w.y[0], 50)).toBeGreaterThanOrEqual(0);
  expect(spawn(w, PERSON, w.x[0], w.y[0], 50)).toBe(-1);
  expect(w.full).toBe(true);
  expect(w.count).toBe(50);
  let most = 0;
  for (let t = 0; t < 2000; t++) {
    stepWorld(w);
    if (w.count > most) most = w.count;
  }
  expect(most).toBeLessThanOrEqual(50);
});

test('a map with no room still starts', () => {
  const crowded = createWorld(5, { ...defaultSettings(), size: 64, water: 0.5, mountains: 0.3, startPeople: 5000, startGrazers: 0, startPredators: 0 });
  expect(crowded.count).toBe(5000);
  expect(allOnLand(crowded)).toBe(true);

  // water and mountain shares that overlap leave no land at all
  const noLand = createWorld(5, { ...defaultSettings(), size: 64, water: 0.75, mountains: 0.3, startPeople: 100 });
  expect(noLand.count).toBe(0);
  stepWorld(noLand);
});

test('lifespans differ by up to a fifth', () => {
  const w = flatWorld(8);
  const spans = new Set<number>();
  for (let n = 0; n < 500; n++) {
    const i = spawn(w, PERSON, 3, 3, 50);
    expect(w.lifespan[i]).toBeGreaterThanOrEqual(720);
    expect(w.lifespan[i]).toBeLessThanOrEqual(1080);
    spans.add(w.lifespan[i]);
  }
  expect(spans.size).toBeGreaterThan(100);
});
