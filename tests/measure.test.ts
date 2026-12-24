import { expect, test } from 'vitest';
import { PERSON } from '../src/engine/config.ts';
import { spawn } from '../src/engine/creatures.ts';
import { MEASURE_KEYS, countCollapse, gini, measure } from '../src/engine/measure.ts';
import { stepWorld } from '../src/engine/step.ts';
import { flatWorld } from './helpers.ts';

test('gini', () => {
  expect(gini(new Float64Array([1, 1, 1, 1]), 4)).toBeCloseTo(0, 12);
  expect(gini(new Float64Array([0, 0, 0, 4]), 4)).toBeCloseTo(0.75, 12);
  expect(gini(new Float64Array([4, 0, 0, 0]), 4)).toBeCloseTo(0.75, 12);
  expect(gini(new Float64Array(0), 0)).toBe(0);
  expect(gini(new Float64Array([0, 0]), 2)).toBe(0);
});

test('an empty world measures zeros', () => {
  const w = flatWorld(8);
  for (let t = 0; t < 20; t++) stepWorld(w);
  const m = measure(w);
  for (const key of MEASURE_KEYS) expect(Number.isFinite(m[key]), key).toBe(true);
  expect(m.people).toBe(0);
  expect(m.gini).toBe(0);
  expect(w.history.length).toBe(2);
});

test('it counts people, wealth and the settled', () => {
  const w = flatWorld(8);
  const a = spawn(w, PERSON, 1, 1, 30);
  const b = spawn(w, PERSON, 5, 5, 50);
  w.store[b] = 40;
  w.still[b] = 25;
  w.skill[a] = 0.2; w.skill[b] = 0.6;
  const m = measure(w);
  expect(m.people).toBe(2);
  expect(m.meanWealth).toBe(60);
  expect(m.settledShare).toBe(0.5);
  expect(m.meanSkill).toBeCloseTo(0.4, 12);
  expect(m.maxSkill).toBe(0.6);
  expect(m.gini).toBeCloseTo(0.25, 12);
});

test('a collapse is counted once', () => {
  const w = flatWorld(8);
  const record = (people: number) => { w.tick += 10; countCollapse(w, people); };
  for (let n = 0; n < 10; n++) record(100);
  record(80);
  expect(w.collapses).toBe(0);
  record(55);                       // 45% below the 100 of a few records ago
  expect(w.collapses).toBe(1);
  record(50);
  record(45);
  expect(w.collapses).toBe(1);
});

test('a few people dying is not a collapse', () => {
  const w = flatWorld(8);
  const record = (people: number) => { w.tick += 10; countCollapse(w, people); };
  for (let n = 0; n < 5; n++) record(10);
  record(4);
  expect(w.collapses).toBe(0);
});
