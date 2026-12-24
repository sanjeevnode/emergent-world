import { expect, test } from 'vitest';
import { FIXED, GRAZER, KILLED, PERSON, PREDATOR, SPECIES, defaultSettings } from '../src/engine/config.ts';
import { spawn } from '../src/engine/creatures.ts';
import { runWorld } from '../src/engine/run.ts';
import { hitChance, hunt } from '../src/engine/turn.ts';
import { booksEnergy, flatWorld, livingEnergy } from './helpers.ts';

test('the chance of a kill', () => {
  expect(hitChance(3, 0, 0, 1, 0.3, 0)).toBeCloseTo(0.75, 12);        // a predator on a lone grazer
  expect(hitChance(2, 1, 2, 1, 0.3, 0)).toBeCloseTo(6 / 7, 12);       // a person with 2 friends on a lone grazer
  expect(hitChance(3, 0, 5, 3, 1, 3)).toBeCloseTo(0.2, 12);           // a predator on a person with 3 friends
  expect(hitChance(0, 0.3, 4, 1, 0, 0)).toBe(0);                      // no attack, no chance
});

test('a kill feeds the hunter, a miss still costs', () => {
  let kills = 0;
  for (let n = 0; n < 400; n++) {
    const w = flatWorld(9);
    w.rng[0] += n;                                    // another roll of the dice each time
    const hunter = spawn(w, PREDATOR, 4, 4, 50), prey = spawn(w, GRAZER, 5, 4, 40);
    const cost = hunt(w, hunter);
    expect(cost).toBe(FIXED.attackCost);
    if (w.alive[prey]) {
      expect(w.energy[hunter]).toBe(50);              // the cost itself is paid later, with the other costs of the tick
      expect(w.ledger.preyEaten).toBe(0);
    } else {
      kills++;
      expect(w.energy[hunter]).toBe(50 + 40 * FIXED.meatShare);
      expect(w.ledger.preyEaten).toBe(40 * FIXED.meatShare);
      expect(w.tally.deaths[GRAZER * 4 + KILLED]).toBe(1);
      expect(w.speciesCount[GRAZER]).toBe(0);
    }
  }
  // a lone predator against a lone grazer
  const expected = hitChance(SPECIES[PREDATOR].attack, 0, 0, SPECIES[GRAZER].defence, 0, 0);
  expect(kills).toBeGreaterThan(400 * (expected - 0.08));
  expect(kills).toBeLessThan(400 * (expected + 0.08));
});

test('a kill cannot overfill the hunter', () => {
  for (let n = 0; n < 200; n++) {
    const w = flatWorld(9);
    w.rng[0] += n;
    const hunter = spawn(w, PREDATOR, 4, 4, 170), prey = spawn(w, GRAZER, 4, 4, 60);
    hunt(w, hunter);
    if (!w.alive[prey]) {
      expect(w.energy[hunter]).toBe(200);             // 36 were won, 30 fitted
      expect(w.ledger.preyEaten).toBe(30);
      return;
    }
  }
  throw new Error('no kill in 200 tries');
});

test('a fed hunter does not hunt', () => {
  const w = flatWorld(9);
  const hunter = spawn(w, PREDATOR, 4, 4, 185), prey = spawn(w, GRAZER, 5, 4, 40);   // 185 is above 90% of 200
  for (let n = 0; n < 50; n++) expect(hunt(w, hunter)).toBe(0);
  expect(w.alive[prey]).toBe(1);

  // a person hunts as long as its store has room
  const person = spawn(w, PERSON, 4, 6, 100), deer = spawn(w, GRAZER, 5, 6, 40);
  w.store[person] = w.settings.storeCap;
  for (let n = 0; n < 50; n++) expect(hunt(w, person)).toBe(0);
  expect(w.alive[deer]).toBe(1);
  w.store[person] = 0;
  expect(hunt(w, person)).toBe(FIXED.attackCost);
});

test('it must be next to its prey', () => {
  const w = flatWorld(9);
  const hunter = spawn(w, PREDATOR, 4, 4, 50), prey = spawn(w, GRAZER, 6, 4, 40);
  for (let n = 0; n < 50; n++) expect(hunt(w, hunter)).toBe(0);
  expect(w.alive[prey]).toBe(1);
});

test('grazers never attack', () => {
  const w = flatWorld(9);
  const g = spawn(w, GRAZER, 4, 4, 20), p = spawn(w, PERSON, 5, 4, 50);
  for (let n = 0; n < 50; n++) expect(hunt(w, g)).toBe(0);
  expect(w.alive[p]).toBe(1);
});

test('the switch protects people', () => {
  const safe = flatWorld(9, { huntPeople: 0 });
  const hunter = spawn(safe, PREDATOR, 4, 4, 50), person = spawn(safe, PERSON, 5, 4, 50);
  for (let n = 0; n < 200; n++) expect(hunt(safe, hunter)).toBe(0);
  expect(safe.alive[person]).toBe(1);

  const open = flatWorld(9, { huntPeople: 1 });
  const hunter2 = spawn(open, PREDATOR, 4, 4, 50), person2 = spawn(open, PERSON, 5, 4, 50);
  for (let n = 0; n < 2000 && open.alive[person2]; n++) hunt(open, hunter2);
  expect(open.alive[person2]).toBe(0);
  expect(open.tally.deaths[PERSON * 4 + KILLED]).toBe(1);
});

test('the books still balance with all three species', () => {
  const w = runWorld(7, { ...defaultSettings(), startPeople: 200, startGrazers: 300, startPredators: 20, strays: 0.05 }, [], 2000);
  expect(w.ledger.preyEaten).toBeGreaterThan(100);
  const turnover = w.ledger.start + w.ledger.plantsEaten + w.ledger.preyEaten;
  expect(Math.abs(livingEnergy(w) - booksEnergy(w))).toBeLessThan(turnover * 1e-9);
}, 60_000);

test('a hunter goes for the prey that is easiest to kill', () => {
  // A predator between a lone person and a lone grazer. The grazer has the weaker defence.
  for (let n = 0; n < 200; n++) {
    const w = flatWorld(9);
    w.rng[0] += n;
    const hunter = spawn(w, PREDATOR, 4, 4, 50);
    const person = spawn(w, PERSON, 3, 3, 50), grazer = spawn(w, GRAZER, 5, 5, 40);
    for (let k = 0; k < 40 && w.alive[grazer]; k++) hunt(w, hunter);
    expect(w.alive[person]).toBe(1);
  }
});

test('a hunter leaves prey alone when its chance of a kill is too small', () => {
  const w = flatWorld(9);
  const hunter = spawn(w, PREDATOR, 4, 4, 50);
  // a person with three friends next to it: together they are far too strong
  const person = spawn(w, PERSON, 5, 4, 50);
  spawn(w, PERSON, 6, 3, 50); spawn(w, PERSON, 6, 4, 50); spawn(w, PERSON, 6, 5, 50);
  const lone = hitChance(SPECIES[PREDATOR].attack, 0, 0, SPECIES[PERSON].defence, SPECIES[PERSON].teamwork, 0);
  const guarded = hitChance(SPECIES[PREDATOR].attack, 0, 0, SPECIES[PERSON].defence, SPECIES[PERSON].teamwork, 3);
  expect(lone).toBeGreaterThanOrEqual(FIXED.attackAbove);     // a person alone is still in danger
  expect(guarded).toBeLessThan(FIXED.attackAbove);
  for (let n = 0; n < 200; n++) expect(hunt(w, hunter)).toBe(0);      // no attack, so it costs nothing
  expect(w.alive[person]).toBe(1);
});
