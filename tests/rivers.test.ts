// Rivers: lines of water from the foot of a mountain down to a lake. Nobody can walk through one, and its banks are fertile.

import { expect, test } from 'vitest';
import { FIXED, LAND, LEVERS, MOUNTAIN, RIVER, WATER, defaultSettings } from '../src/engine/config.ts';
import { walkable } from '../src/engine/creatures.ts';
import { carveRivers, makeMap } from '../src/engine/map.ts';
import type { GameMap } from '../src/engine/map.ts';
import { makeRng } from '../src/engine/rng.ts';
import { createWorld } from '../src/engine/world.ts';

const SEEDS = [1, 2, 3, 4, 5, 6, 7, 8];
const SIDES = [[1, 0], [0, 1], [-1, 0], [0, -1]];

// True if one of the four cells that share a side with this cell is of this kind.
function touches(m: { terrain: Uint8Array; size: number }, cell: number, kind: number): boolean {
  const x = cell % m.size, y = (cell - x) / m.size;
  return SIDES.some(([dx, dy]) => {
    const nx = x + dx, ny = y + dy;
    return nx >= 0 && ny >= 0 && nx < m.size && ny < m.size && m.terrain[ny * m.size + nx] === kind;
  });
}

function count(terrain: Uint8Array, kind: number): number {
  let n = 0;
  for (let i = 0; i < terrain.length; i++) if (terrain[i] === kind) n++;
  return n;
}

test('the lever "Rivers" belongs to the map, and a new world has three rivers', () => {
  const lever = LEVERS.find(l => l.name === 'rivers')!;
  expect(lever).toBeDefined();
  expect([lever.min, lever.max, lever.step, lever.def]).toEqual([0, 8, 1, 3]);
  expect(lever.group).toBe('Map');
  expect(lever.applies).toBe('newWorld');
  expect(lever.whole).toBe(true);
  expect(defaultSettings().rivers).toBe(3);
});

test('with no rivers the map is the map as it was', () => {
  const plain = makeMap(7, 128, 0.2, 0.08);
  const none = makeMap(7, 128, 0.2, 0.08, 0);
  expect(Array.from(none.terrain)).toEqual(Array.from(plain.terrain));
  expect(Array.from(none.fertility)).toEqual(Array.from(plain.fertility));
  expect(none.rivers).toEqual([]);
  expect(count(plain.terrain, RIVER)).toBe(0);
});

test('rivers only take land, and they leave the heights and the lakes as they are', () => {
  const plain = makeMap(7, 128, 0.2, 0.08, 0);
  const wet = makeMap(7, 128, 0.2, 0.08, 3);
  expect(wet.rivers.length).toBe(3);
  expect(Array.from(wet.elevation)).toEqual(Array.from(plain.elevation));
  for (let i = 0; i < wet.terrain.length; i++) {
    if (wet.terrain[i] === RIVER) expect(plain.terrain[i]).toBe(LAND);
    else expect(wet.terrain[i]).toBe(plain.terrain[i]);
  }
  // the cells of the rivers are exactly the cells in the list of rivers
  const listed = new Set(wet.rivers.flat());
  expect(listed.size).toBe(count(wet.terrain, RIVER));
  for (const cell of listed) expect(wet.terrain[cell]).toBe(RIVER);
});

test('a river starts at the foot of a mountain, and ends at a lake or at another river', () => {
  let made = 0;
  for (const seed of SEEDS) {
    const m = makeMap(seed, 128, 0.2, 0.08, 3);
    made += m.rivers.length;
    for (const river of m.rivers) {
      expect(river.length, 'seed ' + seed).toBeGreaterThanOrEqual(FIXED.riverMinLength);
      expect(touches(m, river[0], MOUNTAIN), 'the spring, seed ' + seed).toBe(true);
      const mouth = river[river.length - 1];
      // a river that joins another one touches a cell of it that is not its own
      const own = new Set(river);
      const x = mouth % m.size, y = (mouth - x) / m.size;
      const joins = SIDES.some(([dx, dy]) => {
        const n = (y + dy) * m.size + x + dx;
        return x + dx >= 0 && y + dy >= 0 && x + dx < m.size && y + dy < m.size && m.terrain[n] === RIVER && !own.has(n);
      });
      expect(touches(m, mouth, WATER) || joins, 'the mouth, seed ' + seed).toBe(true);
    }
  }
  expect(made).toBeGreaterThanOrEqual(SEEDS.length * 2);       // most maps have room for all three
});

