import { expect, test } from 'vitest';
import { FIXED, GRAZER, PERSON, PREDATOR } from '../src/engine/config.ts';
import { OUTPUTS, think } from '../src/engine/brain.ts';
import { spawn } from '../src/engine/creatures.ts';
import { season } from '../src/engine/land.ts';
import { T_GRAZER, T_PERSON, T_PLANTS, T_PREDATOR, makeSenses, sense } from '../src/engine/senses.ts';
import { cellAt, flatWorld, setPlants } from './helpers.ts';

const s = makeSenses();

test('it senses what is around it', () => {
  const w = flatWorld(21);
  setPlants(w, 0);
  w.plants[cellAt(w, 10, 14)] = 20;              // full of plants, 4 cells south
  const p = spawn(w, PERSON, 10, 10, 50);
  const g = spawn(w, GRAZER, 12, 10, 30);        // 2 cells east
  const d = spawn(w, PREDATOR, 10, 7, 60);       // 3 cells north
  w.tick = 17;
  sense(w, p, s);

  expect(s.inputs[0]).toBe(0);                   // energy 50 of 100
  expect(s.inputs[1]).toBe(-1);                  // empty store
  expect(s.inputs[2]).toBe(-1);                  // no plants on its cell
  expect(s.inputs[3]).toBe(1);                   // the richest cell in view is full
  expect(s.inputs[4]).toBe(1);                   // healthy soil
  expect(s.inputs[5]).toBe(-1);                  // not tilled
  expect(s.inputs[6]).toBe(0);                   // no other person in view
  expect(s.inputs[7]).toBeCloseTo(0.75, 12);     // grazer 2 cells away: (4 + 1 - 2) / 4
  expect(s.inputs[8]).toBeCloseTo(0.5, 12);      // predator 3 cells away: (4 + 1 - 3) / 4
  expect(s.inputs[9]).toBe(-1);                  // none of its own kind
  expect(s.inputs[10]).toBe(season(17));
  expect(s.inputs[11]).toBe(season(17 + FIXED.yearLength / 4));      // a quarter of a year later
  expect(s.inputs[12]).toBe(-1);                 // no skill

  expect(s.has[T_PLANTS]).toBe(1);
  expect([s.targetX[T_PLANTS], s.targetY[T_PLANTS]]).toEqual([10, 14]);
  expect(s.has[T_PERSON]).toBe(0);
  expect(s.near[T_GRAZER]).toBe(g);
  expect([s.targetX[T_GRAZER], s.targetY[T_GRAZER]]).toEqual([12, 10]);
  expect(s.near[T_PREDATOR]).toBe(d);
  expect([s.targetX[T_PREDATOR], s.targetY[T_PREDATOR]]).toEqual([10, 7]);
});

test('nothing in view gives 0', () => {
  const w = flatWorld(21);
  setPlants(w, 0);
  const p = spawn(w, PERSON, 10, 10, 50);
  sense(w, p, s);
  expect(s.inputs[6]).toBe(0);
  expect(s.inputs[7]).toBe(0);
  expect(s.inputs[8]).toBe(0);
  expect(s.has[T_PERSON] + s.has[T_GRAZER] + s.has[T_PREDATOR]).toBe(0);
  // with no plants anywhere, the best cell is the one it stands on
  expect([s.targetX[T_PLANTS], s.targetY[T_PLANTS]]).toEqual([10, 10]);
});

test('it cannot see beyond its vision', () => {
  const w = flatWorld(21);
  const p = spawn(w, PERSON, 10, 10, 50);
  spawn(w, GRAZER, 15, 10, 30);                  // 5 cells away, a person sees 4
  sense(w, p, s);
  expect(s.has[T_GRAZER]).toBe(0);
  expect(s.inputs[7]).toBe(0);
});

test('it finds the nearest of each kind', () => {
  const w = flatWorld(21);
  const p = spawn(w, PERSON, 10, 10, 50);
  spawn(w, GRAZER, 13, 10, 30);
  const near = spawn(w, GRAZER, 9, 9, 30);       // diagonal neighbour: 1 cell away
  spawn(w, GRAZER, 10, 13, 30);
  sense(w, p, s);
  expect(s.near[T_GRAZER]).toBe(near);
  expect(s.inputs[7]).toBe(1);
});

test('it counts its own kind', () => {
  const w = flatWorld(21);
  const p = spawn(w, PERSON, 10, 10, 50);
  const a = spawn(w, PERSON, 11, 10, 50);        // 1 away
  const b = spawn(w, PERSON, 10, 12, 50);        // 2 away
  const c = spawn(w, PERSON, 14, 10, 50);        // 4 away: in view, but not "near" for disease
  w.skill[a] = 0.3; w.skill[b] = 0.9; w.skill[c] = 0.5;
  sense(w, p, s);
  expect(s.inputs[9]).toBeCloseTo(2 * 3 / 12 - 1, 12);
  expect(s.crowd).toBe(2);
  expect(s.bestSkill).toBe(0.9);
});

test('sensing and thinking draw no random number', () => {
  const w = flatWorld(21);
  const p = spawn(w, PERSON, 10, 10, 50);
  spawn(w, GRAZER, 12, 10, 30);
  const before = Array.from(w.rng);
  const out = new Float64Array(OUTPUTS);
  sense(w, p, s);
  think(w, p, s.inputs, out);
  expect(Array.from(w.rng)).toEqual(before);
});

test('no NaN at storeCap 0', () => {
  const w = flatWorld(21, { storeCap: 0 });
  const p = spawn(w, PERSON, 10, 10, 50);
  sense(w, p, s);
  for (let k = 0; k < s.inputs.length; k++) expect(Number.isFinite(s.inputs[k])).toBe(true);
  expect(s.inputs[1]).toBe(-1);
});
