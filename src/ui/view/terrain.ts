// The ground of the island: one mesh for the land, the lake beds, the river beds and the mountains,
// a flat sheet of water, and the four cut sides.
//
// Each cell has five points: its four corners (shared with its neighbours) and its middle.
// The middle carries the cell's own height and colour, so every cell shows its own state,
// and the corners blend it into its neighbours.

import * as THREE from 'three';
import { BRIDGE, FIXED, LAND, MOUNTAIN, RIVER, WATER } from '../../engine/config.ts';
import { rainNow } from '../../engine/land.ts';
import type { World } from '../../engine/world.ts';
import { PAINT, hexToRgb, lawnColour } from './palette.ts';
import { painted } from './paint.ts';
import type { Rgb } from './palette.ts';

export const WATER_LEVEL = 0;
const LAND_LOW = 0.12;     // height of the lowest land above the water
const LAND_RISE = 0.8;     // how much the land rises from the shore to the foot of the mountains
const PEAK_RISE = 7;       // how much higher the highest possible mountain is
const BED_DROP = 2.2;      // depth of the deepest possible lake bed
const BASE = -5;           // the bottom of the island's cut sides
// A river is a narrow bed that is cut down to the level of the lakes, so the one flat sheet of water fills it too.
const RIVER_BED = -0.3;    // height of the middle of a river cell
const RIVER_EDGE = -0.06;  // the corners of a river cell lie at least this low, so the water has no gap from cell to cell
const RIVER_SHADE = 0.25;  // the colour of a river bed, between the colour of a shore (0) and of deep water (1)

// The screen wants "linear" light values, colours are written in the usual "sRGB" values.
// This table changes one into the other for each of the 256 steps of a colour part.
const TO_LINEAR = new Float32Array(256);
for (let i = 0; i < 256; i++) {
  const c = i / 255;
  TO_LINEAR[i] = c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
}