test('each cell of a river shares a side with the next one, so there is no gap to slip through', () => {
  for (const seed of SEEDS) {
    const m = makeMap(seed, 128, 0.2, 0.08, 3);
    for (const river of m.rivers) {
      for (let k = 1; k < river.length; k++) {
        const a = river[k - 1], b = river[k];
        const ax = a % m.size, ay = (a - ax) / m.size, bx = b % m.size, by = (b - bx) / m.size;
        expect(Math.abs(ax - bx) + Math.abs(ay - by)).toBe(1);
      }
    }
  }
});

test('a river ends lower than it starts', () => {
  for (const seed of SEEDS) {
    const m = makeMap(seed, 128, 0.2, 0.08, 3);
    for (const river of m.rivers) {
      expect(m.elevation[river[river.length - 1]]).toBeLessThan(m.elevation[river[0]]);
    }
  }
});

// A small map made by hand: rock along the top, a lake along the bottom, and land that slopes down between them.
// The land is lower in the middle columns, so the river runs down there.
function slope(size: number): { terrain: Uint8Array; elevation: Float64Array; size: number } {
  const terrain = new Uint8Array(size * size).fill(LAND);
  const elevation = new Float64Array(size * size);
  const mid = Math.floor(size / 2);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const i = y * size + x;
      elevation[i] = 1 - y / size + 0.03 * Math.abs(x - mid);
      if (y === 0) terrain[i] = MOUNTAIN;
      if (y === size - 1) terrain[i] = WATER;
    }
  }
  return { terrain, elevation, size };
}

test('a river from the rock to the lake cuts the land in two', () => {
  const m = slope(16);
  const rivers = carveRivers(makeRng(5), m.terrain, m.elevation, m.size, 1);
  expect(rivers.length).toBe(1);
  expect(rivers[0].length).toBeGreaterThanOrEqual(14);         // every row between the rock and the lake, and its bends

  // walk from the top left corner of the land over every cell that can be reached, also diagonally
  const land = (x: number, y: number) => x >= 0 && y >= 0 && x < m.size && y < m.size && m.terrain[y * m.size + x] === LAND;
  const seen = new Uint8Array(m.size * m.size);
  const queue = [1 * m.size + 0];
  seen[queue[0]] = 1;
  while (queue.length > 0) {
    const cell = queue.pop()!;
    const x = cell % m.size, y = (cell - x) / m.size;
    for (let dy = -1; dy <= 1; dy++) {
      for (let dx = -1; dx <= 1; dx++) {
        const n = (y + dy) * m.size + x + dx;
        if (land(x + dx, y + dy) && !seen[n]) { seen[n] = 1; queue.push(n); }
      }
    }
  }
  let reached = 0, landCells = 0;
  for (let i = 0; i < seen.length; i++) { reached += seen[i]; if (m.terrain[i] === LAND) landCells++; }
  expect(reached).toBeGreaterThan(50);
  expect(reached).toBeLessThan(landCells);           // the other bank was not reached
  // the cell in the top right corner of the land lies on the other side
  expect(seen[1 * m.size + m.size - 1]).toBe(0);
});

test('a short way to the water makes no river', () => {
  // rock and lake only 5 rows apart: shorter than a river has to be
  const m = slope(7);
  expect(FIXED.riverMinLength).toBeGreaterThan(5);
  expect(carveRivers(makeRng(5), m.terrain, m.elevation, m.size, 3)).toEqual([]);
  expect(count(m.terrain, RIVER)).toBe(0);
});

test('nobody can walk on a river', () => {
  const w = createWorld(7, { ...defaultSettings(), startPeople: 0, startGrazers: 0, startPredators: 0 }, 100);
  let rivers = 0;
  for (let i = 0; i < w.terrain.length; i++) {
    if (w.terrain[i] !== RIVER) continue;
    rivers++;
    const x = i % w.size, y = (i - x) / w.size;
    expect(walkable(w, x, y)).toBe(false);
    expect(w.plants[i]).toBe(0);
    expect(w.fertility[i]).toBe(0);
  }
  expect(rivers).toBeGreaterThan(20);
});

