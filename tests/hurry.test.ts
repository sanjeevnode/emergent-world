// Hurry and rest: the network of a creature chooses its own pace. The owner asked for it on 2026-12-25
// ("the neural network tick based on surroundings") and said yes to step 2 of the suggestion.
//
// The network has a seventh output, "hurry or rest".
// High: the creature hurries. Its walk goes twice as far in the same ticks, and costs twice as much.
// Low: the creature rests. It sleeps for some ticks at half the cost of living, and does nothing else.
// In between: everything is as it was. Nobody tells a creature when to hurry or to rest.

import { expect, test } from 'vitest';
import { OUTPUTS, OUTPUT_NAMES, O_PACE, O_WANDER, O_WORK, WEIGHTS, rulesOutputs, think } from '../src/engine/brain.ts';
import { A_ATTACK, A_EAT, A_HURRY, A_REST, A_WALK, A_WORK, doingNow } from '../src/engine/clock.ts';
import { BLANK, FIXED, GRAZER, INSTINCT, PERSON, PREDATOR, SPECIES, defaultSettings } from '../src/engine/config.ts';
import { spawn } from '../src/engine/creatures.ts';
import { MEASURE_KEYS, measure } from '../src/engine/measure.ts';
import { INPUTS, makeSenses, sense } from '../src/engine/senses.ts';
import { stepWorld } from '../src/engine/step.ts';
import { busyTick, stepCost, takeTurn } from '../src/engine/turn.ts';
import { createWorld } from '../src/engine/world.ts';
import type { World } from '../src/engine/world.ts';
import { booksEnergy, cellAt, flatWorld, livingEnergy, setPlants } from './helpers.ts';

const senses = makeSenses();

// One decision of creature i with outputs that the test sets by hand. Outputs that are not named are 0.
function decide(w: World, i: number, outputs: Record<number, number>): void {
  sense(w, i, senses);
  const out = new Float64Array(OUTPUTS);
  for (const [k, value] of Object.entries(outputs)) out[Number(k)] = value;
  takeTurn(w, i, senses, out);
}

// A bare world with poor soil, and one creature in it that is on its way east.
function walker(species: number, energy: number): { w: World; i: number } {
  const w = flatWorld(32, { regrow: 0 });
  setPlants(w, 0);
  w.soil.fill(0.1);
  const i = spawn(w, species, 4, 4, energy);
  w.ledger.start += energy;
  w.headX[i] = 1; w.headY[i] = 0;
  return { w, i };
}

// ---------------------------------------------------------------------------------------------- the output

test('the network has a seventh output, "hurry or rest"', () => {
  expect(OUTPUTS).toBe(7);
  expect(O_PACE).toBe(6);
  expect(OUTPUT_NAMES.length).toBe(7);
  expect(OUTPUT_NAMES[O_PACE]).toBe('hurry or rest');
  expect(WEIGHTS).toBe(INPUTS * 12 + 12 + 12 * 7 + 7);       // 259: thirteen more than before
  // the two limits lie on the two sides of 0, so an output near 0 changes nothing
  expect(FIXED.hurryAbove).toBeGreaterThan(0);
  expect(FIXED.restBelow).toBeLessThan(0);
});

test('the fixed rules neither hurry nor rest', () => {
  const out = new Float64Array(OUTPUTS).fill(9);
  for (const species of [PERSON, GRAZER, PREDATOR]) {
    rulesOutputs(species, new Float64Array(INPUTS), out);
    expect(out[O_PACE]).toBe(0);
  }
});

// ---------------------------------------------------------------------------------------------- hurry

