// The creatures on the island: one instanced mesh for each species, and how they move between two ticks.

import * as THREE from 'three';
import { A_REST, A_WORK, walkDone } from '../../engine/clock.ts';
import { SPECIES } from '../../engine/config.ts';
import type { World } from '../../engine/world.ts';
import { grazer, person, predator } from './models.ts';
import { PAINT } from './palette.ts';
import { instanced, place, setFine } from './props.ts';
import { fleck } from './terrain.ts';
import type { Terrain } from './terrain.ts';

// How large each species is drawn: person, grazer, predator.
// The order of sizes on the island is: tree, hut, person, predator, grazer. A person is about 0.7 of a cell tall.
const DRAWN_SIZE = [0.8, 0.9, 1.0];
// How high each species hops during one step, in cells.
const HOP = [0.1, 0.07, 0.11];
// Above this many creatures of one species their shadows and ink lines are left out, to keep the picture fast.
const MOST_SHADOWS = 4000;
// How much of the way to its new heading a creature turns in one frame.
const TURN_SHARE = 0.25;
// A creature that rests is drawn this much lower, and a little wider: it lies down.
const REST_STRETCH = 0.72;
// A sick creature is drawn in its own colours times this: paler, and a little green. A well one keeps its colours.
const SICK_TINT = [0.78, 1.0, 0.56];

// The engine moves a creature from cell to cell in one jump. For the eye, a step starts slowly and ends slowly.
// This is the "smooth step" curve: 0 at 0, 1 at 1, flat at both ends.
function ease(t: number): number {
  return t * t * (3 - 2 * t);
}

// A walk can take more than one tick (engine/clock.ts): a person needs two for one cell. The picture draws such a walk
// as so many small steps, one in each tick, and each of them starts slowly and ends slowly.
// alpha: the part of the next tick that has passed.

// How much of its whole walk creature i has done on the screen, 0 to 1. 1 also for a creature that is not walking.
function walkShown(w: World, i: number, alpha: number): number {
  const part = walkDone(w, i, alpha);
  if (part >= 1) return 1;
  const ticks = SPECIES[w.species[i]].walkTicks;
  const t = part * ticks, whole = Math.floor(t);
  return (whole + ease(t - whole)) / ticks;
}

// How far it is through the small step it is taking, 0 to 1. 0 for a creature that is not walking.
function stepShown(w: World, i: number, alpha: number): number {
  const part = walkDone(w, i, alpha);
  if (part >= 1) return 0;
  const t = part * SPECIES[w.species[i]].walkTicks;
  return ease(t - Math.floor(t));
}

// True while creature i is in the ticks of its turn in which it works the land.
function working(w: World, i: number): boolean {
  return (w.act[i] & A_WORK) !== 0 && w.span[i] - 1 - w.busy[i] < SPECIES[w.species[i]].workTicks;
}

export class Critters {
  readonly group = new THREE.Group();
  private meshes: THREE.InstancedMesh[];
  private terrain: Terrain;
  private size: number;
  private used = new Int32Array(SPECIES.length);
  private at = new THREE.Vector3();
  private ring: THREE.Mesh;               // lies around the creature that is being inspected
  private facing: Float32Array;           // the angle each creature is drawn at, for each slot
  private facingId: Int32Array;           // and whose angle that is: a slot gets a new creature when the old one died

  constructor(w: World, terrain: Terrain) {
    this.terrain = terrain;
    this.size = w.size;
    this.meshes = [person(), grazer(), predator()].map(shape => instanced(shape, w.cap, true));
    for (const mesh of this.meshes) {
      mesh.count = 0;
      mesh.setColorAt(0, new THREE.Color(1, 1, 1));      // gives every copy its own colour, which update() sets
      this.group.add(mesh);
    }
    this.facing = new Float32Array(w.cap);
    this.facingId = new Int32Array(w.cap);

    this.ring = new THREE.Mesh(
      new THREE.RingGeometry(0.4, 0.54, 28).rotateX(-Math.PI / 2),
      new THREE.MeshBasicMaterial({ color: PAINT.ink }),
    );
    this.ring.visible = false;
    this.group.add(this.ring);
  }

