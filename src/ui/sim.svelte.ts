// The page's side of the simulation: which world runs, how fast, and the numbers that the panels show.

import { OUTPUTS, think } from '../engine/brain.ts';
import { doingNow } from '../engine/clock.ts';
import { FIXED, GRAZER, LEVERS, PERSON, PREDATOR, SPECIES, defaultSettings } from '../engine/config.ts';
import type { LeverName } from '../engine/config.ts';
import { addEvent } from '../engine/events.ts';
import { season } from '../engine/land.ts';
import { findVillages } from '../engine/measure.ts';
import type { Measurement } from '../engine/measure.ts';
import { makeSenses, sense } from '../engine/senses.ts';
import { stepWorld } from '../engine/step.ts';
import { createWorld } from '../engine/world.ts';
import type { World } from '../engine/world.ts';
import { thin } from './chart.ts';
import { SPEEDS, START_SPEED } from './pace.ts';

// The longest time one frame may spend on ticks, in milliseconds.
// At Max the page gives up smoothness to run more ticks: it draws about 20 pictures each second
// and spends the rest of the time on ticks.
const FRAME_MS = 12;
const FRAME_MS_MAX = 40;

// The speed is measured over the last two seconds, kept as eight quarter seconds.
const MEASURE_MS = 250;
const MEASURE_PARTS = 8;

// The charts keep at most this many records. Above it, the history keeps every second one.
const MOST_RECORDS = 4000;

// What the creature panel shows about the creature that was clicked.
export type Inspected = {
  slot: number; id: number; species: string; age: number; generation: number;
  lifespan: number;      // the age at which it dies of old age, in ticks: its own length of life times the lever "Life span"
  sick: boolean;
  energy: number; maxEnergy: number; store: number; skill: number; canWork: boolean;
  doing: string;         // what it does in the tick that runs next: "walking", "eating", ...
  busyLeft: number;      // for how many ticks after that one it is still busy with its turn. 0: then it decides again.
  settled: boolean;      // it has not moved for FIXED.settleTicks ticks
  senses: number[];      // the 13 inputs of its brain
  drives: number[];      // the 6 outputs
};

// A small paper tag that stands on the island: on the inspected creature, and (from step 5) on each village.
// slot >= 0: it follows that creature. Otherwise it stands on the cell x, y.
export type Tag = { key: string; title: string; detail: string; slot: number; x: number; y: number };

// What the panels show. Only plain values. The world itself is kept outside:
// Svelte would wrap its large arrays to watch them, and that would make every read slow.
export const sim = $state({
  seed: 7,
  playing: false,
  speed: START_SPEED,    // index into SPEEDS (pace.ts)
  tick: 0,
  year: 0,
  wet: false,            // true in the wet half of the year
  ticksPerSecond: 0,     // measured: the ticks that really ran in each of the last seconds
  behind: false,         // true when the computer cannot run as many ticks as the speed asks for
  worldVersion: 0,       // goes up by one for each new world, so the page knows it has to rebuild the island
  people: 0,
  grazers: 0,
  predators: 0,
  full: false,           // true when the world holds as many creatures as it can
  lastRecord: 0,         // tick of the newest record of the measurements. The charts redraw when it changes.
  showCharts: false,
  showControls: false,
  // The picture shows day and night (at a speed where a day is long enough to see).
  // Someone who has asked their system for less motion starts without them: at the usual speed the light would
  // change every few seconds. The switch in the group "Sky" turns them on.
  dayNight: !(typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches),
  levers: defaultSettings(),   // what the sliders show. A new world starts with these values.
  droughtLeft: 0,        // ticks until the drought ends, 0 if there is none
  plagueLeft: 0,
  inspected: null as Inspected | null,
  tags: [] as Tag[],
});

let world: World | null = null;
let owed = 0;            // ticks that are due but have not run yet. Can be a part of a tick.
let ranSince = 0;        // ticks run since the speed was last measured
let lostSince = 0;       // ticks that were due since then but were dropped, because the computer could not keep up
let measuredAt = 0;
const ranIn: number[] = [], lostIn: number[] = [], msIn: number[] = [];      // the last quarter seconds
let selectedSlot = -1;   // the creature that is being inspected ...
let selectedId = 0;      // ... and its id, to notice when it died and another creature took its slot
const senses = makeSenses();
const drives = new Float64Array(OUTPUTS);

