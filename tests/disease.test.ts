import { expect, test } from 'vitest';
import { FIXED, PERSON, SICK } from '../src/engine/config.ts';
import { think } from '../src/engine/brain.ts';
import { spawn } from '../src/engine/creatures.ts';
import { addEvent } from '../src/engine/events.ts';
import { rainNow } from '../src/engine/land.ts';
import { makeSenses, sense } from '../src/engine/senses.ts';
import { stepWorld } from '../src/engine/step.ts';
import { diseaseChance, takeTurn } from '../src/engine/turn.ts';
import type { World } from '../src/engine/world.ts';
import { flatWorld, setPlants } from './helpers.ts';

const senses = makeSenses();
const drives = new Float64Array(6);

function turn(w: World, i: number): void {
  sense(w, i, senses);
  think(w, i, senses.inputs, drives);
  takeTurn(w, i, senses, drives);
}

test('crowds are dangerous', () => {
  expect(diseaseChance(0.00001, 10, false)).toBe(0);                  // ten neighbours are still free
  expect(diseaseChance(0.00001, 4, false)).toBe(0);
  expect(diseaseChance(0.00001, 30, false)).toBeCloseTo(0.0002, 12);  // twenty above ten
  expect(diseaseChance(0.00001, 30, true)).toBeCloseTo(0.004, 12);    // a plague: 20 times as much
  expect(diseaseChance(0, 30, true)).toBe(0);
});

test('people in a crowd fall ill, people with room do not', () => {
  const crowded = flatWorld(9, { disease: 0.01, farmGain: 0 });
  setPlants(crowded, 20);
  const crowd: number[] = [];
  for (let n = 0; n < 40; n++) crowd.push(spawn(crowded, PERSON, 4, 4, 50));
  for (const i of crowd) if (crowded.alive[i]) turn(crowded, i);
  // each has about 39 neighbours: the chance is 0.01 * 29 for each of them
  expect(crowded.tally.deaths[PERSON * 4 + SICK]).toBeGreaterThan(3);

  const roomy = flatWorld(9, { disease: 0.01, farmGain: 0 });
  setPlants(roomy, 20);
  const few: number[] = [];
  for (let n = 0; n < 8; n++) few.push(spawn(roomy, PERSON, 4, 4, 50));
  for (let t = 0; t < 50; t++) for (const i of few) if (roomy.alive[i]) turn(roomy, i);
  expect(roomy.tally.deaths[PERSON * 4 + SICK]).toBe(0);
});

test('a plague lasts 100 ticks and multiplies disease by 20', () => {
  const w = flatWorld(9);
  for (let t = 0; t < 50; t++) stepWorld(w);
  addEvent(w, { kind: 'plague' });
  stepWorld(w);                                   // tick 50 runs: the plague starts
  expect(w.plagueUntil).toBe(50 + FIXED.plagueTicks);
  expect(w.tick < w.plagueUntil).toBe(true);
  while (w.tick < 150) stepWorld(w);
  expect(w.tick < w.plagueUntil).toBe(false);     // from tick 150 on the chance is the normal one again
});

test('a drought lasts 300 ticks and cuts the rain to a fifth', () => {
  const w = flatWorld(9, { rain: 1, seasonStrength: 0 });
  for (let t = 0; t < 50; t++) stepWorld(w);
  expect(rainNow(w)).toBe(1);
  addEvent(w, { kind: 'drought' });
  stepWorld(w);
  expect(rainNow(w)).toBeCloseTo(FIXED.droughtFactor, 12);
  while (w.tick < 349) stepWorld(w);
  expect(rainNow(w)).toBeCloseTo(FIXED.droughtFactor, 12);     // tick 349 is the last dry one
  stepWorld(w);
  expect(rainNow(w)).toBe(1);
});

test('a plague kills far more of a crowd', () => {
  // 40 people on one cell: each has 39 neighbours, 29 too many. Chance to fall ill in one turn: 0.001 * 29 = 0.029,
  // and 20 times that during a plague.
  const sickAfterOneRound = (plague: boolean): number => {
    const w = flatWorld(9, { disease: 0.001, farmGain: 0 });
    setPlants(w, 20);
    const crowd: number[] = [];
    for (let n = 0; n < 40; n++) crowd.push(spawn(w, PERSON, 4, 4, 50));
    if (plague) w.plagueUntil = w.tick + FIXED.plagueTicks;
    for (const i of crowd) if (w.alive[i]) turn(w, i);
    return w.tally.deaths[PERSON * 4 + SICK];
  };
  expect(sickAfterOneRound(true)).toBeGreaterThan(10);     // about 20 are expected
  expect(sickAfterOneRound(false)).toBeLessThan(6);        // about 1 is expected
});
