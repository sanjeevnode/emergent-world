import { expect, test } from 'vitest';
import { FIXED, WATER } from '../src/engine/config.ts';
import { growLand, rainNow, season } from '../src/engine/land.ts';
import { stepWorld } from '../src/engine/step.ts';
import { cellAt, flatWorld } from './helpers.ts';

// A year has 360 ticks, so one tick is about one day. The dry half (180 ticks) is longer than a body can go without
// food (about 100 ticks), and that is what gives the seasons their force. With the design's 120 ticks they had none.
test('season is a triangle wave over a year of 360 ticks', () => {
  expect(FIXED.yearLength).toBe(360);
  expect(season(0)).toBe(-1);
  expect(season(90)).toBe(0);
  expect(season(180)).toBe(1);
  expect(season(270)).toBe(0);
  expect(season(360)).toBe(-1);
});

test('rain follows the formula', () => {
  const w = flatWorld(8, { rain: 1, seasonStrength: 0.5 });
  const wettest = FIXED.yearLength / 2;
  w.tick = wettest;
  expect(rainNow(w)).toBeCloseTo(1.5, 12);
  w.tick = 0;
  expect(rainNow(w)).toBeCloseTo(0.5, 12);
  w.tick = wettest;
  w.droughtUntil = wettest + 40;
  expect(rainNow(w)).toBeCloseTo(1.5 * FIXED.droughtFactor, 12);
  w.droughtUntil = 0;
  w.settings.seasonStrength = 1;
  w.tick = 0;
  expect(rainNow(w)).toBe(0);
});

test('wild plants grow slowly', () => {
  const w = flatWorld(8);
  const i = cellAt(w, 3, 3), wet = cellAt(w, 5, 5);
  w.fertility[i] = 0.5; w.soil[i] = 1; w.tilled[i] = 0; w.plants[i] = 0;
  w.terrain[wet] = WATER; w.plants[wet] = 0;
  growLand(w);
  expect(w.plants[i]).toBeCloseTo(0.025, 12);
  expect(w.plants[wet]).toBe(0);
  for (let t = 0; t < 2000; t++) growLand(w);
  expect(w.plants[i]).toBe(FIXED.plantCap);
});

test('a worked field grows 41 times faster', () => {
  const w = flatWorld(8, { farmGain: 40, skillGain: 1 });
  const i = cellAt(w, 3, 3), j = cellAt(w, 4, 4);
  w.fertility[i] = 1; w.soil[i] = 1; w.tilled[i] = 1; w.fieldSkill[i] = 0; w.plants[i] = 0;
  w.fertility[j] = 1; w.soil[j] = 1; w.tilled[j] = 1; w.fieldSkill[j] = 1; w.plants[j] = 0;
  growLand(w);
  expect(w.plants[i]).toBeCloseTo(2.05, 12);
  expect(w.plants[j]).toBeCloseTo(4.05, 12);
});

test('worked soil settles near 0.75', () => {
  const w = flatWorld(8, { soilRecover: 0.002, soilWear: 0.0005 });
  const i = cellAt(w, 3, 3);
  for (let t = 0; t < 5000; t++) { w.tilled[i] = 1; growLand(w); }
  expect(Math.abs(w.soil[i] - 0.75)).toBeLessThan(0.01);

  const hard = flatWorld(8, { soilRecover: 0.002, soilWear: 0.002 });
  for (let t = 0; t < 5000; t++) { hard.tilled[i] = 1; growLand(hard); }
  expect(hard.soil[i]).toBe(FIXED.minSoil);
});

test('a field fades without work', () => {
  const w = flatWorld(8);
  const i = cellAt(w, 3, 3);
  w.tilled[i] = 1;
  growLand(w);
  expect(w.tilled[i]).toBeCloseTo(1 - FIXED.tilledFade, 12);
});

test('one step is one tick', () => {
  const w = flatWorld(8);
  const i = cellAt(w, 3, 3);
  w.plants[i] = 0;
  stepWorld(w);
  expect(w.tick).toBe(1);
  expect(w.plants[i]).toBeGreaterThan(0);
});