export function getWorld(): World | null {
  return world;
}

// The records of the measurements, oldest first.
export function getHistory(): Measurement[] {
  return world ? world.history : [];
}

// Any text or number becomes a whole number that the generator accepts.
export function cleanSeed(value: unknown): number {
  const n = Math.floor(Number(value));
  return Number.isFinite(n) ? n | 0 : 0;
}

export function newWorld(seed: number): void {
  world = createWorld(cleanSeed(seed), $state.snapshot(sim.levers));
  sim.seed = world.seed;
  sim.worldVersion++;
  owed = 0;
  selectedSlot = -1;
  forgetSpeed();
  showNumbers();
}

export function play(): void { sim.playing = true; forgetSpeed(); }
export function pause(): void { sim.playing = false; forgetSpeed(); }

// Starts the measuring of the speed again. Why: a mean over two seconds would mix the old speed into the new one.
function forgetSpeed(): void {
  ranIn.length = lostIn.length = msIn.length = 0;
  ranSince = lostSince = 0;
  measuredAt = performance.now();
  sim.ticksPerSecond = 0;
  sim.behind = false;
}

export function stepOnce(): void {
  if (!world) return;
  sim.playing = false;
  stepWorld(world);
  showNumbers();
}

// Moves a lever. A lever of the running world changes it at the next tick, as an event with that tick,
// so the whole session can be replayed. A lever of the map or the start is kept for the next new world.
export function setLever(name: LeverName, value: number): void {
  sim.levers[name] = value;
  const lever = LEVERS.find(l => l.name === name);
  if (world && lever && lever.applies === 'now') addEvent(world, { kind: 'set', name, value });
}

export function resetLevers(): void {
  for (const lever of LEVERS) if (sim.levers[lever.name] !== lever.def) setLever(lever.name, lever.def);
}

export function drought(): void {
  if (world) addEvent(world, { kind: 'drought' });
}

export function plague(): void {
  if (world) addEvent(world, { kind: 'plague' });
}

// Chooses the creature to inspect. -1 closes the creature panel.
export function select(slot: number): void {
  selectedSlot = world && slot >= 0 && world.alive[slot] ? slot : -1;
  selectedId = selectedSlot >= 0 && world ? world.id[selectedSlot] : 0;
  showNumbers();
}

// The slot of the inspected creature, or -1.
export function selected(): number {
  return selectedSlot;
}

// The part of the next tick that has already passed on the screen, 0 to 1. The picture sets the sun by it.
// It keeps its value while the world stands still and when the speed changes, so the time of day never jumps.
export function tickShare(): number {
  return owed < 1 ? owed : 1;
}

export function setSpeed(i: number): void {
  sim.speed = i;
  forgetSpeed();
}

// Runs the ticks that are due. The page calls it once for each frame.
// ms: time since the last frame. The page never passes more than 100, so a tab that was hidden does not try to catch up.
// Returns the part of the next tick that has already passed (0 to 1). The picture uses it to slide creatures smoothly.
export function advance(ms: number): number {
  if (!world || !sim.playing) return 1;
  const speed = SPEEDS[sim.speed].ticksPerSecond;
  const started = performance.now();

  if (speed === Infinity) {
    while (performance.now() - started < FRAME_MS_MAX) { stepWorld(world); ranSince++; }
    return 1;
  }
  owed += ms * speed / 1000;
  while (owed >= 1 && performance.now() - started < FRAME_MS) { stepWorld(world); owed -= 1; ranSince++; }
  if (owed > 1) { lostSince += owed - 1; owed = 1; }      // the machine cannot keep up: drop the rest instead of piling it up
  return owed;
}

// Copies the numbers of the world into `sim`, a few times each second. The page calls it once for each frame.
export function refresh(now: number): void {
  if (now - measuredAt < MEASURE_MS) return;
  ranIn.push(ranSince); lostIn.push(lostSince); msIn.push(now - measuredAt);
  if (msIn.length > MEASURE_PARTS) { ranIn.shift(); lostIn.shift(); msIn.shift(); }
  ranSince = lostSince = 0;
  measuredAt = now;
  const sum = (list: number[]) => list.reduce((a, b) => a + b, 0);
  const ran = sum(ranIn), lost = sum(lostIn);
  sim.ticksPerSecond = ran * 1000 / sum(msIn);
  sim.behind = lost > 0.1 * (ran + lost);
  showNumbers();
}

