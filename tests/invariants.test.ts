// Whole worlds, checked after every single tick. These tests do not look at one rule:
// they look for anything that must never happen, whatever the creatures do.
// (The idea and the list of checks come from the code review of 2026-12-24.)

import { expect, test } from 'vitest';
import { BLANK, BRIDGE, FIXED, LAND, RIVER, RULES, SPECIES, defaultSettings } from '../src/engine/config.ts';
import type { Settings } from '../src/engine/config.ts';
import { addEvent } from '../src/engine/events.ts';
import { MEASURE_KEYS } from '../src/engine/measure.ts';
import { stepWorld } from '../src/engine/step.ts';
import { createWorld } from '../src/engine/world.ts';
import type { World } from '../src/engine/world.ts';
import { booksEnergy } from './helpers.ts';

type Outcome = { broken: string[]; mostAlive: number; newcomers: number; slotsReusedAtOnce: number; ticksFull: number; mostSick: number; diedSick: number; bridges: number; onBridge: number };

// Runs a world and returns every kind of thing that went wrong, each named once.
function watch(seed: number, settings: Settings, ticks: number, cap?: number, steer?: (w: World) => void): Outcome {
  const w = createWorld(seed, settings, cap);
  const broken = new Set<string>();
  let mostAlive = 0, newcomers = 0, slotsReusedAtOnce = 0, ticksFull = 0, mostSick = 0, diedSick = 0, onBridge = 0;
  const firstTerrain = Uint8Array.from(w.terrain);
  let before = new Map<number, { age: number; x: number; y: number; sick: number }>();
  const remember = () => {
    before = new Map();
    for (let i = 0; i < w.cap; i++) if (w.alive[i]) before.set(w.id[i], { age: w.age[i], x: w.x[i], y: w.y[i], sick: w.sick[i] });
  };
  remember();

  for (let t = 0; t < ticks; t++) {
    if (steer) steer(w);
    const ran = w.tick;
    const idBefore = Int32Array.from(w.id), aliveBefore = Uint8Array.from(w.alive);
    stepWorld(w);

    let alive = 0, energy = 0, sick = 0;
    const each = [0, 0, 0];
    for (let i = 0; i < w.cap; i++) {
      if (!w.alive[i]) continue;
      alive++;
      each[w.species[i]]++;
      energy += w.energy[i] + w.store[i];
      const kind = SPECIES[w.species[i]];
      const was = before.get(w.id[i]);
      if (aliveBefore[i] && idBefore[i] !== w.id[i]) slotsReusedAtOnce++;
      if (was) {
        // it lived through the tick: it began a turn in it, or it was busy with one. A creature that was sick aged 5 ticks in it.
        if (w.age[i] !== was.age + (was.sick ? FIXED.sickAgeing : 1)) broken.add('a creature did not age by 1, or by 5 if it was sick');
        if (was.sick && !w.sick[i]) broken.add('a sick creature got well');
        const dx = w.x[i] - was.x, dy = w.y[i] - was.y;
        // (in a hurry a walk goes twice as far: clock.ts, the mark A_HURRY is 64)
        const reach = (w.act[i] & 64) !== 0 ? kind.steps * FIXED.hurrySteps : kind.steps;
        if (Math.max(Math.abs(dx), Math.abs(dy)) > reach) broken.add('a creature moved farther than its steps');
        if ((w.act[i] & 128) !== 0 && (w.act[i] !== 128 || dx !== 0 || dy !== 0)) broken.add('a resting creature did something');
        // (clock.ts) a turn that began in this tick has all of its ticks but this one still to go
        if (w.span[i] < 1 || w.busy[i] > w.span[i] - 1) broken.add('a turn has more ticks to go than it is long');
        if (w.busy[i] === w.span[i] - 1) {
          if (w.movedX[i] !== dx || w.movedY[i] !== dy) broken.add('movedX, movedY are not the real move of the turn');
        } else if (dx !== 0 || dy !== 0) {
          broken.add('a creature moved in the middle of its turn');
        }
        if ((dx !== 0 || dy !== 0) && w.still[i] !== 0) broken.add('a creature moved but counts as still');
        if (!(w.energy[i] > 0)) broken.add('a creature lives on without energy');
        if (kind.canWork && w.store[i] > w.settings.storeCap + 1e-9) broken.add('a store is above the storage size');
      } else {
        // born or walked in during this tick: it waits for the next tick
        newcomers++;
        if (w.age[i] !== 0) broken.add('a newcomer acted in the tick it arrived in');
        if (w.born[i] !== ran) broken.add('a newcomer has the wrong birth tick');
        if (w.sick[i]) broken.add('a newcomer is sick');
      }
      if (w.sick[i]) sick++;
      if (w.sick[i] !== 0 && w.sick[i] !== 1) broken.add('sick is not 0 or 1');
      if (!(w.energy[i] <= kind.maxEnergy)) broken.add('energy above the maximum');
      if (!(w.store[i] >= 0)) broken.add('a negative store');
      if (!kind.canWork && w.store[i] !== 0) broken.add('an animal with a store');
      const under = w.terrain[w.y[i] * w.size + w.x[i]];
      if (under !== LAND && under !== BRIDGE) broken.add('a creature stands on water or rock');
      if (under === BRIDGE) onBridge++;
      if (!Number.isFinite(w.energy[i] + w.store[i] + w.skill[i])) broken.add('a creature value is not a number');
    }
    if (alive !== w.count) broken.add('count is not the number of the living');
    for (let s = 0; s < 3; s++) if (each[s] !== w.speciesCount[s]) broken.add('speciesCount is wrong');
    if (w.freeCount !== w.cap - w.count) broken.add('the pile of free slots is wrong');
    if (w.full !== (w.freeCount === 0)) broken.add('full is not "no free slot"');
    if (w.full) ticksFull++;
    if (alive > mostAlive) mostAlive = alive;
    if (sick > mostSick) mostSick = sick;

    // the chains of the cells and the cells themselves, every 7th tick (it is the slow part)
    if (t % 7 === 0) {
      let chained = 0, bridges = 0;
      for (let c = 0; c < w.size * w.size; c++) {
        // the map never changes, but for one thing: a cell of a river can get a bridge
        if (w.terrain[c] === BRIDGE) { bridges++; if (firstTerrain[c] !== RIVER) broken.add('a bridge where no river was'); }
        else if (w.terrain[c] !== firstTerrain[c]) broken.add('the map changed');
      }
      if (bridges !== w.bridges) broken.add('the count of the bridges is wrong');
      for (let c = 0; c < w.size * w.size; c++) {
        let previous = -1;
        for (let i = w.cellHead[c]; i >= 0 && chained <= w.cap; i = w.nextInCell[i]) {
          chained++;
          if (!w.alive[i]) broken.add('a dead creature in a cell chain');
          if (w.y[i] * w.size + w.x[i] !== c) broken.add('a creature in the chain of another cell');
          if (w.prevInCell[i] !== previous) broken.add('a chain is linked wrongly');
          previous = i;
        }
        if (!(w.plants[c] >= 0 && w.plants[c] <= FIXED.plantCap)) broken.add('plants out of range');
        if (!(w.soil[c] >= FIXED.minSoil && w.soil[c] <= 1)) broken.add('soil out of range');
        if (!(w.tilled[c] >= 0 && w.tilled[c] <= 1)) broken.add('tilled out of range');
        if (w.terrain[c] !== LAND && w.plants[c] !== 0) broken.add('plants on water or rock');
      }
      if (chained !== alive) broken.add('the chains do not hold exactly the living');
    }

    const moved = w.ledger.start + w.ledger.arrived + w.ledger.plantsEaten + w.ledger.preyEaten;
    if (Math.abs(energy - booksEnergy(w)) > 1e-9 * Math.max(1, moved)) broken.add('the energy books do not balance');
    remember();
  }
  for (const m of w.history) for (const key of MEASURE_KEYS) if (!Number.isFinite(m[key])) broken.add('a measurement is not a number: ' + key);
  for (const m of w.history) diedSick += m.sick;
  return { broken: [...broken], mostAlive, newcomers, slotsReusedAtOnce, ticksFull, mostSick, diedSick, bridges: w.bridges, onBridge };
}

