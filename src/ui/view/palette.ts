// The colours of the island, in one place. Matte paint colours: clear, a little chalky, no pure black.
// Numbers are written as 0xRRGGBB.

export const PAINT = {
  paper: 0xffffff,        // the sheet the island floats on
  ink: 0x2b2a27,

  // the lawn, from no plants to as many as a cell can hold
  straw: 0xdccd88,
  fresh: 0xa5d06b,
  lush: 0x7dbb52,
  worn: 0xc8a77c,         // tired soil shows through as bare earth

  // water: the sheet of water, and the bed under it from the bank to the deepest place
  water: 0x6ec4e8,
  bank: 0xe3d7a6,
  deep: 0x3f7fb8,

  // rock, from the foot of a mountain to its top
  rock: 0xb4aea3,
  peak: 0xe2ded6,

  // the cut sides of the island
  turf: 0xb48a5d,
  board: 0xe4d6bd,

  trunk: 0x8b5e3c,
  crown: [0x66b04e, 0x79bf5a, 0x5aa648, 0x86c962],
  pine: [0x3f8f58, 0x4a9a5f, 0x58a868],
  bush: [0x8cc460, 0x7dba56, 0x98cc6a],
  stone: [0xb7b1a7, 0xc9c4ba],

  // fields and huts
  soil: 0x9a6b43,
  cropGreen: 0x8fbf4a,
  cropGold: 0xe6bd3f,
  hutWall: 0xf3e7d0,
  hutRoof: 0xc65a3c,
  hutDoor: 0x6b4a33,
  plank: 0xc9a06a,        // the boards of a bridge

  // creatures
  tunic: 0xd9552e,
  tunicDark: 0xb8431f,
  skin: 0xe9b991,
  hat: 0xf0d27a,          // a straw hat
  grazer: 0xf1e6cf,
  grazerDark: 0xb98a5e,
  predator: 0x4a4658,
  predatorDark: 0x2f2c3a,

  cloud: 0xffffff,
  glow: 0xffd98a,         // a window with a lamp behind it

  // light in the day
  sun: 0xfff0d6,          // warm
  sky: 0xc9ccff,          // cool violet: this is what the shadows are lit by
  ground: 0xf0e2c8,
  // and at its ends and in the night
  dawn: 0xffb46e,         // the sun when it stands low
  moon: 0xb7c5ff,
  nightSky: 0x8494dd,
  nightGround: 0x3d4468,
  nightPaper: 0x98a3ca,   // the sheet around the island at night
};

export type Rgb = [number, number, number];

export function hexToRgb(hex: number): Rgb {
  return [((hex >> 16) & 255) / 255, ((hex >> 8) & 255) / 255, (hex & 255) / 255];
}

const STRAW = hexToRgb(PAINT.straw), FRESH = hexToRgb(PAINT.fresh), LUSH = hexToRgb(PAINT.lush), WORN = hexToRgb(PAINT.worn);

function clamp01(v: number): number {
  return v < 0 ? 0 : v > 1 ? 1 : v;
}

// out = a moved toward b by the share t
function mix(a: Rgb, b: Rgb, t: number, out: Rgb): void {
  out[0] = a[0] + (b[0] - a[0]) * t;
  out[1] = a[1] + (b[1] - a[1]) * t;
  out[2] = a[2] + (b[2] - a[2]) * t;
}

// The colour of one land cell.
//   plants01: plants on the cell as a share of what a cell can hold
//   soil:     health of the soil, 0.05 to 1
//   rain01:   rain now, 1 = normal or more, 0 = none
export function lawnColour(plants01: number, soil: number, rain01: number, out: Rgb): void {
  // The square root stretches the low end. Grazed land has few plants, and without this
  // the whole island would look like straw even when it feeds everyone.
  const p = Math.sqrt(clamp01(plants01));
  if (p < 0.5) mix(STRAW, FRESH, p * 2, out);
  else mix(FRESH, LUSH, (p - 0.5) * 2, out);
  mix(out, WORN, (1 - clamp01(soil)) * 0.7, out);
  mix(out, STRAW, (1 - clamp01(rain01)) * 0.35, out);
}