// A fixed "random" number from 0 to 1 for a whole number. Used for small differences that must not change between frames.
export function fleck(n: number): number {
  let h = Math.imul(n ^ 0x9e3779b9, 0x85ebca6b);
  h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

function between(a: Rgb, b: Rgb, t: number, out: Float32Array, at: number): void {
  const s = t < 0 ? 0 : t > 1 ? 1 : t;
  out[at] = a[0] + (b[0] - a[0]) * s;
  out[at + 1] = a[1] + (b[1] - a[1]) * s;
  out[at + 2] = a[2] + (b[2] - a[2]) * s;
}

export class Terrain {
  readonly group = new THREE.Group();
  readonly cellHeight: Float32Array;       // height of the middle of each cell

  private size: number;
  private river: Uint8Array;               // 1 for each cell of a river, with or without a bridge
  private bankHeight: Float32Array;        // for a cell of a river: how high the land would be there. A bridge lies at that height.
  private cellRgb: Float32Array;           // the colour of each cell, 3 numbers each
  private colours: THREE.BufferAttribute;  // the colour of each point of the ground mesh
  private ground: THREE.Mesh;
  private sides: THREE.Mesh;
  private water: THREE.Mesh;

  constructor(w: World) {
    const size = this.size = w.size;
    const cells = size * size;
    const half = size / 2;
    const row = size + 1;                  // corners along one side
    const corners = row * row;

    // ---- heights
    const low = w.waterLine > 0 ? w.waterLine : 0;
    const high = w.rockLine < 1 ? w.rockLine : 1;
    this.cellHeight = new Float32Array(cells);
    this.river = new Uint8Array(cells);
    this.bankHeight = new Float32Array(cells);
    for (let i = 0; i < cells; i++) {
      const e = w.elevation[i];
      const isRiver = w.terrain[i] === RIVER || w.terrain[i] === BRIDGE;
      if (isRiver) {
        this.river[i] = 1;
        this.bankHeight[i] = LAND_LOW + LAND_RISE * Math.max(0, e - low) / (high - low);
      }
      if (w.terrain[i] === WATER) this.cellHeight[i] = -0.15 - BED_DROP * (low - e) / low;
      else if (isRiver) this.cellHeight[i] = RIVER_BED;
      // the square root makes a mountain rise steeply at its foot, so it reads as a wall that nobody can cross
      else if (w.terrain[i] === MOUNTAIN) this.cellHeight[i] = LAND_LOW + LAND_RISE + 0.6 + PEAK_RISE * Math.sqrt((e - high) / (1 - high));
      else this.cellHeight[i] = LAND_LOW + LAND_RISE * (e - low) / (high - low);
    }

    // ---- the ground mesh: corners first, then the middles
    const positions = new Float32Array((corners + cells) * 3);
    for (let cy = 0; cy <= size; cy++) {
      for (let cx = 0; cx <= size; cx++) {
        const at = (cy * row + cx) * 3;
        positions[at] = cx - half;
        positions[at + 1] = this.cornerHeight(cx, cy);
        positions[at + 2] = cy - half;
      }
    }
    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        const at = (corners + y * size + x) * 3;
        positions[at] = x + 0.5 - half;
        positions[at + 1] = this.cellHeight[y * size + x];
        positions[at + 2] = y + 0.5 - half;
      }
    }
    // four triangles for each cell, each from two corners to the middle
    const index = new Uint32Array(cells * 12);
    let k = 0;
    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        const a = y * row + x, b = a + 1, c = a + row, d = c + 1, m = corners + y * size + x;
        index[k++] = a; index[k++] = m; index[k++] = b;
        index[k++] = b; index[k++] = m; index[k++] = d;
        index[k++] = d; index[k++] = m; index[k++] = c;
        index[k++] = c; index[k++] = m; index[k++] = a;
      }
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    this.colours = new THREE.BufferAttribute(new Float32Array((corners + cells) * 3), 3);
    geometry.setAttribute('color', this.colours);
    geometry.setIndex(new THREE.BufferAttribute(index, 1));
    geometry.computeBoundingSphere();
    this.ground = new THREE.Mesh(geometry, painted(new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true })));
    this.ground.receiveShadow = true;
    this.ground.castShadow = true;

    // ---- colours that never change: lake beds and rock
    this.cellRgb = new Float32Array(cells * 3);
    const bank = hexToRgb(PAINT.bank), deep = hexToRgb(PAINT.deep), stone = hexToRgb(PAINT.rock), peak = hexToRgb(PAINT.peak);
    for (let i = 0; i < cells; i++) {
      const e = w.elevation[i];
      if (w.terrain[i] === WATER) between(bank, deep, (low - e) / low * 3, this.cellRgb, i * 3);
      else if (this.river[i]) between(bank, deep, RIVER_SHADE, this.cellRgb, i * 3);
      else if (w.terrain[i] === MOUNTAIN) between(stone, peak, Math.sqrt((e - high) / (1 - high)) * 1.6, this.cellRgb, i * 3);
    }

    this.water = new THREE.Mesh(
      new THREE.PlaneGeometry(size, size).rotateX(-Math.PI / 2),
      painted(new THREE.MeshLambertMaterial({ color: PAINT.water, transparent: true, opacity: 0.8 })),
    );
    this.water.position.y = WATER_LEVEL;
    this.water.receiveShadow = true;

    this.sides = this.buildSides();
    this.group.add(this.ground, this.water, this.sides);
    // The ground mesh is built: its points keep the river bed. From here on cellHeight is where a creature stands,
    // and on a bridge that is the height of the boards.
    for (let i = 0; i < cells; i++) if (w.terrain[i] === BRIDGE) this.cellHeight[i] = this.bankHeight[i];
    this.paint(w);
  }

  // A bridge was built on this cell of a river: from now on creatures stand at the height of its boards.
  // Returns that height. The ground under the bridge stays the river bed.
  raise(cell: number): number {
    if (this.river[cell]) this.cellHeight[cell] = this.bankHeight[cell];
    return this.cellHeight[cell];
  }

  // A corner is as high as the average of the cells that meet at it.
  // A corner of a river cell lies under the water in any case: the land beside a river is high, and the average
  // alone would lift the corner out of the water and cut the river into single ponds.
  private cornerHeight(cx: number, cy: number): number {
    const size = this.size;
    let sum = 0, n = 0, river = false;
    for (let dy = -1; dy <= 0; dy++) {
      for (let dx = -1; dx <= 0; dx++) {
        const x = cx + dx, y = cy + dy;
        if (x < 0 || y < 0 || x >= size || y >= size) continue;
        sum += this.cellHeight[y * size + x]; n++;
        if (this.river[y * size + x]) river = true;
      }
    }
    const average = sum / n;
    return river && average > RIVER_EDGE ? RIVER_EDGE : average;
  }

  // The cut sides: a band of earth (or water) on top, pale board below.
  private buildSides(): THREE.Mesh {
    const size = this.size, half = size / 2;
    const turf = new THREE.Color(PAINT.turf), board = new THREE.Color(PAINT.board), wet = new THREE.Color(PAINT.water);
    const positions: number[] = [], colours: number[] = [], index: number[] = [];

    // one wall along a line of corners. Each corner gives three points: top, a little lower, bottom.
    const wall = (points: [number, number][]) => {
      const first = positions.length / 3;
      for (const [cx, cy] of points) {
        const ground = this.cornerHeight(cx, cy);
        const top = ground > WATER_LEVEL ? ground : WATER_LEVEL;
        const cap = ground > WATER_LEVEL ? turf : wet;
        const x = cx - half, z = cy - half;
        positions.push(x, top, z, x, top - 0.7, z, x, BASE, z);
        colours.push(cap.r, cap.g, cap.b, board.r, board.g, board.b, board.r, board.g, board.b);
      }
      for (let i = 0; i < points.length - 1; i++) {
        const a = first + i * 3, b = a + 3;
        index.push(a, a + 1, b, b, a + 1, b + 1, a + 1, a + 2, b + 1, b + 1, a + 2, b + 2);
      }
    };
    const line = (fn: (i: number) => [number, number]) => {
      const points: [number, number][] = [];
      for (let i = 0; i <= size; i++) points.push(fn(i));
      wall(points);
    };
    line(i => [i, 0]); line(i => [i, size]); line(i => [0, i]); line(i => [size, i]);

    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geometry.setAttribute('color', new THREE.Float32BufferAttribute(colours, 3));
    geometry.setIndex(index);
    return new THREE.Mesh(geometry, painted(new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true, side: THREE.DoubleSide })));
  }

  // Colours the ground from the state of the world: plants, soil and rain.
  paint(w: World): void {
    const size = this.size, cells = size * size, row = size + 1, corners = row * row;
    const rgb = this.cellRgb;
    const rain = Math.min(1, rainNow(w));
    const lawn: Rgb = [0, 0, 0];
    for (let i = 0; i < cells; i++) {
      if (w.terrain[i] !== LAND) continue;
      lawnColour(w.plants[i] / FIXED.plantCap, w.soil[i], rain, lawn);
      rgb[i * 3] = lawn[0]; rgb[i * 3 + 1] = lawn[1]; rgb[i * 3 + 2] = lawn[2];
    }

    const out = this.colours.array as Float32Array;
    // corners: the average of the cells that meet there
    for (let cy = 0; cy <= size; cy++) {
      for (let cx = 0; cx <= size; cx++) {
        let r = 0, g = 0, b = 0, n = 0;
        for (let dy = -1; dy <= 0; dy++) {
          for (let dx = -1; dx <= 0; dx++) {
            const x = cx + dx, y = cy + dy;
            if (x < 0 || y < 0 || x >= size || y >= size) continue;
            const c = (y * size + x) * 3;
            r += rgb[c]; g += rgb[c + 1]; b += rgb[c + 2]; n++;
          }
        }
        const point = cy * row + cx;
        // a small fixed difference from point to point, like uneven paint
        const shade = (0.95 + 0.1 * fleck(point)) * 255 / n;
        out[point * 3] = TO_LINEAR[Math.min(255, Math.round(r * shade))];
        out[point * 3 + 1] = TO_LINEAR[Math.min(255, Math.round(g * shade))];
        out[point * 3 + 2] = TO_LINEAR[Math.min(255, Math.round(b * shade))];
      }
    }
    // middles: the cell's own colour
    for (let i = 0; i < cells; i++) {
      const point = corners + i;
      const shade = (0.95 + 0.1 * fleck(point)) * 255;
      out[point * 3] = TO_LINEAR[Math.min(255, Math.round(rgb[i * 3] * shade))];
      out[point * 3 + 1] = TO_LINEAR[Math.min(255, Math.round(rgb[i * 3 + 1] * shade))];
      out[point * 3 + 2] = TO_LINEAR[Math.min(255, Math.round(rgb[i * 3 + 2] * shade))];
    }
    this.colours.needsUpdate = true;
  }

  dispose(): void {
    for (const mesh of [this.ground, this.water, this.sides]) {
      mesh.geometry.dispose();
      (mesh.material as THREE.Material).dispose();
    }
  }
}
