import { expect, test } from 'vitest';
import { mean, spread, summarise } from '../src/cli/stats.ts';
import type { Measurement } from '../src/engine/measure.ts';

test('mean and spread', () => {
  expect(mean([2, 4, 6])).toBe(4);
  expect(spread([2, 4, 6])).toBe(2);
  expect(spread([5])).toBe(0);
  expect(mean([])).toBe(0);
  expect(spread([])).toBe(0);
});

test('a summary is the mean of the last ticks', () => {
  const history = [100, 200, 300, 400].map((people, k) => ({ tick: (k + 1) * 10, people }) as Measurement);
  // the last 20 ticks of a run of 40 ticks: the records of ticks 30 and 40
  expect(summarise(history, 40, 20).people).toBe(350);
});
