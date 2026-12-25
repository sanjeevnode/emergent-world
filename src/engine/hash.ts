// One short text that stands for the whole state of a world.
// Two worlds with the same text are the same (for all practical purposes). The tests use it to prove
// that the same seed, settings and events give the same run.

import { WEIGHTS } from './brain.ts';
import { LEVERS } from './config.ts';
import type { World } from './world.ts';

// Stirs bytes into the hash, one at a time (the "FNV-1a" way).
function stir(h: number, bytes: Uint8Array): number {
  for (let k = 0; k < bytes.length; k++) {
    h ^= bytes[k];
    h = Math.imul(h, 16777619);
  }
  return h;
}

function bytesOf(a: ArrayBufferView): Uint8Array {
  return new Uint8Array(a.buffer, a.byteOffset, a.byteLength);
}

export function stateHash(w: World): string {
  let h = 0x811c9dc5 | 0;
  h = stir(h, bytesOf(new Int32Array([w.tick, w.count, w.nextId, w.droughtUntil, w.plagueUntil, w.collapses])));
  h = stir(h, bytesOf(new Float64Array(LEVERS.map(lever => w.settings[lever.name]))));
  h = stir(h, bytesOf(w.rng));
  const arrays: ArrayBufferView[] = [
    w.soil, w.plants, w.tilled, w.fieldSkill,
    w.alive, w.species, w.x, w.y, w.id, w.energy, w.store, w.skill,
    w.age, w.lifespan, w.generation, w.headX, w.headY, w.still, w.busy, w.span, w.act,
  ];
  for (const a of arrays) h = stir(h, bytesOf(a));
  // the brains of the living
  for (let i = 0; i < w.cap; i++) {
    if (w.alive[i]) h = stir(h, bytesOf(w.weights.subarray(i * WEIGHTS, (i + 1) * WEIGHTS)));
  }
  return (h >>> 0).toString(16).padStart(8, '0');
}
