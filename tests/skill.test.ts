import { expect, test } from 'vitest';
import { GRAZER, PERSON } from '../src/engine/config.ts';
import { OUTPUTS, think } from '../src/engine/brain.ts';
import { spawn } from '../src/engine/creatures.ts';
import { makeSenses, sense } from '../src/engine/senses.ts';
import { split, takeTurn, work } from '../src/engine/turn.ts';
import type { World } from '../src/engine/world.ts';
import { flatWorld, setPlants } from './helpers.ts';

const senses = makeSenses();
const drives = new Float64Array(OUTPUTS);

function turn(w: World, i: number): void {
  sense(w, i, senses);
  think(w, i, senses.inputs, drives);
  takeTurn(w, i, senses, drives);
}

test('an idea raises skill by 0.1', () => {
  const w = flatWorld(8, { ideaChance: 1 });
  const p = spawn(w, PERSON, 3, 3, 80);
  work(w, p);
  expect(w.skill[p]).toBeCloseTo(0.1, 12);
});

test('no idea without the chance', () => {
  const w = flatWorld(8, { ideaChance: 0 });
  const p = spawn(w, PERSON, 3, 3, 80);
  for (let n = 0; n < 200; n++) work(w, p);
  expect(w.skill[p]).toBe(0);
});

test('ideas get harder as skill rises', () => {
  const w = flatWorld(8, { ideaChance: 0.02 });
  const p = spawn(w, PERSON, 3, 3, 80);
  let ideas = 0;
  for (let n = 0; n < 10_000; n++) {
    w.skill[p] = 1;                       // held at 1: the chance is 0.02 / (1 + 1)^2 = 0.005
    work(w, p);
    if (w.skill[p] > 1) ideas++;
  }
  expect(ideas).toBeGreaterThan(20);      // 50 are expected
  expect(ideas).toBeLessThan(80);
});

test('a child learns from its parent', () => {
  const w = flatWorld(8, { teachLoss: 0.1 });
  const parent = spawn(w, PERSON, 3, 3, 100);
  w.store[parent] = 60;
  w.skill[parent] = 1;
  const child = split(w, parent);
  expect(w.skill[child]).toBeCloseTo(0.9, 12);
  expect(w.skill[parent]).toBe(1);
});

// A tenth, not a half: learning from a neighbour takes a large part of a life.
// So what a parent teaches its child matters (the lever "Teaching loss"), and skill does not only go up.
// A turn has one look for each of its ticks: a long turn teaches as much as so many short ones did.
test('one look at a more skilled person closes a tenth of the gap', () => {
  const w = flatWorld(9, { copyChance: 1 });
  setPlants(w, 20);
  const novice = spawn(w, PERSON, 4, 4, 50), master = spawn(w, PERSON, 5, 4, 50);
  w.skill[master] = 1;
  turn(w, novice);
  const looks = w.span[novice];
  expect(looks).toBeGreaterThanOrEqual(1);
  expect(w.skill[novice]).toBeCloseTo(1 - 0.9 ** looks, 12);      // after one look 0.1, after two 0.19, ...
  turn(w, master);                        // the master sees only a less skilled person: nothing to copy
  expect(w.skill[master]).toBe(1);
});

test('no copying without the chance', () => {
  const w = flatWorld(9, { copyChance: 0 });
  setPlants(w, 20);
  const novice = spawn(w, PERSON, 4, 4, 50), master = spawn(w, PERSON, 5, 4, 50);
  w.skill[master] = 1;
  for (let n = 0; n < 50; n++) turn(w, novice);
  expect(w.skill[novice]).toBe(0);
});

test('animals have no skill', () => {
  const w = flatWorld(9, { copyChance: 1 });
  setPlants(w, 20);
  const g = spawn(w, GRAZER, 4, 4, 30), master = spawn(w, PERSON, 5, 4, 50);
  w.skill[master] = 1;
  turn(w, g);
  expect(w.skill[g]).toBe(0);
});
