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

// ---------------------------------------------------------------------------------------------- creatures
// Creatures are built from round solids (balls, capsules, cylinders) and drawn with smooth shading, so they look soft
// next to the faceted trees and rocks. A big head on a small body reads as friendly, even at a few pixels.
// They look along +z, so that they can be turned to the way they are going.

const round = (radius: number, around = 10, up = 7) => new THREE.SphereGeometry(radius, around, up);
// a capsule that stands upright ...
const pill = (radius: number, length: number, around = 8) => new THREE.CapsuleGeometry(radius, length, 3, around);
// ... and one that lies along z, for the body of an animal
const lying = (radius: number, length: number, around = 8) => pill(radius, length, around).rotateX(Math.PI / 2);
const leg = (radius: number, height: number) => new THREE.CylinderGeometry(radius, radius * 0.8, height, 6);

// One person stands for one family group: a tunic, a round head and a straw hat.
export function person(): THREE.BufferGeometry {
  return mergeGeometries([
    part(pill(0.15, 0.2), PAINT.tunic, { y: 0.27 }),
    part(pill(0.045, 0.14, 6), PAINT.tunicDark, { x: -0.19, y: 0.3 }),      // arms
    part(pill(0.045, 0.14, 6), PAINT.tunicDark, { x: 0.19, y: 0.3 }),
    part(round(0.18), PAINT.skin, { y: 0.63 }),
    part(round(0.028, 5, 4), PAINT.ink, { x: -0.07, y: 0.65, z: 0.165 }),            // eyes
    part(round(0.028, 5, 4), PAINT.ink, { x: 0.07, y: 0.65, z: 0.165 }),
    part(new THREE.CylinderGeometry(0.23, 0.23, 0.025, 12), PAINT.hat, { y: 0.79 }),  // the brim of the hat
    part(new THREE.ConeGeometry(0.14, 0.13, 10), PAINT.hat, { y: 0.865 }),
  ]);
}

// A grazer: a soft round body on short legs, with a darker face.
export function grazer(): THREE.BufferGeometry {
  const legs = [[-0.08, -0.13], [0.08, -0.13], [-0.08, 0.13], [0.08, 0.13]].map(([x, z]) =>
    part(leg(0.035, 0.2), PAINT.grazerDark, { x, y: 0.1, z }));
  return mergeGeometries([
    part(lying(0.16, 0.22), PAINT.grazer, { y: 0.31 }),
    part(round(0.11, 8, 6), PAINT.grazerDark, { y: 0.43, z: 0.27 }),
    part(new THREE.ConeGeometry(0.035, 0.09, 5), PAINT.grazerDark, { x: -0.07, y: 0.54, z: 0.24 }),   // ears
    part(new THREE.ConeGeometry(0.035, 0.09, 5), PAINT.grazerDark, { x: 0.07, y: 0.54, z: 0.24 }),
    part(round(0.055, 6, 5), PAINT.grazer, { y: 0.36, z: -0.3 }),                                     // tail
    ...legs,
  ]);
}

// A predator: longer and leaner, with a muzzle, pointed ears and a long tail.
export function predator(): THREE.BufferGeometry {
  const legs = [[-0.08, -0.2], [0.08, -0.2], [-0.08, 0.2], [0.08, 0.2]].map(([x, z]) =>
    part(leg(0.035, 0.22), PAINT.predatorDark, { x, y: 0.11, z }));
  return mergeGeometries([
    part(lying(0.13, 0.36), PAINT.predator, { y: 0.32 }),
    part(round(0.115, 8, 6), PAINT.predator, { y: 0.44, z: 0.33 }),
    part(lying(0.05, 0.08, 6), PAINT.predatorDark, { y: 0.41, z: 0.46 }),                             // the muzzle
    part(new THREE.ConeGeometry(0.04, 0.11, 5), PAINT.predatorDark, { x: -0.07, y: 0.56, z: 0.3 }),   // ears
    part(new THREE.ConeGeometry(0.04, 0.11, 5), PAINT.predatorDark, { x: 0.07, y: 0.56, z: 0.3 }),
    part(lying(0.04, 0.2, 6), PAINT.predatorDark, { y: 0.36, z: -0.42 }),                             // the tail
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

// The two windows of a hut: one beside the door, one in the side wall. `out`: how far they stand out of the wall.
function windows(colour: number, out: number): THREE.BufferGeometry[] {
  return [
    part(box(0.1, 0.09, 0.02), colour, { x: 0.16, y: 0.2, z: 0.22 + out }),
    part(box(0.02, 0.09, 0.12), colour, { x: 0.25 + out, y: 0.2, z: -0.03 }),
  ];
}

// A hut. It is drawn where a person has settled. The world's rules have no buildings: this is only a picture of "settled".
export function hut(): THREE.BufferGeometry {
  return mergeGeometries([
    part(box(0.5, 0.32, 0.44), PAINT.hutWall, { y: 0.16 }),
    part(new THREE.ConeGeometry(0.46, 0.3, 4), PAINT.hutRoof, { y: 0.47, turn: Math.PI / 4 }),
    part(box(0.12, 0.2, 0.03), PAINT.hutDoor, { y: 0.1, z: 0.225 }),
    ...windows(PAINT.hutDoor, 0.004),
  ]);
}

// The light in the windows of a hut at night. It lies just in front of the dark windows.
export function hutLights(): THREE.BufferGeometry {
  return mergeGeometries(windows(PAINT.glow, 0.008));
}

// A bridge: boards on four posts, with a rail on each side. It lies along x, and its boards are at y = 0.
// It is a little longer than a cell, so that both ends rest on the banks.
export function bridge(): THREE.BufferGeometry {
  const parts = [part(box(1.5, 0.06, 0.52), PAINT.plank, { y: -0.03 })];
  for (const z of [-0.24, 0.24]) {
    parts.push(part(box(1.5, 0.04, 0.04), PAINT.trunk, { y: 0.2, z }));
    for (const x of [-0.5, 0.5]) parts.push(part(box(0.07, 0.62, 0.07), PAINT.trunk, { x, y: -0.09, z }));
  }
  return mergeGeometries(parts);
}

// A cloud: a few soft balls side by side, wider than high.
export function cloud(): THREE.BufferGeometry {
  const puff = (radius: number) => new THREE.IcosahedronGeometry(radius, 2);
  return mergeGeometries([
    part(puff(1.5), PAINT.cloud, { y: 0.9, sy: 0.72 }),
    part(puff(1.15), PAINT.cloud, { x: 1.7, y: 0.62, z: 0.2, sy: 0.7 }),
    part(puff(1.0), PAINT.cloud, { x: -1.6, y: 0.56, z: -0.15, sy: 0.7 }),
    part(puff(0.8), PAINT.cloud, { x: 0.6, y: 0.5, z: 0.9, sy: 0.7 }),
    part(puff(0.7), PAINT.cloud, { x: -0.5, y: 0.5, z: -0.9, sy: 0.7 }),
  ]);
}
