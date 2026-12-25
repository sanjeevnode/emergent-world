import { BRIDGE, LAND, RULES, defaultSettings } from '../src/engine/config.ts';
import type { Settings } from '../src/engine/config.ts';
import { createWorld } from '../src/engine/world.ts';
import type { World } from '../src/engine/world.ts';

// A small world that is all land, with no creatures and no seasons, so that a test can place things by hand.
// Its creature limit is small, so that tests do not fill the memory.
// Creatures follow the fixed rules, so a test knows what they will do. A test of the networks sets brainMode itself.
// No animals walk in from outside, so a test knows who is there.
export function flatWorld(size: number, change: Partial<Settings> = {}, cap = 2000): World {
  const settings: Settings = {
    ...defaultSettings(),
    size, water: 0, mountains: 0, seasonStrength: 0,
    startPeople: 0, startGrazers: 0, startPredators: 0, brainMode: RULES, strays: 0,
    ...change,
  };
  return createWorld(1, settings, cap);
}

export function cellAt(w: World, x: number, y: number): number {
  return y * w.size + x;
}

// Sets the plants of every cell.
export function setPlants(w: World, plants: number): void {
  w.plants.fill(plants);
}

// Energy plus store of everything that lives.
export function livingEnergy(w: World): number {
  let sum = 0;
  for (let i = 0; i < w.cap; i++) if (w.alive[i]) sum += w.energy[i] + w.store[i];
  return sum;
}

// What the books say the living should hold.
export function booksEnergy(w: World): number {
  const b = w.ledger;
  return b.start + b.arrived + b.plantsEaten + b.preyEaten - b.living - b.moving - b.working - b.attacking - b.building + b.unpaid - b.spoiled - b.lostAtDeath;
}

export function allOnLand(w: World): boolean {
  for (let i = 0; i < w.cap; i++) {
    const under = w.terrain[w.y[i] * w.size + w.x[i]];
    if (w.alive[i] && under !== LAND && under !== BRIDGE) return false;
  }
  return true;
}
