// A lever change or a button press, with the tick at which it happens.
// A run is fully described by its seed, its settings and its list of events, so it can be replayed exactly.

import { FIXED, LEVERS } from './config.ts';
import type { LeverName } from './config.ts';
import type { World } from './world.ts';

export type SimEvent =
  | { tick: number; kind: 'set'; name: LeverName; value: number }
  | { tick: number; kind: 'drought' }
  | { tick: number; kind: 'plague' };

// What the page or a test hands in: the event without its tick.
export type NewEvent =
  | { kind: 'set'; name: LeverName; value: number }
  | { kind: 'drought' }
  | { kind: 'plague' };

// Books an event for the next tick that runs. Nothing changes before that tick:
// so a replay that applies the same list at the same ticks gives the same world.
export function addEvent(w: World, e: NewEvent): void {
  if (e.kind === 'set') {
    const lever = LEVERS.find(l => l.name === e.name);
    if (!lever) throw new Error(`There is no lever named "${e.name}".`);
    if (lever.applies === 'newWorld') throw new Error(`The lever "${e.name}" belongs to a new world. It cannot change in a running world.`);
  }
  w.events.push({ ...e, tick: w.tick });
}

// Applies the events whose tick has come. The first thing in every tick.
export function applyEvents(w: World): void {
  while (w.eventCursor < w.events.length && w.events[w.eventCursor].tick <= w.tick) {
    const e = w.events[w.eventCursor++];
    if (e.kind === 'set') w.settings[e.name] = e.value;
    else if (e.kind === 'drought') w.droughtUntil = w.tick + FIXED.droughtTicks;
    else w.plagueUntil = w.tick + FIXED.plagueTicks;
  }
}
