import { expect, test } from 'vitest';
import { makeRng, rand, randInt, randTri } from '../src/engine/rng.ts';

function draws(seed: number, n: number): number[] {
  const r = makeRng(seed);
  const out: number[] = [];
  for (let i = 0; i < n; i++) out.push(rand(r));
  return out;
}

test('same seed, same numbers', () => {
  expect(draws(7, 1000)).toEqual(draws(7, 1000));
  expect(draws(8, 1000)).not.toEqual(draws(7, 1000));
});

test('numbers stay in range', () => {
  const r = makeRng(7);
  let sum = 0;
  for (let i = 0; i < 100_000; i++) {
    const x = rand(r);
    expect(x >= 0 && x < 1).toBe(true);
    sum += x;
  }
  expect(Math.abs(sum / 100_000 - 0.5)).toBeLessThan(0.01);

  const seen = new Set<number>();
  for (let i = 0; i < 1000; i++) {
    const k = randInt(r, 8);
    expect(Number.isInteger(k) && k >= 0 && k < 8).toBe(true);
    seen.add(k);
  }
  expect(seen.size).toBe(8);

  let triSum = 0;
  for (let i = 0; i < 100_000; i++) {
    const t = randTri(r);
    expect(t >= -1 && t <= 1).toBe(true);
    triSum += t;
  }
  expect(Math.abs(triSum / 100_000)).toBeLessThan(0.01);
});

test('the generator is its state, so a copy continues the same way', () => {
  const a = makeRng(7);
  for (let i = 0; i < 10; i++) rand(a);
  const b = a.slice();
  expect(rand(b)).toBe(rand(a));
});
