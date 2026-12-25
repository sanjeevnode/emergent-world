// Makes the map from the seed: how high each cell is, what it is (water, land, mountain, river) and how fertile it is.

import { FIXED, LAND, MAP_LAYERS, MOUNTAIN, RIVER, WATER } from './config.ts';
import { makeRng, rand, randInt } from './rng.ts';
import type { Rng } from './rng.ts';

export type GameMap = {
  size: number;               // cells along one side
  terrain: Uint8Array;        // WATER, LAND, MOUNTAIN or RIVER
  rivers: number[][];         // each river as its cells, from the spring to the mouth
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

// For each cell: how many cells it is from the nearest cell of this kind (0 on such a cell).
// It spreads outward from all cells of the kind at once, one ring of neighbours at a time.
function distanceTo(terrain: Uint8Array, size: number, kind: number): Int32Array {
  const far = size * 2;
  const dist = new Int32Array(size * size).fill(far);
  const queue = new Int32Array(size * size);
  let head = 0, tail = 0;
  for (let i = 0; i < terrain.length; i++) {
    if (terrain[i] === kind) { dist[i] = 0; queue[tail++] = i; }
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

// The four cells that share a side with a cell.
const SIDE_X = [1, 0, -1, 0];
const SIDE_Y = [0, 1, 0, -1];

// True if one of the four cells that share a side with this cell is of this kind.
function touches(terrain: Uint8Array, size: number, cell: number, kind: number): boolean {
  const x = cell % size, y = (cell - x) / size;
  for (let d = 0; d < 4; d++) {
    const nx = x + SIDE_X[d], ny = y + SIDE_Y[d];
    if (nx >= 0 && ny >= 0 && nx < size && ny < size && terrain[ny * size + nx] === kind) return true;
  }
  return false;
}

// For each land cell from which water can be reached without crossing rock: the next cell on its lowest way down
// to the water. For every other cell: -1.
// "The lowest way" is the way whose highest point is as low as possible. Real water finds it too: it fills a hollow
// until it runs over at the lowest place of the rim.
// How: the search spreads from all water cells at once, and it always goes on from the lowest cell it has reached.
// So the first time it reaches a cell, it has come by the lowest way.
function waysDown(terrain: Uint8Array, elevation: Float64Array, size: number): Int32Array {
  const cells = size * size;
  const down = new Int32Array(cells).fill(-1);
  const level = new Float64Array(cells);        // the highest point on the lowest way from the cell to the water
  const reached = new Uint8Array(cells);

  // A heap: a pile of cells that always has the lowest one on top. Of two that are equally low, the smaller index.
  const heap = new Int32Array(cells);
  let count = 0;
  const lower = (a: number, b: number) => level[a] < level[b] || (level[a] === level[b] && a < b);
  const push = (cell: number) => {
    let k = count++;
    while (k > 0) {
      const parent = Math.floor((k - 1) / 2);
      if (!lower(cell, heap[parent])) break;
      heap[k] = heap[parent];
      k = parent;
    }
    heap[k] = cell;
  };
  const pop = (): number => {
    const top = heap[0];
    const last = heap[--count];
    let k = 0;
    for (;;) {
      let child = 2 * k + 1;
      if (child >= count) break;
      if (child + 1 < count && lower(heap[child + 1], heap[child])) child++;
      if (!lower(heap[child], last)) break;
      heap[k] = heap[child];
      k = child;
    }
    heap[k] = last;
    return top;
  };

  for (let i = 0; i < cells; i++) {
    if (terrain[i] !== WATER) continue;
    reached[i] = 1;
    level[i] = elevation[i];
    push(i);
  }
  while (count > 0) {
    const cell = pop();
    const x = cell % size, y = (cell - x) / size;
    for (let d = 0; d < 4; d++) {
      const nx = x + SIDE_X[d], ny = y + SIDE_Y[d];
      if (nx < 0 || ny < 0 || nx >= size || ny >= size) continue;
      const next = ny * size + nx;
      if (reached[next] || terrain[next] !== LAND) continue;
      reached[next] = 1;
      level[next] = Math.max(elevation[next], level[cell]);
      down[next] = cell;
      push(next);
    }
  }
  return down;
}

// Makes up to `wanted` rivers on the map and returns them, each as its cells from the spring to the mouth.
// A river starts on a land cell at the foot of a mountain and follows the lowest way down. It ends where it
// touches a lake, or where it touches a river that is already there and joins it.
// Its cells become RIVER. Each shares a side with the next one, so a creature cannot slip through between two of them.
// A way that is too short gives no river (FIXED.riverMinLength), so a map can end up with fewer rivers than wanted.
export function carveRivers(rng: Rng, terrain: Uint8Array, elevation: Float64Array, size: number, wanted: number): number[][] {
  const rivers: number[][] = [];
  if (wanted <= 0) return rivers;
  // the heights with a small wobble: see FIXED.riverWind
  const route = new Float64Array(elevation.length);
  addNoise(rng, size, FIXED.riverWindStep, FIXED.riverWind, route);
  for (let i = 0; i < route.length; i++) route[i] += elevation[i];
  const down = waysDown(terrain, route, size);

  // the cells where a river can start
  const springs: number[] = [];
  for (let i = 0; i < terrain.length; i++) {
    if (terrain[i] === LAND && down[i] >= 0 && touches(terrain, size, i, MOUNTAIN)) springs.push(i);
  }
  if (springs.length === 0) {
    // a map without mountains: the springs are on the highest land
    const land: number[] = [];
    for (let i = 0; i < terrain.length; i++) if (terrain[i] === LAND && down[i] >= 0) land.push(i);
    land.sort((a, b) => elevation[b] - elevation[a] || a - b);
    const high = Math.max(1, Math.floor(land.length * FIXED.highLandShare));
    for (let k = 0; k < high && k < land.length; k++) springs.push(land[k]);
  }
  if (springs.length === 0) return rivers;

  for (let tries = wanted * FIXED.riverTries; tries > 0 && rivers.length < wanted; tries--) {
    let cell = springs[randInt(rng, springs.length)];
    if (terrain[cell] !== LAND) continue;                 // an earlier river runs here already
    const river: number[] = [];
    for (;;) {
      river.push(cell);
      if (touches(terrain, size, cell, WATER) || touches(terrain, size, cell, RIVER)) break;
      cell = down[cell];
    }
    if (river.length < FIXED.riverMinLength) continue;
    for (const c of river) terrain[c] = RIVER;
    rivers.push(river);
  }
  return rivers;
}

// `water` and `mountains` are shares of the map: water 0.2 makes the lowest 20% of the cells water,
// mountains 0.08 makes the highest 8% mountain. `rivers`: how many rivers are wanted.
export function makeMap(seed: number, size: number, water: number, mountains: number, rivers = 0): GameMap {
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
  // The rivers come after the patches, so that a map with rivers has the same patches as the same map without them.
  // And they come before the distances to water: a river is water, so its banks are fertile.
  // A lake helps the land for FIXED.fertileReach cells around it, a river for the fewer cells of FIXED.riverReach.
  const made = carveRivers(rng, terrain, elevation, size, rivers);
  const toLake = distanceTo(terrain, size, WATER), toRiver = distanceTo(terrain, size, RIVER);
  const fertility = new Float64Array(cells);
  for (let i = 0; i < cells; i++) {
    if (terrain[i] !== LAND) continue;
    const nearWater = Math.max(0, 1 - toLake[i] / FIXED.fertileReach, 1 - toRiver[i] / FIXED.riverReach);
    fertility[i] = FIXED.fertileBase + FIXED.fertileNearWater * nearWater + FIXED.fertilePatch * patch[i];
  }

  return { size, terrain, rivers: made, elevation, fertility, waterLine, rockLine };
}
