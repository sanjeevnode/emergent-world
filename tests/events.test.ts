import { expect, test } from 'vitest';
import { FIXED, defaultSettings } from '../src/engine/config.ts';
import { addEvent } from '../src/engine/events.ts';
import { stateHash } from '../src/engine/hash.ts';
import { rainNow } from '../src/engine/land.ts';
import { MEASURE_KEYS } from '../src/engine/measure.ts';
import { runWorld } from '../src/engine/run.ts';
import { stepWorld } from '../src/engine/step.ts';
import { createWorld } from '../src/engine/world.ts';
import { flatWorld } from './helpers.ts';

test('a change waits for its tick', () => {
  const settings = { ...defaultSettings(), size: 64, seasonStrength: 0, startPeople: 0 };
  const w = runWorld(1, settings, [{ tick: 100, kind: 'set', name: 'rain', value: 0.5 }], 100);
  expect(w.tick).toBe(100);
  expect(rainNow(w)).toBe(1);          // ticks 0 to 99 have run with the old rain
  stepWorld(w);                        // tick 100 runs: the change comes first
  expect(rainNow(w)).toBe(0.5);
});

test('a button press lasts as long as the design says', () => {
  const w = flatWorld(8);
  for (let t = 0; t < 50; t++) stepWorld(w);
  addEvent(w, { kind: 'drought' });
  addEvent(w, { kind: 'plague' });
  expect(w.droughtUntil).toBe(0);      // nothing happens before the tick runs
  stepWorld(w);
  expect(w.droughtUntil).toBe(50 + FIXED.droughtTicks);
  expect(w.plagueUntil).toBe(50 + FIXED.plagueTicks);
});

test('a steered run replays exactly', () => {
  const steered = createWorld(7, defaultSettings());
  while (steered.tick < 2000) {
    if (steered.tick === 100) addEvent(steered, { kind: 'set', name: 'rain', value: 0.5 });
    if (steered.tick === 400) addEvent(steered, { kind: 'drought' });
    if (steered.tick === 700) addEvent(steered, { kind: 'set', name: 'storeCap', value: 0 });
    stepWorld(steered);
  }
  expect(steered.events.length).toBe(3);

  const replay = runWorld(7, defaultSettings(), steered.events, 2000);
  expect(stateHash(replay)).toBe(stateHash(steered));

  const untouched = runWorld(7, defaultSettings(), [], 2000);
  expect(stateHash(untouched)).not.toBe(stateHash(steered));
}, 60_000);

test('a start lever cannot change in a running world', () => {
  const w = flatWorld(8);
  expect(() => addEvent(w, { kind: 'set', name: 'size', value: 64 })).toThrow(/size/);
  expect(w.events.length).toBe(0);
});

test('levers at their lowest do no harm', () => {
  const lowest = { ...defaultSettings(), size: 64, rain: 0, storeCap: 0, mutation: 0, regrow: 0, spoilage: 0 };
  for (const startPeople of [0, 150]) {
    const w = runWorld(3, { ...lowest, startPeople }, [], 500);
    expect(w.history.length).toBe(50);
    for (const m of w.history) {
      for (const key of MEASURE_KEYS) expect(Number.isFinite(m[key]), key).toBe(true);
    }
  }
}, 60_000);
