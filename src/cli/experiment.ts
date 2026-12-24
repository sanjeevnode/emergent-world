// Runs the two worlds of a comparison ("baseline" and "changed") with the same seeds.
// Every run gets its own worker thread, so a comparison uses all the processor's cores.

import { availableParallelism } from 'node:os';
import { Worker } from 'node:worker_threads';
import type { Settings } from '../engine/config.ts';
import type { SimEvent } from '../engine/events.ts';
import type { Measurement } from '../engine/measure.ts';
import { buildArm, parseArgs } from './args.ts';
import type { CompareArgs } from './args.ts';

// cap: the most creatures that can live at once in this run. Left out: the world's normal limit.
export type Job = { seed: number; settings: Settings; events: SimEvent[]; ticks: number; cap?: number };

export type Arm = { label: 'baseline' | 'changed'; settings: Settings; events: SimEvent[] };

export type Comparison = {
  args: CompareArgs;
  arms: Arm[];                        // [baseline, changed]
  histories: Measurement[][][];       // histories[arm][seed - 1] = the records of that run
};

// Runs all jobs, a few at a time, and gives back their records in the order of the jobs.
export function runJobs(jobs: Job[], onDone?: (done: number) => void): Promise<Measurement[][]> {
  const results: Measurement[][] = new Array(jobs.length);
  const atOnce = Math.max(1, Math.min(jobs.length, availableParallelism() - 2));   // leave two cores for the rest of the computer
  let next = 0, done = 0;
  return new Promise((resolve, reject) => {
    const startOne = () => {
      if (next >= jobs.length) return;
      const index = next++;
      const worker = new Worker(new URL('./job.ts', import.meta.url), { workerData: jobs[index] });
      worker.once('error', reject);
      worker.once('message', (history: Measurement[]) => {
        results[index] = history;
        done++;
        onDone?.(done);
        if (done === jobs.length) resolve(results);
        else startOne();
      });
    };
    for (let k = 0; k < atOnce; k++) startOne();
  });
}

export async function runComparison(args: CompareArgs, onDone?: (done: number, all: number) => void): Promise<Comparison> {
  const arms: Arm[] = [
    { label: 'baseline', ...buildArm(args.base, []) },
    { label: 'changed', ...buildArm(args.base, args.changes) },
  ];
  const jobs: Job[] = [];
  for (const arm of arms) {
    for (let seed = 1; seed <= args.seeds; seed++) jobs.push({ seed, settings: arm.settings, events: arm.events, ticks: args.ticks });
  }
  const all = await runJobs(jobs, done => onDone?.(done, jobs.length));
  return { args, arms, histories: [all.slice(0, args.seeds), all.slice(args.seeds)] };
}

// The same, from the text of a command line. The checks use it, so each check reads like a command you could type.
export function experiment(commandLine: string): Promise<Comparison> {
  return runComparison(parseArgs(commandLine.trim().split(/\s+/)));
}
