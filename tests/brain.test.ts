import { expect, test } from 'vitest';
import { BLANK, GRAZER, INSTINCT, PERSON, PREDATOR, RULES } from '../src/engine/config.ts';
import {
  HIDDEN, INPUT_NAMES, OUTPUT_NAMES, O_GRAZER, O_PERSON, O_PLANTS, O_PREDATOR, O_WORK, OUTPUTS, WEIGHTS,
  forward, inheritBrain, initBrain, rulesOutputs, squash, think,
} from '../src/engine/brain.ts';
import { spawn } from '../src/engine/creatures.ts';
import { INPUTS } from '../src/engine/senses.ts';
import { split } from '../src/engine/turn.ts';
import { flatWorld } from './helpers.ts';

const quiet = new Float64Array(INPUTS);       // every sense at 0
const out = new Float64Array(OUTPUTS);

test('squash keeps a number between -1 and 1', () => {
  expect(squash(0)).toBe(0);
  expect(squash(1)).toBe(0.5);
  expect(squash(-3)).toBe(-0.75);
  expect(squash(1e9)).toBeLessThan(1);
});

test('a brain is 246 numbers', () => {
  expect(WEIGHTS).toBe(259);        // 246 until 2026-12-25: the output "hurry or rest" added 13 (tests/hurry.test.ts)
  expect(INPUTS * HIDDEN + HIDDEN + HIDDEN * OUTPUTS + OUTPUTS).toBe(259);
  expect(INPUT_NAMES.length).toBe(INPUTS);
  expect(OUTPUT_NAMES.length).toBe(OUTPUTS);
});

test('a hand-made network', () => {
  // two creatures' worth of weights, to prove that the second one is read from its own place
  const weights = new Float32Array(WEIGHTS * 2);
  const at = WEIGHTS;
  weights[at + 0] = 1;                                   // hidden neuron 0 listens to input 0
  weights[at + INPUTS * HIDDEN + HIDDEN + 0] = 2;        // output 0 listens to hidden neuron 0
  weights[at + INPUTS * HIDDEN + HIDDEN + HIDDEN * OUTPUTS + 1] = 1;   // output 1 has a bias of 1
  const inputs = new Float64Array(INPUTS);
  inputs[0] = 1;
  forward(weights, at, inputs, out);
  expect(out[0]).toBe(0.5);                              // hidden 0 = squash(1) = 0.5, output 0 = squash(2 * 0.5)
  expect(out[1]).toBe(0.5);                              // squash(1)
  expect(Array.from(out.slice(2))).toEqual(new Array(OUTPUTS - 2).fill(0));      // every other output is silent
});

test('instincts point the right way', () => {
  const w = flatWorld(8, { brainMode: INSTINCT });
  for (let n = 0; n < 200; n++) {
    const p = spawn(w, PERSON, 3, 3, 50), g = spawn(w, GRAZER, 3, 3, 30), d = spawn(w, PREDATOR, 3, 3, 60);
    for (const i of [p, g, d]) initBrain(w, i);

    think(w, p, quiet, out);
    expect(out[O_PLANTS]).toBeGreaterThan(0);
    expect(out[O_GRAZER]).toBeGreaterThan(0);        // people hunt grazers
    expect(out[O_PREDATOR]).toBeLessThan(0);         // and run from predators

    think(w, g, quiet, out);
    expect(out[O_PLANTS]).toBeGreaterThan(0);
    expect(out[O_PERSON]).toBeLessThan(0);
    expect(out[O_PREDATOR]).toBeLessThan(0);

    think(w, d, quiet, out);
    expect(out[O_GRAZER]).toBeGreaterThan(0);
    expect(out[O_PERSON]).toBeGreaterThan(0);
  }
});

test('the work habit starts random', () => {
  const w = flatWorld(8, { brainMode: INSTINCT });
  let workers = 0;
  for (let n = 0; n < 200; n++) {
    const p = spawn(w, PERSON, 3, 3, 50);
    initBrain(w, p);
    think(w, p, quiet, out);
    if (out[O_WORK] > 0) workers++;
  }
  expect(workers).toBeGreaterThan(60);
  expect(workers).toBeLessThan(140);
});

test('blank brains know nothing', () => {
  const w = flatWorld(8, { brainMode: BLANK });
  let towardFood = 0;
  for (let n = 0; n < 200; n++) {
    const p = spawn(w, PERSON, 3, 3, 50);
    initBrain(w, p);
    think(w, p, quiet, out);
    if (out[O_PLANTS] > 0) towardFood++;
  }
  expect(towardFood).toBeGreaterThan(60);
  expect(towardFood).toBeLessThan(140);
});

test('a child is almost its parent', () => {
  const w = flatWorld(8, { brainMode: BLANK, mutation: 0.05 });
  const parent = spawn(w, PERSON, 3, 3, 50), child = spawn(w, PERSON, 3, 3, 50);
  initBrain(w, parent);
  inheritBrain(w, parent, child);
  let difference = 0;
  for (let k = 0; k < WEIGHTS; k++) difference += Math.abs(w.weights[child * WEIGHTS + k] - w.weights[parent * WEIGHTS + k]);
  expect(difference / WEIGHTS).toBeGreaterThan(0.02);
  expect(difference / WEIGHTS).toBeLessThan(0.06);

  w.settings.mutation = 0;
  inheritBrain(w, parent, child);
  expect(Array.from(w.weights.subarray(child * WEIGHTS, (child + 1) * WEIGHTS)))
    .toEqual(Array.from(w.weights.subarray(parent * WEIGHTS, (parent + 1) * WEIGHTS)));
});

test('a birth hands the brain down', () => {
  const w = flatWorld(8, { brainMode: BLANK, mutation: 0 });
  const parent = spawn(w, PERSON, 3, 3, 100);
  initBrain(w, parent);
  w.store[parent] = 60;
  const child = split(w, parent);
  expect(Array.from(w.weights.subarray(child * WEIGHTS, (child + 1) * WEIGHTS)))
    .toEqual(Array.from(w.weights.subarray(parent * WEIGHTS, (parent + 1) * WEIGHTS)));
});

test('rules mode ignores the weights', () => {
  const w = flatWorld(8, { brainMode: RULES });
  const p = spawn(w, PERSON, 3, 3, 50);
  w.weights.fill(5);
  const byRules = new Float64Array(OUTPUTS);
  rulesOutputs(PERSON, quiet, byRules);
  think(w, p, quiet, out);
  expect(Array.from(out)).toEqual(Array.from(byRules));
});