test('a creature that hurries walks twice as far in the same ticks', () => {
  expect(FIXED.hurrySteps).toBe(2);
  for (const species of [PERSON, GRAZER, PREDATOR]) {
    const kind = SPECIES[species];
    const slow = walker(species, kind.startEnergy), fast = walker(species, kind.startEnergy);
    decide(slow.w, slow.i, { [O_WANDER]: 1 });
    decide(fast.w, fast.i, { [O_WANDER]: 1, [O_PACE]: 1 });
    expect(slow.w.x[slow.i], kind.name).toBe(4 + kind.steps);
    expect(fast.w.x[fast.i], kind.name).toBe(4 + kind.steps * FIXED.hurrySteps);
    expect(fast.w.y[fast.i]).toBe(4);
    // the same number of ticks for both
    expect(slow.w.span[slow.i]).toBe(kind.walkTicks);
    expect(fast.w.span[fast.i]).toBe(kind.walkTicks);
    expect(slow.w.act[slow.i]).toBe(A_WALK);
    expect(fast.w.act[fast.i]).toBe(A_WALK | A_HURRY);
    expect(fast.w.movedX[fast.i]).toBe(kind.steps * FIXED.hurrySteps);
  }
});

test('a hurried walk costs twice: the living of its ticks, and each step', () => {
  for (const species of [PERSON, GRAZER, PREDATOR]) {
    const kind = SPECIES[species];
    const slow = walker(species, kind.startEnergy), fast = walker(species, kind.startEnergy);
    decide(slow.w, slow.i, { [O_WANDER]: 1 });
    decide(fast.w, fast.i, { [O_WANDER]: 1, [O_PACE]: 1 });
    const step = stepCost(slow.w, slow.i);
    // the slow one: the first tick of living, and its steps
    expect(slow.w.energy[slow.i], kind.name).toBeCloseTo(kind.startEnergy - kind.costTick - step * kind.steps, 10);
    // the fast one: twice as many steps at twice the price, and one more cost of living for each tick of the walk
    const moving = FIXED.hurryCost * step * kind.steps * FIXED.hurrySteps + (FIXED.hurryCost - 1) * kind.costTick * kind.walkTicks;
    expect(fast.w.energy[fast.i], kind.name).toBeCloseTo(kind.startEnergy - kind.costTick - moving, 10);
    expect(fast.w.ledger.moving, kind.name).toBeCloseTo(moving, 10);
    expect(fast.w.ledger.living).toBeCloseTo(kind.costTick, 10);
    // each cell costs more in a hurry: that is the price of the speed
    const slowWalk = kind.costTick * kind.walkTicks + step * kind.steps, fastWalk = kind.costTick * kind.walkTicks + moving;
    expect(fastWalk / (kind.steps * FIXED.hurrySteps), kind.name).toBeGreaterThan(slowWalk / kind.steps);
    // and the books still balance
    expect(livingEnergy(fast.w)).toBeCloseTo(booksEnergy(fast.w), 9);
  }
});

test('a creature that wants to hurry but does not walk pays nothing more', () => {
  // a person that works its field in a hurry: work is not made faster
  const w = flatWorld(8, { regrow: 0, ideaChance: 0 });
  setPlants(w, 0);
  const p = spawn(w, PERSON, 3, 3, 80);
  decide(w, p, { [O_WORK]: 1, [O_PACE]: 1 });
  expect(w.act[p]).toBe(A_WORK);
  expect(w.span[p]).toBe(SPECIES[PERSON].workTicks);
  expect(w.energy[p]).toBeCloseTo(80 - SPECIES[PERSON].costTick - FIXED.workCost * SPECIES[PERSON].workTicks, 10);
  // a grazer that stays where it is and eats: a meal is not made faster either
  const meadow = flatWorld(8, { regrow: 0 });
  setPlants(meadow, 0);
  meadow.plants[cellAt(meadow, 3, 3)] = 20;
  const g = spawn(meadow, GRAZER, 3, 3, 10);
  decide(meadow, g, { [O_PACE]: 1 });
  expect(meadow.act[g]).toBe(A_EAT);
  expect(meadow.span[g]).toBe(SPECIES[GRAZER].eatTicks);
  expect(meadow.ledger.moving).toBe(0);
});

// ---------------------------------------------------------------------------------------------- rest

