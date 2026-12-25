// A clock for each creature. The owner asked for it on 2026-12-25: every action takes a number of ticks,
// the number differs between the species, and a creature that is busy does not look around and does not decide.
// It decides again when its turn is over.
//
// One turn is up to three things in a row: a walk (or work, or a bridge), then a meal, then an attack.
// The turn takes as many ticks as its parts together. Everything happens in the first tick of the turn;
// for the other ticks the creature is busy, and only lives: it pays for living and gets older.

import { expect, test } from 'vitest';
import { OUTPUTS, think } from '../src/engine/brain.ts';
import { A_ATTACK, A_EAT, A_KILL, A_WALK, A_WORK, doingNow, walkDone } from '../src/engine/clock.ts';
import { FIXED, GRAZER, PERSON, PREDATOR, SPECIES, defaultSettings } from '../src/engine/config.ts';
import { spawn } from '../src/engine/creatures.ts';
import { makeSenses, sense } from '../src/engine/senses.ts';
import { stepWorld } from '../src/engine/step.ts';
import { takeTurn } from '../src/engine/turn.ts';
import { createWorld } from '../src/engine/world.ts';
import type { World } from '../src/engine/world.ts';
import { cellAt, flatWorld, setPlants } from './helpers.ts';

const person = SPECIES[PERSON], grazer = SPECIES[GRAZER], predator = SPECIES[PREDATOR];
const senses = makeSenses();
const drives = new Float64Array(OUTPUTS);

// One decision of one creature, the way the world does it for a creature that is free.
function decide(w: World, i: number): void {
  sense(w, i, senses);
  think(w, i, senses.inputs, drives);
  takeTurn(w, i, senses, drives);
}

// Puts a creature into the world as one of its first: it acts from the first tick. (A newborn waits one tick.)
function place(w: World, species: number, x: number, y: number, energy: number): number {
  const i = spawn(w, species, x, y, energy);
  w.born[i] = -1;
  return i;
}

// A world with no food and nothing that grows, and one creature that is on its way east.
// The soil is poor, so that a person does not stop to work it.
function walker(species: number, energy: number): { w: World; i: number } {
  const w = flatWorld(24, { regrow: 0 });
  setPlants(w, 0);
  w.soil.fill(0.1);
  const i = place(w, species, 4, 4, energy);
  w.headX[i] = 1; w.headY[i] = 0;
  return { w, i };
}

// ---------------------------------------------------------------------------------------------- the table

test('every length is a whole number of ticks, and the species differ', () => {
  for (const kind of SPECIES) {
    for (const ticks of [kind.walkTicks, kind.eatTicks]) {
      expect(Number.isInteger(ticks), kind.name).toBe(true);
      expect(ticks, kind.name).toBeGreaterThanOrEqual(1);
    }
    expect(Number.isInteger(kind.workTicks), kind.name).toBe(true);
    expect(kind.workTicks >= 1, kind.name).toBe(kind.canWork);       // only somebody who can work has a length for it
  }
  for (const ticks of [FIXED.attackTicks, FIXED.bridgeTicks]) {
    expect(Number.isInteger(ticks)).toBe(true);
    expect(ticks).toBeGreaterThanOrEqual(1);
  }
  // the point of the change: not everybody lives at the same pace
  const pace = (k: typeof person) => `${k.steps / k.walkTicks} cells a tick, meals of ${k.eatTicks}`;
  expect(new Set(SPECIES.map(pace)).size).toBe(3);
});

// ---------------------------------------------------------------------------------------------- walking

test('a creature needs its walkTicks for one walk, and stands still for the rest of them', () => {
  for (const species of [PERSON, GRAZER, PREDATOR]) {
    const kind = SPECIES[species];
    const { w, i } = walker(species, kind.startEnergy);       // not so much energy that it has a child, which it would then follow
    for (let t = 0; t < 3 * kind.walkTicks; t++) {
      stepWorld(w);
      const walks = Math.floor(t / kind.walkTicks) + 1;      // how many walks it has begun by now
      expect(w.x[i], `${kind.name}, tick ${t}`).toBe(4 + walks * kind.steps);
      expect(w.y[i]).toBe(4);
      expect(w.span[i], `${kind.name}, tick ${t}`).toBe(kind.walkTicks);
      expect(w.busy[i], `${kind.name}, tick ${t}`).toBe(kind.walkTicks - 1 - t % kind.walkTicks);
      expect(w.act[i]).toBe(A_WALK);
    }
  }
});

