// Measures the speed of the engine: ticks each second with about 3,000 creatures alive.
// Run it with: npm run bench

import { defaultSettings } from '../engine/config.ts';
import { stepWorld } from '../engine/step.ts';
import { createWorld } from '../engine/world.ts';

const TICKS = 300;

// Plenty of rain and fast plants, so that the 3,000 do not starve during the measurement.
const w = createWorld(7, { ...defaultSettings(), startPeople: 2000, startGrazers: 900, startPredators: 100, rain: 2, regrow: 0.2 });
for (let t = 0; t < 20; t++) stepWorld(w);        // let the engine warm up before the clock starts

let alive = 0;
const started = performance.now();
for (let t = 0; t < TICKS; t++) {
  stepWorld(w);
  alive += w.count;
}
const seconds = (performance.now() - started) / 1000;

console.log(`${Math.round(TICKS / seconds)} ticks each second, with ${Math.round(alive / TICKS)} creatures alive on average (map ${w.size} by ${w.size})`);
