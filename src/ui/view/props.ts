// The things that stand on the ground: trees and bushes (they show the plants of their cell) and rocks.
// Each kind is one "instanced" mesh: one shape, drawn many times at once, which is fast.

import * as THREE from 'three';
import { FIXED, LAND, MOUNTAIN, PERSON } from '../../engine/config.ts';
import type { World } from '../../engine/world.ts';
import { bush, crop, fieldBed, hut, hutLights, pineTree, rock, roundTree } from './models.ts';
import { PAINT } from './palette.ts';
import { follower, inked, painted } from './paint.ts';
import { fleck } from './terrain.ts';
import type { Terrain } from './terrain.ts';

// About one land cell in this many carries a tree or a bush. More would hide the creatures.
const ONE_IN = 12;

// A hut is drawn this many times its shape: about two thirds of a cell wide and taller than a person.
const HUT_SIZE = 1.4;

// Writes one copy's place into a mesh: where it stands, how large it is, how far it is turned.
// stretch: 1 = its normal shape. Above 1 it is drawn taller and thinner, below 1 shorter and wider.
// The width changes by 1 / square root of the stretch, so the body keeps its volume, like a soft real thing does.
export function place(mesh: THREE.InstancedMesh, at: number, x: number, y: number, z: number, scale: number, turn: number, stretch = 1): void {
  const m = mesh.instanceMatrix.array as Float32Array;
  const wide = stretch === 1 ? scale : scale / Math.sqrt(stretch);
  const c = Math.cos(turn) * wide, s = Math.sin(turn) * wide;
  const o = at * 16;
  m[o] = c;      m[o + 1] = 0;     m[o + 2] = -s;    m[o + 3] = 0;
  m[o + 4] = 0;  m[o + 5] = scale * stretch; m[o + 6] = 0; m[o + 7] = 0;
  m[o + 8] = s;  m[o + 9] = 0;     m[o + 10] = c;    m[o + 11] = 0;
  m[o + 12] = x; m[o + 13] = y;    m[o + 14] = z;    m[o + 15] = 1;
}

// smooth: false gives the faceted look of the trees and rocks, true the soft look of the creatures.
// Every mesh is painted with brush strokes and gets a thin ink line around each copy.
export function instanced(shape: THREE.BufferGeometry, count: number, smooth = false): THREE.InstancedMesh {
  const material = painted(new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: !smooth }));
  const mesh = new THREE.InstancedMesh(shape, material, Math.max(1, count));
  mesh.count = count;
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  mesh.frustumCulled = false;   // the copies move and change size, so three.js cannot know the bounds
  inked(mesh);
  return mesh;
}

// Shadows and ink lines take time to draw. With very many copies of one mesh both are left out.
export function setFine(mesh: THREE.InstancedMesh, fine: boolean): void {
  mesh.castShadow = fine;
  mesh.children[0].visible = fine;      // its ink line
}

type Plant = { mesh: THREE.InstancedMesh; cells: number[] };

export class Props {
  readonly group = new THREE.Group();
  private plants: Plant[] = [];
  private rocks: THREE.InstancedMesh;
  private beds: THREE.InstancedMesh;      // one on each cell that is a field
  private crops: THREE.InstancedMesh;     // and the crop on it
  private huts: THREE.InstancedMesh;      // one on each cell where somebody has settled
  private lamps = new THREE.MeshBasicMaterial({ color: PAINT.glow, transparent: true, opacity: 0 });
  private lit: THREE.InstancedMesh;       // their windows, lit at night
  private hasHut: Uint8Array;             // working space: 1 for a cell that already got its hut in this update
  private tint = new THREE.Color();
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
    this.huts = instanced(hut(), land);
    this.lit = follower(this.huts, hutLights(), this.lamps);
    this.hasHut = new Uint8Array(size * size);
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
        // Even on grazed land a tree stays taller than a hut. From there it grows with the plants of its cell.
        const scale = (1.2 + 0.5 * fleck(i * 7 + 3)) * (0.5 + 0.5 * grown);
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

    // Huts: one on each cell where at least one person has not moved for FIXED.settleTicks ticks.
    // It stands in the far corner of the cell, so that the field and the people in front of it can be seen.
    let huts = 0;
    this.hasHut.fill(0);
    for (let i = 0; i < w.cap; i++) {
      if (!w.alive[i] || w.species[i] !== PERSON || w.still[i] < FIXED.settleTicks) continue;
      const cell = w.y[i] * size + w.x[i];
      if (this.hasHut[cell]) continue;
      this.hasHut[cell] = 1;
      // each hut is a little lighter or darker than the next, like houses that were not painted on the same day
      this.tint.setScalar(0.86 + 0.28 * fleck(cell * 7 + 1));
      this.huts.setColorAt(huts, this.tint);
      place(this.huts, huts++, w.x[i] + 0.3 - half, heights[cell], w.y[i] + 0.3 - half, HUT_SIZE, (fleck(cell * 11) - 0.5) * 0.5);
    }
    if (this.huts.instanceColor) this.huts.instanceColor.needsUpdate = true;
    this.huts.count = huts;
    this.huts.instanceMatrix.needsUpdate = true;
  }

  // dark: 0 in the day, 1 in the night. The windows of the huts are lit when it is dark.
  setDark(dark: number): void {
    this.lamps.opacity = dark;
    this.lamps.visible = dark > 0.02;
  }

  dispose(): void {
    this.lamps.dispose();
    this.lit.geometry.dispose();
    for (const mesh of [...this.plants.map(p => p.mesh), this.rocks, this.beds, this.crops, this.huts]) {
      mesh.geometry.dispose();
      (mesh.material as THREE.Material).dispose();
      mesh.dispose();       // frees the places of the copies on the graphics card
    }
  }
}