test('a walk is paid once, and living is paid in every tick of it', () => {
  const { w, i } = walker(PERSON, 80);
  for (let t = 0; t < person.walkTicks; t++) stepWorld(w);
  expect(w.energy[i]).toBeCloseTo(80 - person.costStep - person.walkTicks * person.costTick, 10);
  expect(w.ledger.moving).toBeCloseTo(person.costStep, 10);
  expect(w.ledger.living).toBeCloseTo(person.walkTicks * person.costTick, 10);
});

// ---------------------------------------------------------------------------------------------- eating

// A grazer on one cell with food, in a world where nothing else is.
function eater(plants: number, energy: number): { w: World; g: number; cell: number } {
  const w = flatWorld(8, { regrow: 0 });
  setPlants(w, 0);
  const cell = cellAt(w, 3, 3);
  w.plants[cell] = plants;
  const g = place(w, GRAZER, 3, 3, energy);
  return { w, g, cell };
}

test('a meal is one bite for each tick, and at most eatTicks bites long', () => {
  const { w, g, cell } = eater(20, 10);
  const meal = grazer.bite * grazer.eatTicks;
  stepWorld(w);
  expect(w.plants[cell]).toBe(20 - meal);                  // the whole meal is taken when it begins
  expect(w.energy[g]).toBeCloseTo(10 + meal - grazer.costTick, 10);
  expect(w.span[g]).toBe(grazer.eatTicks);
  expect(w.busy[g]).toBe(grazer.eatTicks - 1);
  expect(w.act[g]).toBe(A_EAT);
  // for the rest of the meal it eats nothing more and stays where it is
  for (let t = 1; t < grazer.eatTicks; t++) {
    stepWorld(w);
    expect(w.plants[cell]).toBe(20 - meal);
    expect(w.x[g]).toBe(3);
    expect(w.busy[g]).toBe(grazer.eatTicks - 1 - t);
  }
  // then it is free, and the next meal begins
  stepWorld(w);
  expect(w.plants[cell]).toBe(20 - 2 * meal);
});

test('a small meal is a short meal', () => {
  // (by the fixed rules a grazer walks on from a cell that is almost bare, so the smallest meal here is not tiny)
  for (const [plants, ticks] of [[grazer.bite * 0.75, 1], [grazer.bite, 1], [grazer.bite * 1.5, 2], [grazer.bite * 2, 2], [grazer.bite * 2.5, 3]]) {
    const { w, g, cell } = eater(plants, 10);
    stepWorld(w);
    expect(w.plants[cell], `${plants} plants`).toBe(0);
    expect(w.span[g], `${plants} plants`).toBe(Math.min(ticks, grazer.eatTicks));
  }
});

test('a creature that is busy still pays for living and gets older, tick by tick', () => {
  const { w, g } = eater(20, 10);
  const meal = grazer.bite * grazer.eatTicks;
  for (let t = 1; t <= grazer.eatTicks; t++) {
    stepWorld(w);
    expect(w.energy[g]).toBeCloseTo(10 + meal - t * grazer.costTick, 10);
    expect(w.age[g]).toBe(t);
  }
  expect(w.ledger.living).toBeCloseTo(grazer.eatTicks * grazer.costTick, 10);
});

test('a creature that starves while it is busy dies in that tick', () => {
  // a person with almost no energy begins a walk: the walk is paid, the second tick of living cannot be
  const { w, i } = walker(PERSON, person.costStep + person.costTick + 0.5);
  stepWorld(w);
  expect(w.alive[i]).toBe(1);
  stepWorld(w);
  expect(w.alive[i]).toBe(0);
});

test('a walk and a meal in one turn take the ticks of both', () => {
  const w = flatWorld(16, { regrow: 0 });
  setPlants(w, 0);
  w.plants[cellAt(w, 5, 4)] = 20;                           // the only food lies one cell to the east
  const g = place(w, GRAZER, 4, 4, 10);
  w.headX[g] = 1; w.headY[g] = 0;
  stepWorld(w);
  expect(w.x[g]).toBe(5);
  expect(w.plants[cellAt(w, 5, 4)]).toBe(20 - grazer.bite * grazer.eatTicks);
  expect(w.act[g]).toBe(A_WALK | A_EAT);
  expect(w.span[g]).toBe(grazer.walkTicks + grazer.eatTicks);
});

