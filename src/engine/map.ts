// Makes the map from the seed: how high each cell is, what it is (water, land, mountain) and how fertile it is.

import { FIXED, LAND, MAP_LAYERS, MOUNTAIN, WATER } from './config.ts';
import { makeRng, rand } from './rng.ts';
import type { Rng } from './rng.ts';

export type GameMap = {
  size: number;               // cells along one side
  terrain: Uint8Array;        // WATER, LAND or MOUNTAIN
  elevation: Float64Array;    // height, 0 to 1. Only the map and the picture use it.
  fertility: Float64Array;    // 0 to 1, fixed. 0 on water and mountain.
  waterLine: number;          // cells lower than this height are water
  rockLine: number;           // cells at this height or higher are mountain
};

// Soft curve from 0 to 1. Why: with a straight line the noise shows the corners of its grid.
function smooth(t: number): number {
  return t * t * (3 - 2 * t);
}

// Adds one layer of soft noise to `out`.
// The layer has a random height at each point of a coarse grid (one point every `step` cells).
// A cell between four grid points gets a blend of their four heights.
function addNoise(rng: Rng, size: number, step: number, strength: number, out: Float64Array): void {
  const points = Math.floor(size / step) + 2;
  const grid = new Float64Array(points * points);
  for (let i = 0; i < grid.length; i++) grid[i] = rand(rng);

  for (let y = 0; y < size; y++) {
    const gy = Math.floor(y / step);
    const ty = smooth((y - gy * step) / step);
    for (let x = 0; x < size; x++) {
      const gx = Math.floor(x / step);
      const tx = smooth((x - gx * step) / step);
      const a = grid[gy * points + gx], b = grid[gy * points + gx + 1];
      const c = grid[(gy + 1) * points + gx], d = grid[(gy + 1) * points + gx + 1];
      const top = a + (b - a) * tx;
      const bottom = c + (d - c) * tx;
      out[y * size + x] += strength * (top + (bottom - top) * ty);
    }
  }
}

// For each cell: how many cells it is from the nearest water cell (0 on water).
// It spreads outward from all water cells at once, one ring of neighbours at a time.
function distanceToWater(terrain: Uint8Array, size: number): Int32Array {
  const far = size * 2;
  const dist = new Int32Array(size * size).fill(far);
  const queue = new Int32Array(size * size);
  let head = 0, tail = 0;
  for (let i = 0; i < terrain.length; i++) {
    if (terrain[i] === WATER) { dist[i] = 0; queue[tail++] = i; }
  }
  while (head < tail) {
    const i = queue[head++];
    const x = i % size, y = (i - x) / size;
    for (let dy = -1; dy <= 1; dy++) {
      for (let dx = -1; dx <= 1; dx++) {
        const nx = x + dx, ny = y + dy;
        if (nx < 0 || ny < 0 || nx >= size || ny >= size) continue;
        const j = ny * size + nx;
        if (dist[j] > dist[i] + 1) { dist[j] = dist[i] + 1; queue[tail++] = j; }
      }
    }
  }
  return dist;
}

// `water` and `mountains` are shares of the map: water 0.2 makes the lowest 20% of the cells water,
// mountains 0.08 makes the highest 8% mountain.
export function makeMap(seed: number, size: number, water: number, mountains: number): GameMap {
  const rng = makeRng(seed);
  const cells = size * size;

  // height: layers of noise, from broad hills to small bumps
  const elevation = new Float64Array(cells);
  let strengths = 0;
  for (const [step, strength] of MAP_LAYERS) {
    addNoise(rng, size, step, strength, elevation);
    strengths += strength;
  }
  for (let i = 0; i < cells; i++) elevation[i] /= strengths;     // back to 0 .. 1

  // the two cut heights, read from the sorted heights
  const sorted = elevation.slice().sort();
  const waterCells = Math.floor(water * cells);
  const rockCells = Math.floor(mountains * cells);
  const waterLine = waterCells > 0 ? sorted[Math.min(waterCells, cells - 1)] : -1;
  const rockLine = rockCells > 0 ? sorted[Math.max(cells - rockCells, 0)] : 2;

  const terrain = new Uint8Array(cells);
  for (let i = 0; i < cells; i++) {
    terrain[i] = elevation[i] < waterLine ? WATER : elevation[i] >= rockLine ? MOUNTAIN : LAND;
  }

  // fertility: best next to water, plus some patchiness of its own
  const patch = new Float64Array(cells);
  addNoise(rng, size, FIXED.fertilePatchStep, 1, patch);
  const dist = distanceToWater(terrain, size);
  const fertility = new Float64Array(cells);
  for (let i = 0; i < cells; i++) {
    if (terrain[i] !== LAND) continue;
    const nearWater = Math.max(0, 1 - dist[i] / FIXED.fertileReach);
    fertility[i] = FIXED.fertileBase + FIXED.fertileNearWater * nearWater + FIXED.fertilePatch * patch[i];
  }

  return { size, terrain, elevation, fertility, waterLine, rockLine };
}