const small = { ...defaultSettings(), size: 64 };

test('a default world keeps every promise, tick by tick', () => {
  const seen = watch(3, small, 1200);
  expect(seen.broken).toEqual([]);
  expect(seen.newcomers).toBeGreaterThan(100);        // or the test saw no births
});

test('a full world keeps every promise', () => {
  const rich = { ...small, rain: 2, regrow: 0.2, startPeople: 150, startGrazers: 100, startPredators: 10 };
  const seen = watch(5, rich, 800, 300);
  expect(seen.broken).toEqual([]);
  expect(seen.mostAlive).toBe(300);
  expect(seen.ticksFull).toBeGreaterThan(50);         // the limit was really reached
  expect(seen.slotsReusedAtOnce).toBeGreaterThan(0);  // a newborn took the slot of one that died in the same tick
});

test('the fixed rules and the blank brains keep every promise', () => {
  expect(watch(4, { ...small, brainMode: RULES }, 700).broken).toEqual([]);
  expect(watch(6, { ...small, brainMode: BLANK }, 700).broken).toEqual([]);
});

test('a world with many rivers keeps every promise, and its people build bridges and walk over them', () => {
  const seen = watch(2, { ...small, rivers: 8 }, 900);
  expect(seen.broken).toEqual([]);
  expect(seen.bridges).toBeGreaterThan(0);
  expect(seen.onBridge).toBeGreaterThan(0);
});

test('a steered world keeps every promise', () => {
  const seen = watch(9, { ...small, disease: 0.0002 }, 1100, undefined, w => {
    if (w.tick === 300) addEvent(w, { kind: 'set', name: 'storeCap', value: 40 });
    if (w.tick === 500) addEvent(w, { kind: 'plague' });
    if (w.tick === 700) addEvent(w, { kind: 'drought' });
    if (w.tick === 900) addEvent(w, { kind: 'set', name: 'storeCap', value: 0 });
  });
  expect(seen.broken).toEqual([]);
  expect(seen.mostSick).toBeGreaterThan(0);           // or the test saw no sickness
});

// Since the clock and the pace of 2026-12-25 the people of the steered world above are few when its plague comes,
// and its drought starves the sick before they die of the disease. So the deaths by the disease are watched here,
// in a world with three plagues and no drought.
test('a world with plagues keeps every promise, and some die early of the disease', () => {
  const seen = watch(12, { ...small, disease: 0.0002 }, 1100, undefined, w => {
    if (w.tick === 100 || w.tick === 400 || w.tick === 700) addEvent(w, { kind: 'plague' });
  });
  expect(seen.broken).toEqual([]);
  expect(seen.mostSick).toBeGreaterThan(0);
  expect(seen.diedSick).toBeGreaterThan(0);           // or the test saw nobody who died early of it
});
