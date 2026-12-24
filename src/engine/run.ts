// Runs a world without a page. The tests and the compare command use it.

import type { Settings } from './config.ts';
import type { SimEvent } from './events.ts';
import { stepWorld } from './step.ts';
import { createWorld } from './world.ts';
import type { World } from './world.ts';

export function runWorld(seed: number, settings: Settings, events: SimEvent[], ticks: number, cap?: number): World {
  const w = createWorld(seed, settings, cap);
  w.events = events.slice().sort((a, b) => a.tick - b.tick);
  for (let t = 0; t < ticks; t++) stepWorld(w);
  return w;
}