test('a creature that rests does nothing for restTicks ticks, at a part of the cost of living', () => {
  expect(FIXED.restTicks).toBeGreaterThanOrEqual(2);
  expect(FIXED.restCost).toBeGreaterThan(0);
  expect(FIXED.restCost).toBeLessThan(1);
  // a hungry grazer on a full cell, with a pull to the east: awake it would eat or walk
  const w = flatWorld(8, { regrow: 0 });
  setPlants(w, 20);
  const g = spawn(w, GRAZER, 3, 3, 10);
  w.ledger.start += 10;
  decide(w, g, { [O_WANDER]: 1, [O_PACE]: -1 });
  const asleep = SPECIES[GRAZER].costTick * FIXED.restCost;
  expect(w.act[g]).toBe(A_REST);
  expect([w.x[g], w.y[g]]).toEqual([3, 3]);
  expect(w.plants[cellAt(w, 3, 3)]).toBe(20);
  expect(w.span[g]).toBe(FIXED.restTicks);
  expect(w.busy[g]).toBe(FIXED.restTicks - 1);
  expect(w.energy[g]).toBeCloseTo(10 - asleep, 10);
  expect(w.age[g]).toBe(1);
  // the other ticks of its sleep: it pays the same small cost, gets older, and does nothing
  for (let t = 2; t <= FIXED.restTicks; t++) {
    busyTick(w, g);
    expect(w.energy[g]).toBeCloseTo(10 - t * asleep, 10);
    expect(w.age[g]).toBe(t);
    expect(w.plants[cellAt(w, 3, 3)]).toBe(20);
  }
  expect(w.busy[g]).toBe(0);
  expect(w.ledger.living).toBeCloseTo(FIXED.restTicks * asleep, 10);
  expect(livingEnergy(w)).toBeCloseTo(booksEnergy(w), 9);
});

test('rest comes before everything else: a resting creature does not work, eat or attack', () => {
  // a person with the work switch on
  const farm = flatWorld(8, { regrow: 0 });
  setPlants(farm, 20);
  const p = spawn(farm, PERSON, 3, 3, 80);
  decide(farm, p, { [O_WORK]: 1, [O_PACE]: -1 });
  expect(farm.act[p]).toBe(A_REST);
  expect(farm.tilled[cellAt(farm, 3, 3)]).toBe(0);
  expect(farm.tally.workTicks).toBe(0);
  expect(farm.plants[cellAt(farm, 3, 3)]).toBe(20);
  // a hungry predator next to a lone grazer
  for (let n = 0; n < 50; n++) {
    const w = flatWorld(9, { regrow: 0 });
    w.rng[0] += n;
    const hunter = spawn(w, PREDATOR, 4, 4, 50), prey = spawn(w, GRAZER, 5, 4, 40);
    decide(w, hunter, { [O_PACE]: -1 });
    expect(w.act[hunter] & A_ATTACK).toBe(0);
    expect(w.alive[prey]).toBe(1);
    expect(w.ledger.attacking).toBe(0);
  }
});

test('doingNow says "resting" for a sleeper and "hurrying" for a fast walker', () => {
  const { w, i } = walker(GRAZER, 30);
  decide(w, i, { [O_WANDER]: 1, [O_PACE]: 1 });
  expect(doingNow(w, i)).toEqual({ what: 'hurrying', left: SPECIES[GRAZER].walkTicks - 1 });
  const sleeper = walker(GRAZER, 30);
  decide(sleeper.w, sleeper.i, { [O_PACE]: -1 });
  expect(doingNow(sleeper.w, sleeper.i)).toEqual({ what: 'resting', left: FIXED.restTicks - 1 });
});

// ---------------------------------------------------------------------------------------------- where the habit comes from

// Pace is not an instinct. Like the habit of working, each first creature has its own, by chance,
// and the children of those who choose well become many.
test('the first creatures of a world each have their own habit of pace', () => {
  for (const brainMode of [INSTINCT, BLANK]) {
    const w = createWorld(7, { ...defaultSettings(), size: 64, brainMode, startPeople: 300, startGrazers: 300, startPredators: 0 }, 2000);
    const out = new Float64Array(OUTPUTS);
    let hurry = 0, rest = 0;
    for (let i = 0; i < w.cap; i++) {
      if (!w.alive[i]) continue;
      sense(w, i, senses);
      think(w, i, senses.inputs, out);
      if (out[O_PACE] > FIXED.hurryAbove) hurry++;
      if (out[O_PACE] < FIXED.restBelow) rest++;
    }
    // some would hurry now, some would rest now, and most would do neither
    expect(hurry / w.count).toBeGreaterThan(0.05);
    expect(rest / w.count).toBeGreaterThan(0.05);
    expect((hurry + rest) / w.count).toBeLessThan(0.7);
  }
});

