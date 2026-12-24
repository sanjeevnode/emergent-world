import { expect, test } from 'vitest';
import { PERSON, defaultSettings } from '../src/engine/config.ts';
import { stateHash } from '../src/engine/hash.ts';
import { runWorld } from '../src/engine/run.ts';

test('same seed, same state at tick 2000', () => {
  const a = runWorld(7, defaultSettings(), [], 2000);
  const b = runWorld(7, defaultSettings(), [], 2000);
  const c = runWorld(8, defaultSettings(), [], 2000);
  expect(a.tick).toBe(2000);
  expect(stateHash(a)).toBe(stateHash(b));
  expect(stateHash(c)).not.toBe(stateHash(a));
  // the test would prove nothing in a world where everybody died early
  expect(a.speciesCount[PERSON]).toBeGreaterThan(0);
}, 60_000);

test('the hash sees one changed number', () => {
  const a = runWorld(7, defaultSettings(), [], 50);
  const before = stateHash(a);
  a.plants[1234] += 0.000001;
  expect(stateHash(a)).not.toBe(before);
});
