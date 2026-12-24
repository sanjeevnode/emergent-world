// One run of one world, inside a worker thread. It answers with the records of the measurements.

import { parentPort, workerData } from 'node:worker_threads';
import { runWorld } from '../engine/run.ts';
import type { Job } from './experiment.ts';

const job = workerData as Job;
const world = runWorld(job.seed, job.settings, job.events, job.ticks, job.cap);
parentPort!.postMessage(world.history);