// ---------------------------------------------------------------------------------------------- the whole world

test('in a running world some creatures hurry and some rest, and the energy books balance', () => {
  const w = createWorld(3, { ...defaultSettings(), size: 64 }, 4000);
  let hurried = 0, rested = 0, turns = 0;
  for (let t = 0; t < 400; t++) {
    stepWorld(w);
    for (let i = 0; i < w.cap; i++) {
      if (!w.alive[i] || w.busy[i] !== w.span[i] - 1 || w.born[i] === w.tick - 1) continue;      // not the first tick of a turn
      turns++;
      if ((w.act[i] & A_HURRY) !== 0) {
        hurried++;
        expect(w.act[i] & A_WALK).toBe(A_WALK);                      // only a walk is hurried
        expect(Math.max(Math.abs(w.movedX[i]), Math.abs(w.movedY[i]))).toBeLessThanOrEqual(SPECIES[w.species[i]].steps * FIXED.hurrySteps);
      }
      if ((w.act[i] & A_REST) !== 0) {
        rested++;
        expect(w.act[i]).toBe(A_REST);                                // a rest is nothing but a rest
        expect(w.span[i]).toBe(FIXED.restTicks);
      }
    }
  }
  expect(turns).toBeGreaterThan(1000);
  expect(hurried).toBeGreaterThan(20);
  expect(rested).toBeGreaterThan(20);
  const turnover = w.ledger.start + w.ledger.plantsEaten + w.ledger.preyEaten;
  expect(Math.abs(livingEnergy(w) - booksEnergy(w))).toBeLessThan(turnover * 1e-9);
});

test('the measurements say how much of the walking is hurried and how much of the time is rest', () => {
  expect(MEASURE_KEYS).toContain('hurryShare');
  expect(MEASURE_KEYS).toContain('restShare');
  const w = createWorld(3, { ...defaultSettings(), size: 64 }, 4000);
  for (let t = 0; t < 200; t++) stepWorld(w);
  const last = w.history[w.history.length - 1];
  for (const share of [last.hurryShare, last.restShare]) {
    expect(share).toBeGreaterThan(0);
    expect(share).toBeLessThan(1);
  }
  // a world of fixed rules has neither
  const rules = createWorld(3, { ...defaultSettings(), size: 64, brainMode: 2 }, 4000);
  for (let t = 0; t < 50; t++) stepWorld(rules);
  expect(measure(rules).hurryShare).toBe(0);
  expect(rules.history.every(m => m.hurryShare === 0 && m.restShare === 0)).toBe(true);
});

// "Settled" means: it has stayed on its cell for FIXED.settleTicks ticks. A creature that sleeps does not move either,
// but it does not live from its cell while it sleeps. So the ticks of a rest do not count: they neither add to the
// time it has stayed, nor end it. (Found on the first run of the checks with rest: worlds full of sleepers looked settled.)
test('a creature that rests is not counted as staying in one place', () => {
  const w = flatWorld(8, { regrow: 0 });
  setPlants(w, 0);
  const p = spawn(w, PERSON, 3, 3, 100);
  for (let rest = 0; rest < 8; rest++) {
    decide(w, p, { [O_PACE]: -1 });
    for (let t = 1; t < FIXED.restTicks; t++) busyTick(w, p);
  }
  expect(w.alive[p]).toBe(1);
  expect(8 * FIXED.restTicks).toBeGreaterThan(FIXED.settleTicks);      // it has not moved for longer than "settled" asks
  expect(w.still[p]).toBe(0);
  expect(measure(w).settledShare).toBe(0);
  // a farmer that has stayed for long keeps what it has while it sleeps
  w.still[p] = 30;
  decide(w, p, { [O_PACE]: -1 });
  busyTick(w, p);
  expect(w.still[p]).toBe(30);
  expect(measure(w).settledShare).toBe(1);
});
