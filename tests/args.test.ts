import { expect, test } from 'vitest';
import { RULES, defaultSettings } from '../src/engine/config.ts';
import { buildArm, parseArgs } from '../src/cli/args.ts';

test('reads a plain comparison', () => {
  const a = parseArgs(['rain=0.5', '--seeds', '8', '--ticks', '10000']);
  expect(a.changes).toEqual([{ tick: 0, kind: 'set', name: 'rain', value: 0.5 }]);
  expect(a.base).toEqual([]);
  expect(a.seeds).toBe(8);
  expect(a.ticks).toBe(10000);
  expect(a.last).toBe(1000);
});

test('has defaults', () => {
  const a = parseArgs(['rain=0.5']);
  expect([a.seeds, a.ticks, a.last]).toEqual([5, 10000, 1000]);
  expect(a.name).toBe('rain-0.5');
});

test('reads a later change and buttons', () => {
  const a = parseArgs(['rain=0.5@2000', 'drought@5000', 'plague@6000', '--name', 'hard times']);
  expect(a.changes).toEqual([
    { tick: 2000, kind: 'set', name: 'rain', value: 0.5 },
    { tick: 5000, kind: 'drought' },
    { tick: 6000, kind: 'plague' },
  ]);
  expect(a.name).toBe('hard-times');
});

test('reads --base, with words for choices', () => {
  const a = parseArgs(['rain=0.5', '--base', 'brainMode=rules,startGrazers=0,huntPeople=no']);
  expect(a.base).toEqual([
    { tick: 0, kind: 'set', name: 'brainMode', value: RULES },
    { tick: 0, kind: 'set', name: 'startGrazers', value: 0 },
    { tick: 0, kind: 'set', name: 'huntPeople', value: 0 },
  ]);
});

test('names the wrong argument', () => {
  expect(() => parseArgs(['rian=0.5'])).toThrow(/rian/);
  expect(() => parseArgs(['rain=9'])).toThrow(/rain.*0.*2/);
  expect(() => parseArgs(['rain=wet'])).toThrow(/wet/);
  expect(() => parseArgs(['size=64@100'])).toThrow(/size/);
  expect(() => parseArgs(['rain=0.5', '--seeds', 'many'])).toThrow(/seeds/);
  expect(() => parseArgs(['rain=0.5', '--speed', '3'])).toThrow(/--speed/);
  expect(() => parseArgs(['rain=0.5@soon'])).toThrow(/soon/);
  expect(() => parseArgs(['rain=0.5', '--ticks', '500', '--last', '1000'])).toThrow(/last/);
  expect(() => parseArgs([])).toThrow(/change/);
});

test('builds the two arms', () => {
  const a = parseArgs(['rain=0.5', 'farmGain=0@2000', 'drought@5000', '--base', 'brainMode=rules,startGrazers=0']);
  const baseline = buildArm(a.base, []);
  const changed = buildArm(a.base, a.changes);

  expect(baseline.settings).toEqual({ ...defaultSettings(), brainMode: RULES, startGrazers: 0 });
  expect(baseline.events).toEqual([]);
  // a change at tick 0 is part of the settings the world starts with. A later one is an event.
  expect(changed.settings).toEqual({ ...defaultSettings(), brainMode: RULES, startGrazers: 0, rain: 0.5 });
  expect(changed.events).toEqual([
    { tick: 2000, kind: 'set', name: 'farmGain', value: 0 },
    { tick: 5000, kind: 'drought' },
  ]);
});

// PowerShell takes "--seeds" for an option of npm itself. So every option can also be written without dashes.
test('reads options without dashes', () => {
  const a = parseArgs(['rain=0.5', 'seeds=8', 'ticks=4000', 'last=500', 'name=dry spell', 'base=brainMode=rules,startGrazers=0']);
  expect(a.changes).toEqual([{ tick: 0, kind: 'set', name: 'rain', value: 0.5 }]);
  expect(a.base).toEqual([
    { tick: 0, kind: 'set', name: 'brainMode', value: RULES },
    { tick: 0, kind: 'set', name: 'startGrazers', value: 0 },
  ]);
  expect([a.seeds, a.ticks, a.last, a.name]).toEqual([8, 4000, 500, 'dry-spell']);
  expect(() => parseArgs(['rain=0.5', 'seeds=many'])).toThrow(/seeds/);
});

test('refuses a change that could never happen', () => {
  // after the end of the run
  expect(() => parseArgs(['drought@12000'])).toThrow(/12000/);
  expect(() => parseArgs(['rain=0.5@10000'])).toThrow(/10000/);
  expect(() => parseArgs(['rain=0.5@500', '--ticks', '400', '--last', '100'])).toThrow(/500/);
  expect(parseArgs(['rain=0.5@9999']).changes[0].tick).toBe(9999);
  // a value between two choices, or half a creature
  expect(() => parseArgs(['brainMode=1.5'])).toThrow(/brainMode/);
  expect(() => parseArgs(['huntPeople=0.5'])).toThrow(/huntPeople/);
  expect(() => parseArgs(['startPeople=10.5'])).toThrow(/startPeople/);
  expect(() => parseArgs(['size=100.5'])).toThrow(/size/);
  // a lever that is a plain number takes any value in its range, also between the steps of its slider
  expect(parseArgs(['farmGain=0.5']).changes[0]).toEqual({ tick: 0, kind: 'set', name: 'farmGain', value: 0.5 });
});
