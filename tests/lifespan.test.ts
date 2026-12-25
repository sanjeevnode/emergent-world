// The lever "Life span": it multiplies the length of every life.

import { expect, test } from 'vitest';
import { LEVERS, OLD, PERSON, defaultSettings } from '../src/engine/config.ts';
import { OUTPUTS, think } from '../src/engine/brain.ts';
import { spawn } from '../src/engine/creatures.ts';
import { makeSenses, sense } from '../src/engine/senses.ts';
import { takeTurn } from '../src/engine/turn.ts';
import { createWorld } from '../src/engine/world.ts';
import type { World } from '../src/engine/world.ts';
import { flatWorld, setPlants } from './helpers.ts';

const senses = makeSenses();
const drives = new Float64Array(OUTPUTS);

function turn(w: World, i: number): void {
  sense(w, i, senses);
  think(w, i, senses.inputs, drives);
  takeTurn(w, i, senses, drives);
}

// A person on good land, whose own length of life is 800 days at life span 1.
function personAged(w: World, age: number): number {
  setPlants(w, 20);
  const p = spawn(w, PERSON, 3, 3, 80);
  w.lifespan[p] = 800;
  w.age[p] = age;
  return p;
}

// The default is 1, so the default world is the same as before the lever existed.
test('the lever "Life span" is 1 by default', () => {
  const lever = LEVERS.find(l => l.name === 'lifeSpan')!;
  expect(lever).toBeDefined();
  expect(lever.def).toBe(1);
  expect(lever.min).toBe(0.2);
  expect(lever.max).toBe(3);
  expect(lever.group).toBe('Life');
  expect(lever.applies).toBe('now');
  expect(defaultSettings().lifeSpan).toBe(1);
});

test('with life span 1 a creature dies of old age when it is older than its own length of life', () => {
  const w = flatWorld(8);
  const p = personAged(w, 799);
  turn(w, p);                                  // 800 days old: the last day
  expect(w.alive[p]).toBe(1);
  turn(w, p);
  expect(w.alive[p]).toBe(0);
  expect(w.tally.deaths[PERSON * 4 + OLD]).toBe(1);
});

test('a life span of one half ends a life at half its length', () => {
  const w = flatWorld(8, { lifeSpan: 0.5 });
  const p = personAged(w, 399);
  turn(w, p);                                  // 400 days old: half of 800
  expect(w.alive[p]).toBe(1);
  turn(w, p);
  expect(w.alive[p]).toBe(0);
  expect(w.tally.deaths[PERSON * 4 + OLD]).toBe(1);
});

test('a life span of two lets a creature live twice as long', () => {
  const w = flatWorld(8, { lifeSpan: 2 });
  const p = personAged(w, 1599);
  turn(w, p);
  expect(w.alive[p]).toBe(1);
  turn(w, p);
  expect(w.alive[p]).toBe(0);
});

test('the lever acts at once on everybody who lives', () => {
  const w = flatWorld(8);
  const p = personAged(w, 500);
  turn(w, p);
  expect(w.alive[p]).toBe(1);                  // 501 of 800 days
  w.settings.lifeSpan = 0.5;                   // now no life of 800 days is longer than 400
  turn(w, p);
  expect(w.alive[p]).toBe(0);
  expect(w.tally.deaths[PERSON * 4 + OLD]).toBe(1);
});

// Without this, a world with a short life span would lose half of its first creatures on the first day.
test('the first creatures of a world are in the first half of their lives, with any life span', () => {
  for (const lifeSpan of [0.2, 1, 3]) {
    const w = createWorld(3, { ...defaultSettings(), size: 64, lifeSpan }, 2000);
    let oldest = 0;
    for (let i = 0; i < w.cap; i++) {
      if (!w.alive[i]) continue;
      const share = w.age[i] / (w.lifespan[i] * lifeSpan);
      expect(share).toBeLessThanOrEqual(0.5);
      if (share > oldest) oldest = share;
    }
    expect(oldest, 'life span ' + lifeSpan).toBeGreaterThan(0.4);     // and they are spread over that half
  }
});
