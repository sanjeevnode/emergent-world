import { expect, test } from 'vitest';
import { thin } from '../src/ui/chart.ts';

test('a long history keeps every second record', () => {
  const records = Array.from({ length: 11 }, (_, k) => k);
  thin(records, 10);
  expect(records).toEqual([0, 2, 4, 6, 8, 10]);
});

test('a short history is left alone', () => {
  const records = [1, 2, 3];
  thin(records, 10);
  expect(records).toEqual([1, 2, 3]);
});
