// The clock of one creature.
//
// A creature does not act in every tick. It decides, and what it decided takes some ticks: that is its turn.
// A turn is up to three things in a row:
//   1. a walk, or work on the land, or the building of a bridge
//   2. a meal of the plants on the cell where it then stands
//   3. an attack on a creature next to it, and if that kills, a meal of the kill
// The turn is as long as its parts together (the lengths are in SPECIES and FIXED, in ticks).
// The network also chooses a pace. In a hurry the walk goes twice as far in the same ticks, and costs twice.
// Or the whole turn is a rest: some ticks of sleep at half the cost of living, and nothing else.
// Everything happens in the first tick of the turn. For the rest of it the creature is busy: it does not look around
// and does not decide. It only lives: it pays for living, and it gets older. Then it decides again.
//
// Why: the owner asked for it on 2026-12-25. Before, everybody acted once in every tick, so everybody moved at the same
// moment. Now each kind lives at its own pace, and each creature in its own rhythm.
//
// The world keeps three small numbers for each creature: `busy` (ticks that its turn still lasts after the one that runs),
// `span` (how long the whole turn is) and `act` (what the turn is made of, as the marks below).

import { FIXED, SPECIES } from './config.ts';
import type { World } from './world.ts';

// The parts a turn can have. `act` is the sum of the marks of its parts.
export const A_WALK = 1, A_WORK = 2, A_BUILD = 4, A_EAT = 8, A_ATTACK = 16, A_KILL = 32;
// Two marks for the pace that the network chose (the output "hurry or rest", see takeTurn in turn.ts).
// A_HURRY goes with A_WALK: the walk went twice as far in the same ticks. A_REST stands alone: the turn is a rest
// of FIXED.restTicks ticks, and nothing else.
export const A_HURRY = 64, A_REST = 128;

// How many ticks a meal of this many plants takes: one tick for each bite. A bite that was begun counts as a whole one.
// (The engine may not use Math.ceil. Rounding up is the same as rounding the negative number down.)
export function mealTicks(bite: number, plants: number): number {
  return plants > 0 ? -Math.floor(-plants / bite) : 0;
}

export type Doing = 'waiting' | 'walking' | 'hurrying' | 'working' | 'building' | 'eating' | 'attacking' | 'resting';

// What creature i is doing now, and for how many ticks more it is busy after the tick that runs next.
// Only the page asks this. The rules never do: they only count `busy` down.
export function doingNow(w: World, i: number): { what: Doing; left: number } {
  const act = w.act[i], left = w.busy[i];
  if (act === 0) return { what: 'waiting', left };
  if ((act & A_REST) !== 0) return { what: 'resting', left };
  const kind = SPECIES[w.species[i]];
  const over = w.span[i] - 1 - left;                 // the ticks of this turn that are over

  let until = 0;
  if ((act & A_WALK) !== 0) { until += kind.walkTicks; if (over < until) return { what: (act & A_HURRY) !== 0 ? 'hurrying' : 'walking', left }; }
  if ((act & A_WORK) !== 0) { until += kind.workTicks; if (over < until) return { what: 'working', left }; }
  if ((act & A_BUILD) !== 0) { until += FIXED.bridgeTicks; if (over < until) return { what: 'building', left }; }
  // The meal of plants is what lies between the first part and the attack.
  const hunt = ((act & A_ATTACK) !== 0 ? FIXED.attackTicks : 0) + ((act & A_KILL) !== 0 ? kind.eatTicks : 0);
  const mealEnds = w.span[i] - hunt;
  if (over < mealEnds) return { what: 'eating', left };
  if (over < mealEnds + FIXED.attackTicks) return { what: 'attacking', left };
  return { what: 'eating', left };                   // it eats what it killed
}

// How much of its walk creature i has done, 0 to 1. alpha: the part of the next tick that has passed on the screen.
// The cell of a creature changes in the first tick of its walk. The picture slides it there over all the ticks of the walk.
export function walkDone(w: World, i: number, alpha: number): number {
  if ((w.act[i] & A_WALK) === 0) return 1;
  const ticks = SPECIES[w.species[i]].walkTicks;
  const over = w.span[i] - 1 - w.busy[i] + alpha;
  return over < ticks ? over / ticks : 1;
}
