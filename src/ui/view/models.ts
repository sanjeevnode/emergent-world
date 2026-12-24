// The shapes on the island, built from a few simple solids. No picture or model file is loaded.
// Every shape stands on y = 0, is about as large as it should be next to a cell (1 unit wide),
// and carries its colours in its corners, so that one mesh can draw thousands of copies.

import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { PAINT } from './palette.ts';

type Place = { x?: number; y?: number; z?: number; sx?: number; sy?: number; sz?: number; turn?: number };

// One solid of a shape: moved to its place and painted in one colour.
function part(solid: THREE.BufferGeometry, colour: number, place: Place = {}): THREE.BufferGeometry {
  const g = solid.index ? solid.toNonIndexed() : solid;
  g.scale(place.sx ?? 1, place.sy ?? 1, place.sz ?? 1);
  if (place.turn) g.rotateY(place.turn);
  g.translate(place.x ?? 0, place.y ?? 0, place.z ?? 0);
  const c = new THREE.Color(colour);
  const corners = g.attributes.position.count;
  const colours = new Float32Array(corners * 3);
  for (let i = 0; i < corners; i++) {
    colours[i * 3] = c.r; colours[i * 3 + 1] = c.g; colours[i * 3 + 2] = c.b;
  }
  g.setAttribute('color', new THREE.BufferAttribute(colours, 3));
  g.deleteAttribute('uv');
  return g;
}

const ball = (radius: number) => new THREE.IcosahedronGeometry(radius, 0);
const post = (top: number, bottom: number, height: number) => new THREE.CylinderGeometry(top, bottom, height, 5);
const cone = (radius: number, height: number) => new THREE.ConeGeometry(radius, height, 6);

export function roundTree(): THREE.BufferGeometry {
  const [a, b, c, d] = PAINT.crown;
  return mergeGeometries([
    part(post(0.09, 0.14, 1.0), PAINT.trunk, { y: 0.5 }),
    part(ball(0.66), a, { y: 1.5 }),
    part(ball(0.48), b, { x: 0.42, y: 1.22, z: 0.16 }),
    part(ball(0.44), c, { x: -0.36, y: 1.28, z: -0.22 }),
    part(ball(0.38), d, { x: 0.06, y: 1.98, z: 0.1 }),
  ]);
}

export function pineTree(): THREE.BufferGeometry {
  const [a, b, c] = PAINT.pine;
  return mergeGeometries([
    part(post(0.08, 0.12, 0.5), PAINT.trunk, { y: 0.25 }),
    part(cone(0.66, 0.95), a, { y: 0.9 }),
    part(cone(0.52, 0.85), b, { y: 1.42 }),
    part(cone(0.36, 0.78), c, { y: 1.95 }),
  ]);
}

export function bush(): THREE.BufferGeometry {
  const [a, b, c] = PAINT.bush;
  return mergeGeometries([
    part(ball(0.4), a, { y: 0.3 }),
    part(ball(0.28), b, { x: 0.32, y: 0.22, z: 0.1 }),
    part(ball(0.26), c, { x: -0.27, y: 0.2, z: -0.13 }),
  ]);
}

export function rock(): THREE.BufferGeometry {
  const [a, b] = PAINT.stone;
  return mergeGeometries([
    part(ball(0.55), a, { y: 0.26, sy: 0.7, sz: 0.85 }),
    part(ball(0.3), b, { x: 0.45, y: 0.14, z: 0.2, sy: 0.7 }),
  ]);
}

const box = (w: number, h: number, d: number) => new THREE.BoxGeometry(w, h, d);

// Creatures look along +z, so that they can be turned to the way they are going.

// One person stands for one family group.
export function person(): THREE.BufferGeometry {
  return mergeGeometries([
    part(new THREE.CylinderGeometry(0.13, 0.22, 0.46, 6), PAINT.tunic, { y: 0.23 }),
    part(ball(0.15), PAINT.skin, { y: 0.6 }),
    part(new THREE.ConeGeometry(0.2, 0.14, 6), PAINT.hat, { y: 0.76 }),
  ]);
}

export function grazer(): THREE.BufferGeometry {
  const legs = [[-0.1, -0.16], [0.1, -0.16], [-0.1, 0.16], [0.1, 0.16]].map(([x, z]) =>
    part(box(0.07, 0.2, 0.07), PAINT.grazerDark, { x, y: 0.1, z }));
  return mergeGeometries([
    part(box(0.3, 0.26, 0.52), PAINT.grazer, { y: 0.33 }),
    part(box(0.2, 0.2, 0.2), PAINT.grazerDark, { y: 0.5, z: 0.32 }),
    ...legs,
  ]);
}

export function predator(): THREE.BufferGeometry {
  const legs = [[-0.09, -0.2], [0.09, -0.2], [-0.09, 0.2], [0.09, 0.2]].map(([x, z]) =>
    part(box(0.07, 0.22, 0.07), PAINT.predatorDark, { x, y: 0.11, z }));
  return mergeGeometries([
    part(box(0.26, 0.24, 0.62), PAINT.predator, { y: 0.34 }),
    part(box(0.2, 0.2, 0.24), PAINT.predator, { y: 0.46, z: 0.4 }),
    part(box(0.1, 0.1, 0.14), PAINT.predatorDark, { y: 0.42, z: 0.56 }),           // the muzzle
    part(new THREE.ConeGeometry(0.05, 0.12, 4), PAINT.predatorDark, { x: -0.07, y: 0.62, z: 0.36 }),   // ears
    part(new THREE.ConeGeometry(0.05, 0.12, 4), PAINT.predatorDark, { x: 0.07, y: 0.62, z: 0.36 }),
    part(box(0.07, 0.07, 0.3), PAINT.predatorDark, { y: 0.42, z: -0.44 }),          // the tail
    ...legs,
  ]);
}

// A field: a low bed of worked soil.
export function fieldBed(): THREE.BufferGeometry {
  return part(box(0.94, 0.07, 0.94), PAINT.soil, { y: 0.035 });
}

// The crop on a field: two rows of shoots.
export function crop(): THREE.BufferGeometry {
  const shoots: THREE.BufferGeometry[] = [];
  for (const x of [-0.24, 0.24]) {
    for (const z of [-0.3, 0, 0.3]) {
      shoots.push(part(new THREE.ConeGeometry(0.1, 0.44, 4), z === 0 ? PAINT.cropGold : PAINT.cropGreen, { x, y: 0.22, z }));
    }
  }
  return mergeGeometries(shoots);
}

// A hut. It is drawn where a person has settled. The world's rules have no buildings: this is only a picture of "settled".
export function hut(): THREE.BufferGeometry {
  return mergeGeometries([
    part(box(0.5, 0.32, 0.44), PAINT.hutWall, { y: 0.16 }),
    part(new THREE.ConeGeometry(0.46, 0.3, 4), PAINT.hutRoof, { y: 0.47, turn: Math.PI / 4 }),
    part(box(0.12, 0.2, 0.03), PAINT.hutDoor, { y: 0.1, z: 0.225 }),
  ]);
}