// The rule is the old one: land near water is fertile. A river is water.
test('the land beside a river is fertile', () => {
  const far = (m: GameMap, cell: number, kind: number, reach: number): boolean => {
    const x = cell % m.size, y = (cell - x) / m.size;
    for (let dy = -reach; dy <= reach; dy++) {
      for (let dx = -reach; dx <= reach; dx++) {
        const nx = x + dx, ny = y + dy;
        if (nx < 0 || ny < 0 || nx >= m.size || ny >= m.size) continue;
        if (m.terrain[ny * m.size + nx] === kind) return false;
      }
    }
    return true;
  };
  let bankSum = 0, bankN = 0, drySum = 0, dryN = 0;
  for (const seed of SEEDS) {
    const m = makeMap(seed, 128, 0.2, 0.08, 3);
    for (let i = 0; i < m.terrain.length; i++) {
      if (m.terrain[i] !== LAND || !far(m, i, WATER, FIXED.fertileReach)) continue;      // no lake near: only a river can help
      if (!far(m, i, RIVER, 1)) { bankSum += m.fertility[i]; bankN++; }
      else if (far(m, i, RIVER, FIXED.fertileReach)) { drySum += m.fertility[i]; dryN++; }
    }
  }
  expect(bankN).toBeGreaterThan(50);
  expect(dryN).toBeGreaterThan(50);
  expect(bankSum / bankN).toBeGreaterThan(drySum / dryN + 0.3);
});

// A lake makes the land fertile for 10 cells around it. A river is narrow: it does so for 3 cells.
// (With 10 cells for a river too, three rivers made so much good land that the people became too many for the grazers.)
test('a river makes the land fertile for a few cells only', () => {
  expect(FIXED.riverReach).toBe(3);
  expect(FIXED.riverReach).toBeLessThan(FIXED.fertileReach);
  // how far a land cell is from the nearest cell of this kind, up to `most`
  const distance = (m: GameMap, cell: number, kind: number, most: number): number => {
    const x = cell % m.size, y = (cell - x) / m.size;
    let best = most + 1;
    for (let dy = -most; dy <= most; dy++) {
      for (let dx = -most; dx <= most; dx++) {
        const nx = x + dx, ny = y + dy;
        if (nx < 0 || ny < 0 || nx >= m.size || ny >= m.size || m.terrain[ny * m.size + nx] !== kind) continue;
        best = Math.min(best, Math.max(Math.abs(dx), Math.abs(dy)));
      }
    }
    return best;
  };
  const sum = new Float64Array(12), n = new Float64Array(12);
  for (const seed of SEEDS) {
    const m = makeMap(seed, 128, 0.2, 0.08, 3);
    for (let i = 0; i < m.terrain.length; i++) {
      if (m.terrain[i] !== LAND || distance(m, i, WATER, FIXED.fertileReach) <= FIXED.fertileReach) continue;     // no lake near
      const d = distance(m, i, RIVER, 10);
      sum[d] += m.fertility[i]; n[d]++;
    }
  }
  const at = (d: number) => sum[d] / n[d];
  const dry = at(11);                                  // more than 10 cells from any river
  expect(n[1]).toBeGreaterThan(50);
  expect(n[5]).toBeGreaterThan(50);
  expect(at(1)).toBeGreaterThan(dry + 0.3);            // right at the bank
  expect(at(2)).toBeGreaterThan(dry + 0.1);
  for (let d = FIXED.riverReach; d <= 10; d++) expect(Math.abs(at(d) - dry), 'at ' + d + ' cells').toBeLessThan(0.06);
});

test('the same seed gives the same rivers, another seed gives other rivers', () => {
  const a = makeMap(7, 128, 0.2, 0.08, 3), b = makeMap(7, 128, 0.2, 0.08, 3), c = makeMap(8, 128, 0.2, 0.08, 3);
  expect(a.rivers).toEqual(b.rivers);
  expect(a.rivers).not.toEqual(c.rivers);
});

test('a map without mountains has its springs on the highest land', () => {
  const m = makeMap(7, 128, 0.2, 0, 3);
  expect(count(m.terrain, MOUNTAIN)).toBe(0);
  expect(m.rivers.length).toBeGreaterThan(0);
  // every spring is among the highest tenth of the land
  const heights: number[] = [];
  for (let i = 0; i < m.terrain.length; i++) if (m.terrain[i] !== WATER) heights.push(m.elevation[i]);
  heights.sort((p, q) => q - p);
  const high = heights[Math.floor(heights.length / 10)];
  for (const river of m.rivers) expect(m.elevation[river[0]]).toBeGreaterThanOrEqual(high);
});

test('a map without water has no rivers: there is no lake to run to', () => {
  const m = makeMap(7, 64, 0, 0.08, 3);
  expect(m.rivers).toEqual([]);
});