test('a creature with nothing to do is free again in the next tick', () => {
  // a grazer on a cell with a little food that it cannot eat, because it is full: nothing pulls it away, and it does not eat
  const { w, g } = eater(2, grazer.maxEnergy);
  stepWorld(w);
  expect(w.act[g]).toBe(0);
  expect(w.span[g]).toBe(1);
  expect(w.busy[g]).toBe(0);
});

// ---------------------------------------------------------------------------------------------- work

test('work takes workTicks ticks, and does the work of that many ticks', () => {
  const w = flatWorld(8, { regrow: 0, ideaChance: 0 });
  setPlants(w, 0);
  const p = place(w, PERSON, 3, 3, 80);                     // fed, on good soil, on land that is not tilled: by the fixed rules it works
  stepWorld(w);
  expect(w.x[p]).toBe(3);
  expect(w.tilled[cellAt(w, 3, 3)]).toBeCloseTo(Math.min(1, FIXED.workGain * person.workTicks), 10);
  expect(w.act[p]).toBe(A_WORK);
  expect(w.span[p]).toBe(person.workTicks);
  expect(w.busy[p]).toBe(person.workTicks - 1);
  expect(w.tally.workTicks).toBe(person.workTicks);
  expect(w.ledger.working).toBeCloseTo(FIXED.workCost * person.workTicks, 10);
  expect(w.energy[p]).toBeCloseTo(80 - person.costTick - FIXED.workCost * person.workTicks, 10);
  // while it is busy the field only fades
  const after = w.tilled[cellAt(w, 3, 3)];
  stepWorld(w);
  expect(w.tilled[cellAt(w, 3, 3)]).toBeCloseTo(after * (1 - FIXED.tilledFade), 10);
});

test('the share of time that people work counts the ticks of work, not the turns', () => {
  const w = flatWorld(8, { regrow: 0, ideaChance: 0 });
  setPlants(w, 0);
  place(w, PERSON, 3, 3, 80);
  for (let t = 0; t < person.workTicks; t++) stepWorld(w);
  expect(w.tally.personTicks).toBe(person.workTicks);
  expect(w.tally.workTicks).toBe(person.workTicks);
});

// ---------------------------------------------------------------------------------------------- hunting

test('an attack takes attackTicks, and eating the kill takes eatTicks more', () => {
  let kills = 0, misses = 0;
  for (let n = 0; n < 300; n++) {
    const w = flatWorld(9, { regrow: 0 });
    setPlants(w, 0);
    w.rng[0] += n;                                          // another roll of the dice each time
    const hunter = place(w, PREDATOR, 4, 4, 50), prey = place(w, GRAZER, 5, 4, 40);
    decide(w, hunter);
    expect(w.act[hunter] & A_ATTACK).toBe(A_ATTACK);
    const walked = (w.act[hunter] & A_WALK) !== 0 ? predator.walkTicks : 0;
    if (w.alive[prey]) {
      misses++;
      expect(w.act[hunter] & A_KILL).toBe(0);
      expect(w.span[hunter]).toBe(walked + FIXED.attackTicks);
    } else {
      kills++;
      expect(w.act[hunter] & A_KILL).toBe(A_KILL);
      expect(w.span[hunter]).toBe(walked + FIXED.attackTicks + predator.eatTicks);
    }
    expect(w.busy[hunter]).toBe(w.span[hunter] - 1);
  }
  expect(kills).toBeGreaterThan(5);
  expect(misses).toBeGreaterThan(100);
});

// ---------------------------------------------------------------------------------------------- what the page asks

