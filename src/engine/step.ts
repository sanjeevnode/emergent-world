// One tick of the whole world.

import { OUTPUTS, think } from './brain.ts';
import { FIXED } from './config.ts';
import { applyEvents } from './events.ts';
import { growLand } from './land.ts';
import { record } from './measure.ts';
import { randInt } from './rng.ts';
import { makeSenses, sense } from './senses.ts';
import { takeTurn } from './turn.ts';
import type { World } from './world.ts';

// Working space for the creature that is having its turn. Not part of the world's state.
const senses = makeSenses();
const drives = new Float64Array(OUTPUTS);

export function stepWorld(w: World): void {
  applyEvents(w);
  growLand(w);

  // The living act one after the other, in a new random order each tick.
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
    sense(w, i, senses);
    think(w, i, senses.inputs, drives);
    takeTurn(w, i, senses, drives);
  }

  w.tick++;
  if (w.tick % FIXED.measureEvery === 0) record(w);
}
