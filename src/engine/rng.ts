// The one source of chance in the world.
//
// Why not Math.random: it takes no seed, so a run could never be repeated.
// This generator (its name is "sfc32") uses whole-number operations only,
// so every browser and Node give exactly the same numbers for the same seed.
//
// The generator IS its four numbers of state. To copy a generator, copy the array.

export type Rng = Int32Array;

// Makes a generator from one seed number.
// Why the mixing: seeds like 1, 2, 3 are almost equal. The mixing ("splitmix32") turns them into numbers with nothing in common.
export function makeRng(seed: number): Rng {
  const r = new Int32Array(4);
  let s = seed | 0;
  for (let i = 0; i < 4; i++) {
    s = (s + 0x9e3779b9) | 0;
    let z = s;
    z = Math.imul(z ^ (z >>> 16), 0x85ebca6b);
    z = Math.imul(z ^ (z >>> 13), 0xc2b2ae35);
    r[i] = z ^ (z >>> 16);
  }
  // the first numbers after seeding are not mixed well yet, so they are thrown away
  for (let i = 0; i < 12; i++) rand(r);
  return r;
}

// A number from 0 (possible) to 1 (never reached).
export function rand(r: Rng): number {
  const a = r[0], b = r[1], c = r[2], d = r[3];
  const t = (((a + b) | 0) + d) | 0;
  r[3] = (d + 1) | 0;
  r[0] = b ^ (b >>> 9);
  r[1] = (c + (c << 3)) | 0;
  r[2] = (((c << 21) | (c >>> 11)) + t) | 0;
  return (t >>> 0) / 4294967296;
}

// A whole number from 0 to n - 1.
export function randInt(r: Rng, n: number): number {
  return Math.floor(rand(r) * n);
}

// A number from -1 to 1 that is most often near 0 (the sum of two draws).
// Why: mutations should usually be small and only sometimes large.
export function randTri(r: Rng): number {
  return rand(r) + rand(r) - 1;
}
