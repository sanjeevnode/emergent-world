import { expect, test } from 'vitest';
import { PERSON } from '../src/engine/config.ts';
import { spawn } from '../src/engine/creatures.ts';
import { findVillages, measure } from '../src/engine/measure.ts';
import type { World } from '../src/engine/world.ts';
import { flatWorld } from './helpers.ts';

// A person that has stood still for 25 ticks (settled) or for `still` ticks.
function settler(w: World, x: number, y: number, still = 25): void {
  const p = spawn(w, PERSON, x, y, 50);
  w.still[p] = still;
}

test('eight settled neighbours are a village', () => {
  const w = flatWorld(21);
  for (let k = 0; k < 8; k++) settler(w, 2 + 2 * k, 2);          // a chain with gaps of 2 cells
  expect(findVillages(w)).toEqual([{ x: 9, y: 2, size: 8 }]);
  const m = measure(w);
  expect(m.villages).toBe(1);
  expect(m.largestVillage).toBe(8);
  expect(m.settledShare).toBe(1);
});

test('seven are not', () => {
  const w = flatWorld(21);
  for (let k = 0; k < 7; k++) settler(w, 2 + 2 * k, 2);
  expect(findVillages(w)).toEqual([]);
  expect(measure(w).villages).toBe(0);
});

test('a gap of three cells splits a village', () => {
  const w = flatWorld(21);
  for (let k = 0; k < 4; k++) settler(w, 2 + k, 2);              // cells 2 to 5
  for (let k = 0; k < 4; k++) settler(w, 8 + k, 2);              // cells 8 to 11: 3 cells from the first group
  expect(findVillages(w)).toEqual([]);
});

test('far groups are separate villages, the largest first', () => {
  const w = flatWorld(21);
  for (let k = 0; k < 8; k++) settler(w, 2 + (k % 4), 2 + Math.floor(k / 4));
  for (let k = 0; k < 10; k++) settler(w, 12 + (k % 5), 10 + Math.floor(k / 5));
  const villages = findVillages(w);
  expect(villages.map(v => v.size)).toEqual([10, 8]);
  expect(measure(w).largestVillage).toBe(10);
});

test('people on one cell count one by one', () => {
  const w = flatWorld(21);
  for (let k = 0; k < 8; k++) settler(w, 5, 5);
  expect(findVillages(w)).toEqual([{ x: 5, y: 5, size: 8 }]);
});

test('wanderers do not count', () => {
  const w = flatWorld(21);
  for (let k = 0; k < 8; k++) settler(w, 2 + k, 2, 5);
  expect(findVillages(w)).toEqual([]);
  expect(measure(w).settledShare).toBe(0);
});
