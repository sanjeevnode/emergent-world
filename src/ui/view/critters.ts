// The creatures on the island: one instanced mesh for each species.

import * as THREE from 'three';
import { SPECIES } from '../../engine/config.ts';
import type { World } from '../../engine/world.ts';
import { grazer, person, predator } from './models.ts';
import { PAINT } from './palette.ts';
import { instanced, place } from './props.ts';
import { fleck } from './terrain.ts';
import type { Terrain } from './terrain.ts';

// How large each species is drawn. A little larger than life, so that single creatures can be seen from far away.
const DRAWN_SIZE = [1.25, 1.2, 1.3];

export class Critters {
  readonly group = new THREE.Group();
  private meshes: THREE.InstancedMesh[];
  private terrain: Terrain;
  private size: number;
  private used = new Int32Array(SPECIES.length);
  private at = new THREE.Vector3();
  private ring: THREE.Mesh;               // lies around the creature that is being inspected

  constructor(w: World, terrain: Terrain) {
    this.terrain = terrain;
    this.size = w.size;
    this.meshes = [person(), grazer(), predator()].map(shape => instanced(shape, w.cap));
    for (const mesh of this.meshes) { mesh.count = 0; this.group.add(mesh); }

    this.ring = new THREE.Mesh(
      new THREE.RingGeometry(0.46, 0.62, 28).rotateX(-Math.PI / 2),
      new THREE.MeshBasicMaterial({ color: PAINT.ink }),
    );
    this.ring.visible = false;
    this.group.add(this.ring);
  }

  // Where creature i is drawn. alpha: the part of the next tick that has passed.
  // A creature that moved in the last tick is drawn on its way, so it slides from cell to cell and does not jump.
  positionOf(w: World, i: number, alpha: number, out: THREE.Vector3): void {
    const size = this.size, half = size / 2;
    const heights = this.terrain.cellHeight;
    const back = 1 - alpha;
    const x = w.x[i], y = w.y[i], id = w.id[i];
    const fromX = x - w.movedX[i], fromY = y - w.movedY[i];
    // each creature keeps its own small place inside its cell, so that two on one cell do not hide each other
    out.set(
      x - w.movedX[i] * back + 0.5 + (fleck(id * 3 + 1) - 0.5) * 0.6 - half,
      heights[y * size + x] * alpha + heights[fromY * size + fromX] * back,
      y - w.movedY[i] * back + 0.5 + (fleck(id * 5 + 2) - 0.5) * 0.6 - half,
    );
  }

  // selected: the slot of the creature that is being inspected, or -1.
  update(w: World, alpha: number, selected: number): void {
    const at = this.at;
    this.used.fill(0);

    for (let i = 0; i < w.cap; i++) {
      if (!w.alive[i]) continue;
      const species = w.species[i];
      this.positionOf(w, i, alpha, at);
      place(this.meshes[species], this.used[species]++, at.x, at.y, at.z, DRAWN_SIZE[species], Math.atan2(w.headX[i], w.headY[i]));
    }
    this.ring.visible = selected >= 0 && w.alive[selected] === 1;
    if (this.ring.visible) {
      this.positionOf(w, selected, alpha, at);
      this.ring.position.set(at.x, at.y + 0.08, at.z);
    }
    for (let k = 0; k < this.meshes.length; k++) {
      this.meshes[k].count = this.used[k];
      this.meshes[k].instanceMatrix.needsUpdate = true;
    }
  }

  dispose(): void {
    for (const mesh of [...this.meshes, this.ring]) {
      mesh.geometry.dispose();
      (mesh.material as THREE.Material).dispose();
    }
  }
}
