// Measures the speed of the engine: ticks each second with about 3,000 creatures alive.
// Run it with: npm run bench

import { defaultSettings } from '../engine/config.ts';
import { stepWorld } from '../engine/step.ts';
import { createWorld } from '../engine/world.ts';

const TICKS = 300;

export function measureSpeed(): { ticksPerSecond: number; alive: number; size: number } {
  // Plenty of rain and fast plants, so that the creatures do not starve during the measurement.
  const w = createWorld(7, { ...defaultSettings(), startPeople: 2000, startGrazers: 900, startPredators: 100, rain: 2, regrow: 0.2 });
  for (let t = 0; t < 20; t++) stepWorld(w);        // let the engine warm up before the clock starts

  let alive = 0;
  const started = performance.now();
  for (let t = 0; t < TICKS; t++) {
    stepWorld(w);
    alive += w.count;
  }
  const seconds = (performance.now() - started) / 1000;
  return { ticksPerSecond: Math.round(TICKS / seconds), alive: Math.round(alive / TICKS), size: w.size };
}

// only when this file is the command itself, not when checks.ts imports it
if (import.meta.main) {
  const speed = measureSpeed();
  console.log(`${speed.ticksPerSecond} ticks each second, with ${speed.alive} creatures alive on average (map ${speed.size} by ${speed.size})`);
}
