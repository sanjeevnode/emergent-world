import { expect, test } from 'vitest';
import { FIXED, OLD, PERSON, SICK } from '../src/engine/config.ts';
import { OUTPUTS, think } from '../src/engine/brain.ts';
import { spawn } from '../src/engine/creatures.ts';
import { addEvent } from '../src/engine/events.ts';
import { rainNow } from '../src/engine/land.ts';
import { makeSenses, sense } from '../src/engine/senses.ts';
import { stepWorld } from '../src/engine/step.ts';
import { diseaseChance, split, takeTurn } from '../src/engine/turn.ts';
import type { World } from '../src/engine/world.ts';
import { flatWorld, setPlants } from './helpers.ts';

const senses = makeSenses();
const drives = new Float64Array(OUTPUTS);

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

// How many of these creatures are sick.
function sickAmong(w: World, slots: number[]): number {
  return slots.filter(i => w.alive[i] === 1 && w.sick[i] === 1).length;
}

test('people in a crowd get sick, people with room do not', () => {
  const crowded = flatWorld(9, { disease: 0.01, farmGain: 0 });
  setPlants(crowded, 20);
  const crowd: number[] = [];
  for (let n = 0; n < 40; n++) crowd.push(spawn(crowded, PERSON, 4, 4, 50));
  expect(sickAmong(crowded, crowd)).toBe(0);                           // nobody is born sick
  for (const i of crowd) if (crowded.alive[i]) turn(crowded, i);
  // each has about 39 neighbours: the chance is 0.01 * 29 for each of them
  expect(sickAmong(crowded, crowd)).toBeGreaterThan(3);
  expect(crowded.tally.deaths[PERSON * 4 + SICK]).toBe(0);             // the disease does not kill at once
  expect(crowded.count).toBe(40);

  // Eight people with no food around: they live from their bodies, so nobody has a child and they stay eight.
  const roomy = flatWorld(9, { disease: 0.01, farmGain: 0 });
  setPlants(roomy, 0);
  const few: number[] = [];
  for (let n = 0; n < 8; n++) few.push(spawn(roomy, PERSON, 4, 4, 100));
  for (let t = 0; t < 50; t++) for (const i of few) if (roomy.alive[i]) turn(roomy, i);
  expect(roomy.count).toBe(8);
  expect(sickAmong(roomy, few)).toBe(0);
});

// A person alone on good land with the farming rule off, so that it lives on and nothing else happens to it.
function lonePerson(age: number, sick: boolean): { w: World; p: number } {
  const w = flatWorld(9, { farmGain: 0, storeCap: 0 });
  setPlants(w, 20);
  const p = spawn(w, PERSON, 4, 4, 80);
  w.lifespan[p] = 800;
  w.age[p] = age;
  w.sick[p] = sick ? 1 : 0;
  return { w, p };
}

test('a sick creature ages 5 times as fast', () => {
  expect(FIXED.sickAgeing).toBe(5);
  const well = lonePerson(100, false);
  turn(well.w, well.p);
  expect(well.w.age[well.p]).toBe(101);
  const sick = lonePerson(100, true);
  turn(sick.w, sick.p);
  expect(sick.w.age[sick.p]).toBe(105);
});

test('a sick creature dies early, and that is counted as a death by the disease', () => {
  // 600 of 800 days: a well person has 200 days left, a sick one 40
  const sick = lonePerson(600, true);
  for (let t = 0; t < 40; t++) turn(sick.w, sick.p);
  expect(sick.w.alive[sick.p]).toBe(1);                 // age 800: its last day
  turn(sick.w, sick.p);
  expect(sick.w.alive[sick.p]).toBe(0);
  expect(sick.w.tally.deaths[PERSON * 4 + SICK]).toBe(1);
  expect(sick.w.tally.deaths[PERSON * 4 + OLD]).toBe(0);

  const well = lonePerson(600, false);
  for (let t = 0; t < 41; t++) turn(well.w, well.p);
  expect(well.w.alive[well.p]).toBe(1);
});

test('a sick creature stays sick, and its child is born well', () => {
  const { w, p } = lonePerson(100, true);
  for (let t = 0; t < 20; t++) turn(w, p);
  expect(w.sick[p]).toBe(1);
  const child = split(w, p);
  expect(child).toBeGreaterThanOrEqual(0);
  expect(w.sick[child]).toBe(0);
  expect(w.sick[p]).toBe(1);
});

test('a slot that held a sick creature gives a well one', () => {
  const { w, p } = lonePerson(798, true);
  turn(w, p);
  expect(w.alive[p]).toBe(0);                           // dead: its slot is free again
  const next = spawn(w, PERSON, 2, 2, 50);
  expect(next).toBe(p);
  expect(w.sick[next]).toBe(0);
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

test('a plague makes far more of a crowd sick', () => {
  // 40 people on one cell: each has 39 neighbours, 29 too many. Chance to get sick in one turn: 0.001 * 29 = 0.029,
  // and 20 times that during a plague.
  const sickAfterOneRound = (plague: boolean): number => {
    const w = flatWorld(9, { disease: 0.001, farmGain: 0 });
    setPlants(w, 20);
    const crowd: number[] = [];
    for (let n = 0; n < 40; n++) crowd.push(spawn(w, PERSON, 4, 4, 50));
    if (plague) w.plagueUntil = w.tick + FIXED.plagueTicks;
    for (const i of crowd) if (w.alive[i]) turn(w, i);
    return sickAmong(w, crowd);
  };
  expect(sickAfterOneRound(true)).toBeGreaterThan(10);     // about 20 are expected
  expect(sickAfterOneRound(false)).toBeLessThan(6);        // about 1 is expected
});
