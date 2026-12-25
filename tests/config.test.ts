import { expect, test } from 'vitest';
import { FIXED, GRAZER, LEVERS, LEVER_GROUPS, PERSON, PREDATOR, SPECIES, defaultSettings } from '../src/engine/config.ts';

test('each lever has a sound row', () => {
  const names = new Set(LEVERS.map(l => l.name));
  expect(names.size).toBe(LEVERS.length);
  const settings = defaultSettings();
  for (const lever of LEVERS) {
    expect(lever.min, lever.name).toBeLessThanOrEqual(lever.def);
    expect(lever.def, lever.name).toBeLessThanOrEqual(lever.max);
    expect(lever.step, lever.name).toBeGreaterThan(0);
    expect(lever.hint.length, lever.name).toBeGreaterThan(5);
    expect(settings[lever.name]).toBe(lever.def);
    if (lever.choices) expect(lever.choices.length).toBe(lever.max - lever.min + 1);
  }
  for (const group of ['Map', 'Climate', 'Land', 'People', 'Life', 'Start']) {
    expect(LEVERS.some(l => l.group === group), group).toBe(true);
    expect(LEVER_GROUPS).toContain(group);
  }
});

// The numbers of the design, with the ones that were tuned in step 7 and after the build (see config.ts).
// Since 2026-12-25 each kind has its lengths in ticks: for a walk, for a meal and for work (tests/clock.test.ts).
// With them the bite of a person became 8 (it was 4) and the attack of both hunters 4 (it was 2): see config.ts for why.
test('the species table', () => {
  const row = (s: number) => {
    const k = SPECIES[s];
    return [k.vision, k.steps, k.costTick, k.costStep, k.bite, k.maxEnergy, k.birthAt, k.maxAge, k.attack, k.defence, k.teamwork];
  };
  expect(row(PERSON)).toEqual([4, 1, 1.0, 0.3, 8, 100, 160, 900, 4, 40, 1.0]);
  expect(row(GRAZER)).toEqual([3, 1, 0.4, 0.1, 2, 60, 50, 500, 0, 20, 0.3]);
  expect(row(PREDATOR)).toEqual([6, 2, 0.3, 0.1, 0, 200, 180, 700, 4, 4, 0]);
  const ticks = (s: number) => [SPECIES[s].walkTicks, SPECIES[s].eatTicks, SPECIES[s].workTicks];
  expect(ticks(PERSON)).toEqual([2, 2, 3]);
  expect(ticks(GRAZER)).toEqual([1, 3, 0]);
  expect(ticks(PREDATOR)).toEqual([1, 4, 0]);
  expect([FIXED.attackTicks, FIXED.bridgeTicks]).toEqual([1, 10]);
  expect(SPECIES[PERSON].eats).toEqual([GRAZER]);
  expect(SPECIES[GRAZER].eats).toEqual([]);
  expect(SPECIES[PREDATOR].eats).toEqual([GRAZER, PERSON]);
  expect(SPECIES.map(k => k.canWork)).toEqual([true, false, false]);
  expect(SPECIES.map(k => k.eatsPlants)).toEqual([true, true, false]);
});

// The top of the lever was 0.3 at first. Between 0 and 0.3 no measurement of the world was clearly apart on all three sets of five seeds that were tried.
// With 1, a child's network is almost a new one, and that shows early: more fields and more people (results/notes.md, note F).
// The default stays where it was, so the default world is the same as before.
test('the mutation lever goes up to 1', () => {
  const lever = LEVERS.find(l => l.name === 'mutation')!;
  expect(lever.min).toBe(0);
  expect(lever.max).toBe(1);
  expect(lever.def).toBe(0.05);
});

// The tick is the unit of the page, since the owner asked for a time system in ticks (2026-12-25).
// Before that the page called a tick a day. A hint that still says "day" would name a unit the page no longer has.
test('the hints of the levers say "tick", the word of the page', () => {
  for (const lever of LEVERS) expect(lever.hint, lever.name).not.toMatch(/\bdays?\b/i);
  expect(LEVERS.filter(l => /\btick/.test(l.hint)).length).toBeGreaterThanOrEqual(4);
});