function showNumbers(): void {
  if (!world) return;
  sim.tick = world.tick;
  sim.year = Math.floor(world.tick / FIXED.yearLength);
  sim.wet = season(world.tick) > 0;
  sim.people = world.speciesCount[PERSON];
  sim.grazers = world.speciesCount[GRAZER];
  sim.predators = world.speciesCount[PREDATOR];
  sim.full = world.full;
  sim.droughtLeft = Math.max(0, world.droughtUntil - world.tick);
  sim.plagueLeft = Math.max(0, world.plagueUntil - world.tick);
  thin(world.history, MOST_RECORDS);
  const records = world.history;
  sim.lastRecord = records.length > 0 ? records[records.length - 1].tick : 0;
  showVillages(world);
  showInspected(world);
}

// How many tags of villages are shown at most: the largest villages.
const MOST_VILLAGE_TAGS = 12;

// The map is cut into squares of this many cells. A village is named after its square, and one square shows one tag.
const VILLAGE_SQUARE = 8;

// A village gets its name from its place on the map, like a square on a paper map: column letter, row number.
function villageName(x: number, y: number): string {
  return String.fromCharCode(65 + Math.floor(x / VILLAGE_SQUARE)) + (Math.floor(y / VILLAGE_SQUARE) + 1);
}

// Puts a tag on each of the largest villages. A village is a measurement (see findVillages), not a thing in the rules.
function showVillages(w: World): void {
  const tags: Tag[] = [];
  const used = new Set<string>();
  for (const village of findVillages(w)) {
    // villages that lie close together share one tag: the larger one comes first and keeps it
    const key = 'village-' + villageName(village.x, village.y);
    if (used.has(key)) continue;
    used.add(key);
    tags.push({ key, title: 'Village ' + villageName(village.x, village.y), detail: village.size + ' people', slot: -1, x: village.x, y: village.y });
    if (tags.length === MOST_VILLAGE_TAGS) break;
  }
  sim.tags = [...tags, ...sim.tags.filter(tag => tag.key === 'creature')];
}

// The words of the page for what a creature is doing (engine/clock.ts).
const DOING = {
  waiting: 'standing', walking: 'walking', hurrying: 'walking in a hurry', working: 'working the land', building: 'building a bridge',
  eating: 'eating', attacking: 'attacking', resting: 'resting',
};

// Reads the inspected creature. sense() and think() only read the world, so this changes nothing in the run.
// (A creature that is busy does not look around. The panel still shows what it would sense and want now.)
function showInspected(w: World): void {
  const i = selectedSlot;
  if (i < 0 || !w.alive[i] || w.id[i] !== selectedId) {
    // nobody is selected, or the creature died
    selectedSlot = -1;
    sim.inspected = null;
    sim.tags = sim.tags.filter(tag => tag.key !== 'creature');
    return;
  }
  const kind = SPECIES[w.species[i]];
  sense(w, i, senses);
  think(w, i, senses.inputs, drives);
  const now = doingNow(w, i);
  const doing = DOING[now.what];
  const settled = w.still[i] >= FIXED.settleTicks;
  sim.inspected = {
    slot: i, id: w.id[i], species: kind.name, age: w.age[i], generation: w.generation[i],
    lifespan: w.lifespan[i] * w.settings.lifeSpan,
    sick: w.sick[i] === 1,
    energy: w.energy[i], maxEnergy: kind.maxEnergy, store: w.store[i], skill: w.skill[i], canWork: kind.canWork,
    doing, busyLeft: now.left, settled,
    senses: Array.from(senses.inputs),
    drives: Array.from(drives),
  };
  const tag: Tag = { key: 'creature', title: kind.name, detail: w.sick[i] ? doing + ', sick' : doing, slot: i, x: 0, y: 0 };
  sim.tags = [...sim.tags.filter(t => t.key !== 'creature'), tag];
}
