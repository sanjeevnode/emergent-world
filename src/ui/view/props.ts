// The things that stand on the ground: trees and bushes (they show the plants of their cell) and rocks.
// Each kind is one "instanced" mesh: one shape, drawn many times at once, which is fast.

import * as THREE from 'three';
import { FIXED, LAND, MOUNTAIN, PERSON } from '../../engine/config.ts';
import type { World } from '../../engine/world.ts';
import { bush, crop, fieldBed, hut, pineTree, rock, roundTree } from './models.ts';
import { fleck } from './terrain.ts';
import type { Terrain } from './terrain.ts';

// About one land cell in this many carries a tree or a bush. More would hide the creatures.
const ONE_IN = 12;

// Writes one copy's place into a mesh: where it stands, how large it is, how far it is turned.
export function place(mesh: THREE.InstancedMesh, at: number, x: number, y: number, z: number, scale: number, turn: number): void {
  const m = mesh.instanceMatrix.array as Float32Array;
  const c = Math.cos(turn) * scale, s = Math.sin(turn) * scale;
  const o = at * 16;
  m[o] = c;      m[o + 1] = 0;     m[o + 2] = -s;    m[o + 3] = 0;
  m[o + 4] = 0;  m[o + 5] = scale; m[o + 6] = 0;     m[o + 7] = 0;
  m[o + 8] = s;  m[o + 9] = 0;     m[o + 10] = c;    m[o + 11] = 0;
  m[o + 12] = x; m[o + 13] = y;    m[o + 14] = z;    m[o + 15] = 1;
}

export function instanced(shape: THREE.BufferGeometry, count: number): THREE.InstancedMesh {
  const mesh = new THREE.InstancedMesh(shape, new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true }), Math.max(1, count));
  mesh.count = count;
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  mesh.frustumCulled = false;   // the copies move and change size, so three.js cannot know the bounds
  return mesh;
}

type Plant = { mesh: THREE.InstancedMesh; cells: number[] };

export class Props {
  readonly group = new THREE.Group();
  private plants: Plant[] = [];
  private rocks: THREE.InstancedMesh;
  private beds: THREE.InstancedMesh;      // one on each cell that is a field
  private crops: THREE.InstancedMesh;     // and the crop on it
  private huts: THREE.InstancedMesh;      // one for each settled person
  private terrain: Terrain;
  private size: number;

  constructor(w: World, terrain: Terrain) {
    this.terrain = terrain;
    const size = this.size = w.size;
    const half = size / 2;

    // which cells carry a plant, and of which kind. Fixed by the seed, so the same world always looks the same.
    const kinds: number[][] = [[], [], []];          // round tree, pine, bush
    const stones: number[] = [];
    for (let i = 0; i < size * size; i++) {
      const luck = fleck(i * 31 + w.seed);
      if (w.terrain[i] === LAND && luck < 1 / ONE_IN) {
        const kind = Math.floor(fleck(i * 17 + 5) * 4);     // 0 and 1: round tree, 2: pine, 3: bush
        kinds[kind < 2 ? 0 : kind - 1].push(i);
      }
      if (w.terrain[i] === MOUNTAIN && luck < 0.1) stones.push(i);
    }
    const shapes = [roundTree(), pineTree(), bush()];
    for (let k = 0; k < 3; k++) {
      const mesh = instanced(shapes[k], kinds[k].length);
      this.plants.push({ mesh, cells: kinds[k] });
      this.group.add(mesh);
    }

    // rocks never change
    this.rocks = instanced(rock(), stones.length);
    stones.forEach((i, n) => {
      const x = i % size, y = (i - x) / size;
      place(this.rocks, n, x + 0.5 - half, terrain.cellHeight[i] - 0.05, y + 0.5 - half, 0.9 + 1.3 * fleck(i * 7 + 3), fleck(i * 13) * 6.283);
    });
    this.group.add(this.rocks);

    let land = 0;
    for (let i = 0; i < size * size; i++) if (w.terrain[i] === LAND) land++;
    this.beds = instanced(fieldBed(), land);
    this.crops = instanced(crop(), land);
    this.huts = instanced(hut(), w.cap);
    this.beds.castShadow = false;           // a flat bed throws no shadow worth drawing
    this.group.add(this.beds, this.crops, this.huts);

    this.update(w);
  }

  // A tree is as large as the plants on its cell: a sapling on grazed land, full grown where nobody eats.
  update(w: World): void {
    const size = this.size, half = size / 2;
    for (const { mesh, cells } of this.plants) {
      for (let n = 0; n < cells.length; n++) {
        const i = cells[n];
        const x = i % size, y = (i - x) / size;
        const grown = Math.sqrt(Math.min(1, w.plants[i] / FIXED.plantCap));
        const scale = (1.1 + 0.5 * fleck(i * 7 + 3)) * (0.2 + 0.8 * grown);
        place(mesh, n,
          x + 0.5 - half + (fleck(i * 3 + 1) - 0.5) * 0.5,
          this.terrain.cellHeight[i],
          y + 0.5 - half + (fleck(i * 5 + 2) - 0.5) * 0.5,
          scale, fleck(i * 13) * 6.283);
      }
      mesh.instanceMatrix.needsUpdate = true;
    }

    // Fields: a bed on each cell that is tilled enough, and a crop as high as the plants that stand on it.
    const heights = this.terrain.cellHeight;
    let fields = 0;
    for (let i = 0; i < size * size; i++) {
      if (w.tilled[i] <= FIXED.fieldAbove) continue;
      const x = i % size, y = (i - x) / size;
      place(this.beds, fields, x + 0.5 - half, heights[i], y + 0.5 - half, 1, 0);
      const grown = Math.sqrt(Math.min(1, w.plants[i] / FIXED.plantCap));
      place(this.crops, fields, x + 0.5 - half, heights[i] + 0.06, y + 0.5 - half, 0.35 + 0.65 * grown, 0);
      fields++;
    }
    this.beds.count = fields;
    this.crops.count = fields;
    this.beds.instanceMatrix.needsUpdate = true;
    this.crops.instanceMatrix.needsUpdate = true;

    // Huts: one for each person that has not moved for FIXED.settleTicks ticks.
    // It stands in the corner of the cell across from the person, so that both can be seen.
    let huts = 0;
    for (let i = 0; i < w.cap; i++) {
      if (!w.alive[i] || w.species[i] !== PERSON || w.still[i] < FIXED.settleTicks) continue;
      const id = w.id[i];
      const cell = w.y[i] * size + w.x[i];
      place(this.huts, huts++,
        w.x[i] + 0.5 - (fleck(id * 3 + 1) - 0.5) * 0.6 - half,
        heights[cell],
        w.y[i] + 0.5 - (fleck(id * 5 + 2) - 0.5) * 0.6 - half,
        1.3, fleck(id * 11) * 6.283);
    }
    this.huts.count = huts;
    this.huts.instanceMatrix.needsUpdate = true;
  }

  dispose(): void {
    for (const mesh of [...this.plants.map(p => p.mesh), this.rocks, this.beds, this.crops, this.huts]) {
      mesh.geometry.dispose();
      (mesh.material as THREE.Material).dispose();
    }
  }
}
