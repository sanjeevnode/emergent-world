import { expect, test } from 'vitest';
import { lawnColour } from '../src/ui/view/palette.ts';

type Rgb = [number, number, number];
const colour = (plants: number, soil: number, rain: number): Rgb => {
  const out: Rgb = [0, 0, 0];
  lawnColour(plants, soil, rain, out);
  return out;
};
const greenness = (c: Rgb) => c[1] - c[0];

test('more plants make the lawn greener', () => {
  expect(greenness(colour(1, 1, 1))).toBeGreaterThan(greenness(colour(0.5, 1, 1)));
  expect(greenness(colour(0.5, 1, 1))).toBeGreaterThan(greenness(colour(0, 1, 1)));
});

test('worn soil and little rain make it paler', () => {
  expect(greenness(colour(0.8, 0.05, 1))).toBeLessThan(greenness(colour(0.8, 1, 1)));
  expect(greenness(colour(0.8, 1, 0))).toBeLessThan(greenness(colour(0.8, 1, 1)));
});

test('it is always a colour', () => {
  for (const p of [-1, 0, 0.3, 1, 5]) {
    for (const s of [0, 0.05, 1]) {
      for (const r of [0, 0.4, 1, 3]) {
        for (const part of colour(p, s, r)) expect(part >= 0 && part <= 1).toBe(true);
      }
    }
  }
});
