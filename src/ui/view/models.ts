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
