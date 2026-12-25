// One tick of the whole world.

import { OUTPUTS, initBrain, think } from './brain.ts';
import { FIXED, GRAZER, PREDATOR, SPECIES } from './config.ts';
import { spawn, walkable } from './creatures.ts';
import { applyEvents } from './events.ts';
import { growLand } from './land.ts';
import { record } from './measure.ts';
import { rand, randInt } from './rng.ts';
import { makeSenses, sense } from './senses.ts';
import { busyTick, takeTurn } from './turn.ts';
import type { World } from './world.ts';

// Working space for the creature that is having its turn. Not part of the world's state.
const senses = makeSenses();
const drives = new Float64Array(OUTPUTS);

// Now and then an animal walks in from outside the map, at a random cell of the map's edge.
// Why: the island is small. Its animals die out from time to time, and without newcomers they would be gone for good.
// The newcomer has a new brain of the world's brain mode. It acts from the next tick.
function strays(w: World): void {
  const chance = w.settings.strays;
  if (chance <= 0) return;
  const roll = rand(w.rng);
  if (roll >= chance) return;
  const species = roll < chance * FIXED.strayPredatorShare ? PREDATOR : GRAZER;
  const side = randInt(w.rng, 4), along = randInt(w.rng, w.size);
  const x = side === 0 ? 0 : side === 1 ? w.size - 1 : along;
  const y = side === 2 ? 0 : side === 3 ? w.size - 1 : along;
  if (!walkable(w, x, y)) return;          // water or rock at that place: nobody comes this time
  const i = spawn(w, species, x, y, SPECIES[species].startEnergy);
  if (i < 0) return;
  initBrain(w, i);
  w.ledger.arrived += w.energy[i];
}

export function stepWorld(w: World): void {
  applyEvents(w);
  growLand(w);
  strays(w);

  // The living come one after the other, in a new random order each tick: some begin a turn, the others are busy.
  // Why: with a fixed order the same creature would always be first at the food.
  const order = w.order;
  let n = 0;
  for (let i = 0; i < w.cap; i++) if (w.alive[i]) order[n++] = i;
  for (let k = n - 1; k > 0; k--) {
    const j = randInt(w.rng, k + 1);
    const swap = order[k]; order[k] = order[j]; order[j] = swap;
  }
  for (let k = 0; k < n; k++) {
    const i = order[k];
    // skip the ones that died earlier in this tick, and a newborn that took a dead one's slot: it acts from the next tick
    if (!w.alive[i] || w.born[i] === w.tick) continue;
    // In the middle of its turn it does not look around and does not decide: it only lives through the tick (clock.ts).
    if (w.busy[i] > 0) { busyTick(w, i); continue; }
    sense(w, i, senses);
    think(w, i, senses.inputs, drives);
    takeTurn(w, i, senses, drives);
  }

  w.tick++;
  if (w.tick % FIXED.measureEvery === 0) record(w);
}
