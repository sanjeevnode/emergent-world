import { expect, test } from 'vitest';
import { GRAZER, PERSON, SPECIES } from '../src/engine/config.ts';
import { OUTPUTS, O_WORK, rulesOutputs } from '../src/engine/brain.ts';
import { spawn } from '../src/engine/creatures.ts';
import { INPUTS, I_ENERGY, I_SOIL, I_TILLED, makeSenses, sense } from '../src/engine/senses.ts';
import { takeTurn, work } from '../src/engine/turn.ts';
import { cellAt, flatWorld, setPlants } from './helpers.ts';

test('work tills the cell', () => {
  const w = flatWorld(8);
  const p = spawn(w, PERSON, 3, 3, 80);
  w.skill[p] = 0.4;
  work(w, p);
  const cell = cellAt(w, 3, 3);
  expect(w.tilled[cell]).toBe(0.25);
  expect(w.fieldSkill[cell]).toBe(0.4);
  expect(w.worked[p]).toBe(1);
  for (let n = 0; n < 5; n++) work(w, p);
  expect(w.tilled[cell]).toBe(1);
});

test('a working person stays and pays', () => {
  const w = flatWorld(8);
  setPlants(w, 0);
  w.plants[cellAt(w, 6, 3)] = 20;                 // food in view: without work it would walk there
  const p = spawn(w, PERSON, 3, 3, 80);
  const s = makeSenses();
  sense(w, p, s);
  const drives = new Float64Array(OUTPUTS);
  drives[0] = 1;
  drives[O_WORK] = 1;
  takeTurn(w, p, s, drives);
  expect([w.x[p], w.y[p]]).toEqual([3, 3]);
  expect(w.still[p]).toBe(1);
  // it works for workTicks ticks in one go: that is the work and the cost of so many ticks (tests/clock.test.ts)
  const ticks = SPECIES[PERSON].workTicks;
  expect(w.energy[p]).toBe(80 - 1 - 0.5 * ticks);
  expect(w.ledger.working).toBe(0.5 * ticks);
  expect(w.tally.workTicks).toBe(ticks);
  expect(w.tilled[cellAt(w, 3, 3)]).toBe(Math.min(1, 0.25 * ticks));
});

test('only people work', () => {
  const w = flatWorld(8);
  setPlants(w, 0);
  const g = spawn(w, GRAZER, 3, 3, 30);
  const s = makeSenses();
  sense(w, g, s);
  const drives = new Float64Array(OUTPUTS);
  drives[O_WORK] = 1;
  takeTurn(w, g, s, drives);
  expect(w.tilled[cellAt(w, 3, 3)]).toBe(0);
  expect(w.worked[g]).toBe(0);
  expect(w.ledger.working).toBe(0);
});

test('the fixed farming rule', () => {
  const out = new Float64Array(OUTPUTS);
  const person = (energy01: number, soil: number, tilled: number) => {
    const inputs = new Float64Array(INPUTS);
    inputs[I_ENERGY] = 2 * energy01 - 1;
    inputs[I_SOIL] = 2 * soil - 1;
    inputs[I_TILLED] = 2 * tilled - 1;
    rulesOutputs(PERSON, inputs, out);
    return out[O_WORK];
  };
  expect(person(0.8, 1, 0)).toBeGreaterThan(0);       // fed, good soil, a field that needs work
  expect(person(0.4, 1, 0)).toBeLessThan(0);          // too hungry to work
  expect(person(0.8, 1, 0.9)).toBeLessThan(0);        // the field is in good shape
  expect(person(0.8, 0.2, 0)).toBeLessThan(0);        // the soil is worn out

  const inputs = new Float64Array(INPUTS);
  inputs[I_ENERGY] = 0.6; inputs[I_SOIL] = 1; inputs[I_TILLED] = -1;
  rulesOutputs(GRAZER, inputs, out);
  expect(out[O_WORK]).toBeLessThan(0);
});
