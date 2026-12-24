import { expect, test } from 'vitest';
import { LAND, MOUNTAIN, WATER } from '../src/engine/config.ts';
import { makeMap } from '../src/engine/map.ts';

function share(terrain: Uint8Array, kind: number): number {
  let n = 0;
  for (let i = 0; i < terrain.length; i++) if (terrain[i] === kind) n++;
  return n / terrain.length;
}

test('water and mountain shares', () => {
  const m = makeMap(7, 128, 0.2, 0.08);
  expect(m.size).toBe(128);
  expect(m.terrain.length).toBe(128 * 128);
  expect(Math.abs(share(m.terrain, WATER) - 0.2)).toBeLessThan(0.01);
  expect(Math.abs(share(m.terrain, MOUNTAIN) - 0.08)).toBeLessThan(0.01);
});

test('fertility is higher near water', () => {
  const m = makeMap(7, 128, 0.2, 0.08);
  const size = m.size;
  let nearSum = 0, nearN = 0, farSum = 0, farN = 0;
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const i = y * size + x;
      const f = m.fertility[i];
      expect(f >= 0 && f <= 1).toBe(true);
      if (m.terrain[i] !== LAND) { expect(f).toBe(0); continue; }
      // distance to the nearest water cell, looked up in a 21 by 21 window
      let best = 99;
      for (let dy = -10; dy <= 10; dy++) {
        for (let dx = -10; dx <= 10; dx++) {
          const nx = x + dx, ny = y + dy;
          if (nx < 0 || ny < 0 || nx >= size || ny >= size) continue;
          if (m.terrain[ny * size + nx] !== WATER) continue;
          best = Math.min(best, Math.max(Math.abs(dx), Math.abs(dy)));
        }
      }
      if (best === 1) { nearSum += f; nearN++; }
      if (best === 99) { farSum += f; farN++; }
    }
  }
  expect(nearN).toBeGreaterThan(100);
  expect(farN).toBeGreaterThan(100);
  expect(nearSum / nearN).toBeGreaterThan(farSum / farN + 0.3);
});

test('the map comes from the seed', () => {
  const a = makeMap(7, 64, 0.2, 0.08);
  const b = makeMap(7, 64, 0.2, 0.08);
  const c = makeMap(8, 64, 0.2, 0.08);
  expect(Array.from(a.terrain)).toEqual(Array.from(b.terrain));
  expect(Array.from(a.fertility)).toEqual(Array.from(b.fertility));
  expect(Array.from(a.elevation)).toEqual(Array.from(b.elevation));
  expect(Array.from(c.terrain)).not.toEqual(Array.from(a.terrain));
});

test('a map can be all land', () => {
  const m = makeMap(7, 64, 0, 0);
  expect(share(m.terrain, LAND)).toBe(1);
});
