// A lever change or a button press, with the tick at which it happens.
// A run is fully described by its seed, its settings and its list of events, so it can be replayed exactly.

import type { LeverName } from './config.ts';

export type SimEvent =
  | { tick: number; kind: 'set'; name: LeverName; value: number }
  | { tick: number; kind: 'drought' }
  | { tick: number; kind: 'plague' };