  // Where creature i stands on the ground. alpha: the part of the next tick that has passed.
  // A creature that is walking is drawn on its way, so it slides from cell to cell and does not jump.
  groundOf(w: World, i: number, alpha: number, out: THREE.Vector3): void {
    const size = this.size, half = size / 2;
    const heights = this.terrain.cellHeight;
    const done = walkShown(w, i, alpha), left = 1 - done;
    const x = w.x[i], y = w.y[i], id = w.id[i];
    const fromX = x - w.movedX[i], fromY = y - w.movedY[i];
    // each creature keeps its own small place inside its cell, so that two on one cell do not hide each other
    out.set(
      x - w.movedX[i] * left + 0.5 + (fleck(id * 3 + 1) - 0.5) * 0.6 - half,
      heights[y * size + x] * done + heights[fromY * size + fromX] * left,
      y - w.movedY[i] * left + 0.5 + (fleck(id * 5 + 2) - 0.5) * 0.6 - half,
    );
  }

  // Where creature i is drawn: its place on the ground, plus the height of its hop.
  // A step is a small hop. A body that is thrown up and falls back follows a parabola:
  // height = 4 * top * t * (1 - t), which is 0 at the start and the end and `top` in the middle.
  positionOf(w: World, i: number, alpha: number, out: THREE.Vector3): void {
    this.groundOf(w, i, alpha, out);
    const step = stepShown(w, i, alpha);
    out.y += 4 * HOP[w.species[i]] * step * (1 - step);
  }

  // selected: the slot of the creature that is being inspected, or -1.
  update(w: World, alpha: number, selected: number): void {
    const at = this.at;
    this.used.fill(0);

    for (let i = 0; i < w.cap; i++) {
      if (!w.alive[i]) continue;
      const species = w.species[i];
      this.positionOf(w, i, alpha, at);

      // It turns to its new heading over a few frames, the short way round.
      const wanted = Math.atan2(w.headX[i], w.headY[i]);
      if (this.facingId[i] !== w.id[i]) { this.facingId[i] = w.id[i]; this.facing[i] = wanted; }
      let turn = wanted - this.facing[i];
      if (turn > Math.PI) turn -= 2 * Math.PI;
      if (turn < -Math.PI) turn += 2 * Math.PI;
      this.facing[i] += turn * TURN_SHARE;

      // Squash and stretch: in the middle of a hop it is a little taller, at its ends a little flatter.
      // A person at work bends down once in each tick of the work. Somebody who eats or waits stands still,
      // and somebody who rests lies down.
      let stretch = 1;
      if (walkDone(w, i, alpha) < 1) { const step = stepShown(w, i, alpha); stretch = 0.94 + 0.48 * step * (1 - step); }
      else if (working(w, i)) stretch = 1 - 0.12 * Math.sin(Math.PI * alpha);
      else if ((w.act[i] & A_REST) !== 0) stretch = REST_STRETCH;

      const mesh = this.meshes[species], k = this.used[species]++;
      place(mesh, k, at.x, at.y, at.z, DRAWN_SIZE[species], this.facing[i], stretch);
      const tint = mesh.instanceColor!.array as Float32Array;
      const sick = w.sick[i] === 1;
      tint[k * 3] = sick ? SICK_TINT[0] : 1;
      tint[k * 3 + 1] = sick ? SICK_TINT[1] : 1;
      tint[k * 3 + 2] = sick ? SICK_TINT[2] : 1;
    }

    // the ring stays on the ground while the creature hops
    this.ring.visible = selected >= 0 && w.alive[selected] === 1;
    if (this.ring.visible) {
      this.groundOf(w, selected, alpha, at);
      this.ring.position.set(at.x, at.y + 0.08, at.z);
    }
    for (let k = 0; k < this.meshes.length; k++) {
      this.meshes[k].count = this.used[k];
      setFine(this.meshes[k], this.used[k] <= MOST_SHADOWS);
      this.meshes[k].instanceMatrix.needsUpdate = true;
      this.meshes[k].instanceColor!.needsUpdate = true;
    }
  }

  dispose(): void {
    for (const mesh of this.meshes) mesh.dispose();       // frees the places of the copies on the graphics card
    for (const mesh of [...this.meshes, this.ring]) {
      mesh.geometry.dispose();
      (mesh.material as THREE.Material).dispose();
    }
  }
}
