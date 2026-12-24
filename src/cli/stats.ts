// Small statistics for the compare command.

import { MEASURE_KEYS } from '../engine/measure.ts';
import type { Measurement } from '../engine/measure.ts';

export function mean(values: number[]): number {
  if (values.length === 0) return 0;
  let sum = 0;
  for (const v of values) sum += v;
  return sum / values.length;
}

// How far the values lie from their mean, typically (the standard deviation).
// Between seeds, it says how much of a difference is just luck.
export function spread(values: number[]): number {
  if (values.length < 2) return 0;
  const m = mean(values);
  let squares = 0;
  for (const v of values) squares += (v - m) * (v - m);
  return Math.sqrt(squares / (values.length - 1));
}

// One run in one line: the mean of each measurement over the last `last` ticks of a run of `ticks` ticks.
export function summarise(history: Measurement[], ticks: number, last: number): Measurement {
  const recent = history.filter(m => m.tick > ticks - last);
  const out = {} as Measurement;
  for (const key of MEASURE_KEYS) out[key] = mean(recent.map(m => m[key]));
  return out;
}
