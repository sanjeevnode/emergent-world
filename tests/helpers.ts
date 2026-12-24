import { defaultSettings } from '../src/engine/config.ts';
import type { Settings } from '../src/engine/config.ts';
import { createWorld } from '../src/engine/world.ts';
import type { World } from '../src/engine/world.ts';

// A small world that is all land, with no creatures and no seasons, so that a test can place things by hand.
export function flatWorld(size: number, change: Partial<Settings> = {}): World {
  const settings: Settings = {
    ...defaultSettings(),
    size, water: 0, mountains: 0, seasonStrength: 0,
    startPeople: 0, startGrazers: 0, startPredators: 0,
    ...change,
  };
  return createWorld(1, settings);
}

export function cellAt(w: World, x: number, y: number): number {
  return y * w.size + x;
}
