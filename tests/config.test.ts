import { expect, test } from 'vitest';
import { GRAZER, LEVERS, LEVER_GROUPS, PERSON, PREDATOR, SPECIES, defaultSettings } from '../src/engine/config.ts';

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

// The numbers of the design, with the five that were tuned in step 7 (see config.ts).
test('the species table', () => {
  const row = (s: number) => {
    const k = SPECIES[s];
    return [k.vision, k.steps, k.costTick, k.costStep, k.bite, k.maxEnergy, k.birthAt, k.maxAge, k.attack, k.defence, k.teamwork];
  };
  expect(row(PERSON)).toEqual([4, 1, 1.0, 0.3, 4, 100, 160, 900, 2, 40, 1.0]);
  expect(row(GRAZER)).toEqual([3, 1, 0.4, 0.1, 2, 60, 50, 500, 0, 20, 0.3]);
  expect(row(PREDATOR)).toEqual([6, 2, 0.5, 0.15, 0, 120, 115, 700, 2, 4, 0]);
  expect(SPECIES[PERSON].eats).toEqual([GRAZER]);
  expect(SPECIES[GRAZER].eats).toEqual([]);
  expect(SPECIES[PREDATOR].eats).toEqual([GRAZER, PERSON]);
  expect(SPECIES.map(k => k.canWork)).toEqual([true, false, false]);
  expect(SPECIES.map(k => k.eatsPlants)).toEqual([true, true, false]);
});