test('doingNow says which part of its turn a creature is in, and for how long it is still busy', () => {
  // a grazer walks one cell and then eats a full meal
  const w = flatWorld(16, { regrow: 0 });
  setPlants(w, 0);
  w.plants[cellAt(w, 5, 4)] = 20;
  const g = place(w, GRAZER, 4, 4, 10);
  w.headX[g] = 1; w.headY[g] = 0;
  const seen: string[] = [];
  for (let t = 0; t < grazer.walkTicks + grazer.eatTicks; t++) {
    stepWorld(w);
    const now = doingNow(w, g);
    seen.push(now.what);
    expect(now.left).toBe(grazer.walkTicks + grazer.eatTicks - 1 - t);
  }
  const expected = [...Array(grazer.walkTicks).fill('walking'), ...Array(grazer.eatTicks).fill('eating')];
  expect(seen).toEqual(expected);

  // somebody who works, and somebody who only stands
  const farm = flatWorld(8, { regrow: 0, ideaChance: 0 });
  setPlants(farm, 0);
  const p = place(farm, PERSON, 3, 3, 80);
  stepWorld(farm);
  expect(doingNow(farm, p)).toEqual({ what: 'working', left: person.workTicks - 1 });
  const { w: idle, g: full } = eater(0, grazer.maxEnergy);
  idle.headX[full] = 0; idle.headY[full] = 0;
  expect(doingNow(idle, full)).toEqual({ what: 'waiting', left: 0 });       // a newcomer, before its first turn
});

test('walkDone says how far the picture has to slide a walker', () => {
  const { w, i } = walker(PERSON, 80);
  stepWorld(w);                                              // the walk begins: it takes walkTicks ticks
  for (let t = 0; t < person.walkTicks; t++) {
    expect(walkDone(w, i, 0)).toBeCloseTo(t / person.walkTicks, 10);
    expect(walkDone(w, i, 0.5)).toBeCloseTo((t + 0.5) / person.walkTicks, 10);
    if (t < person.walkTicks - 1) stepWorld(w);
  }
  // a creature that did not walk in this turn has arrived long ago
  const { w: still, g } = eater(20, 10);
  stepWorld(still);
  expect(walkDone(still, g, 0.3)).toBe(1);
});

// ---------------------------------------------------------------------------------------------- the whole world

test('in a running world the creatures do not all decide in the same tick', () => {
  const w = createWorld(3, { ...defaultSettings(), size: 64 }, 4000);
  for (let t = 0; t < 200; t++) stepWorld(w);
  let leastBusy = 1, mostBusy = 0;
  for (let t = 0; t < 30; t++) {
    stepWorld(w);
    let busy = 0;
    for (let i = 0; i < w.cap; i++) if (w.alive[i] && w.busy[i] > 0) busy++;
    const share = busy / w.count;
    if (share < leastBusy) leastBusy = share;
    if (share > mostBusy) mostBusy = share;
  }
  expect(w.count).toBeGreaterThan(50);
  // in every tick some are in the middle of something, and some are free
  expect(leastBusy).toBeGreaterThan(0.1);
  expect(mostBusy).toBeLessThan(0.9);
});

test('a busy creature never moves, and a turn is never longer than its parts allow', () => {
  const w = createWorld(5, { ...defaultSettings(), size: 64 }, 4000);
  const longest = Math.max(...SPECIES.map(k => Math.max(k.walkTicks, k.workTicks, FIXED.bridgeTicks) + k.eatTicks + FIXED.attackTicks + k.eatTicks));
  let turnsSeen = 0;
  for (let t = 0; t < 400; t++) {
    const was = new Map<number, { x: number; y: number; busy: number }>();
    for (let i = 0; i < w.cap; i++) if (w.alive[i]) was.set(w.id[i], { x: w.x[i], y: w.y[i], busy: w.busy[i] });
    stepWorld(w);
    for (let i = 0; i < w.cap; i++) {
      if (!w.alive[i]) continue;
      const before = was.get(w.id[i]);
      if (!before) { expect(w.busy[i]).toBe(0); continue; }          // a newcomer: it decides in its first tick
      expect(w.span[i]).toBeGreaterThanOrEqual(1);
      expect(w.span[i]).toBeLessThanOrEqual(longest);
      if (before.busy > 0) {
        // it was in the middle of a turn: one tick less to go, and it stands where it stood
        expect(w.busy[i]).toBe(before.busy - 1);
        expect(w.x[i] === before.x && w.y[i] === before.y).toBe(true);
      } else {
        // it was free: it decided in this tick, and its turn has just begun
        expect(w.busy[i]).toBe(w.span[i] - 1);
        turnsSeen++;
      }
    }
  }
  expect(turnsSeen).toBeGreaterThan(1000);
});
