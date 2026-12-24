# Emergent World Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build version 1 of Emergent World: a browser world simulator where people, grazers and predators decide with small evolving neural networks, and the user changes the world's conditions and sees what happens to the society.

**Architecture:** A pure TypeScript engine in `src/engine/` holds the whole world in typed arrays and advances it one tick at a time from one seeded random generator. It never touches the page, so the same files run in the browser, in Vitest and directly in Node for the compare command. The page in `src/ui/` is Svelte 5: a three.js island that draws the engine's state, plus paper panels for levers, charts and the creature inspector.

**Tech Stack:** TypeScript 5.9, Svelte 5, Vite 8, Vitest 4, three.js 0.188, Node 26 (runs `.ts` files directly).

**Spec:** `docs/superpowers/specs/2026-12-24-emergent-world-design.md`. Section numbers below ("spec 7") point into it. The spec has every rule and every starting value. This plan has the decisions the spec leaves open: files, names, signatures, tests.

**Execution:** inline in the session that wrote this plan. The user said "I want you to build. I will understand later", so there is no review stop between tasks. Each task ends with a commit, as spec 5 says.

## Global Constraints

- Versions: `svelte ^5.63.0`, `vite ^8.4.5`, `@sveltejs/vite-plugin-svelte ^7.4.0`, `typescript ^5.9.3`, `svelte-check ^4.8.2`, `vitest ^4.1.12`, `three ^0.188.0`, `@types/three ^0.188.0`, `@types/node ^26`, `@fontsource-variable/bricolage-grotesque ^5.3.2`, `@fontsource-variable/instrument-sans ^5.3.1`. No other package.
- `src/engine/` and `src/cli/` import nothing from `src/ui/`, use no DOM, and use no package (the CLI may use Node's built-in modules). `tsconfig.engine.json` checks them without the DOM library.
- Node runs the engine without a build step: only erasable type syntax (`erasableSyntaxOnly`), no `enum`, no `namespace`, every relative import ends in `.ts`, type imports use `import type`.
- Same seed, settings and events give the same run. `Math.random` is never used. The engine uses only `+ - * /`, comparisons, whole-number operations, `Math.abs`, `Math.min`, `Math.max`, `Math.floor` and `Math.imul`. No `Math.sin`, `Math.exp`, `Math.tanh`, `Math.sqrt`, `Math.pow`.
- Distance in the engine is always the larger of the two cell differences (a creature "1 cell away" can be diagonal).
- Each number of a rule has a name and lives in `src/engine/config.ts`. Each rule is one small function with a comment that says why the rule exists. Plain loops.
- No rule names an outcome (spec 4). Tuning changes numbers, never rules.
- At most 20,000 creatures alive. At the limit no births happen and the page shows a warning.
- Every picture on the island shows simulated state (table in spec 13). Nothing is copied from `docs/Kudos Garden/`: it is a style reference only and stays out of git.
- UI look: white paper, ink `#2b2a27`, sharp corners everywhere (`border-radius: 0`), panels of 95% white with a soft shadow, titles in Bricolage Grotesque, text in Instrument Sans.
- Local git repository in `projects/emergent-world`. One commit after each task. Nothing is pushed. Commit messages end with `Co-Authored-By: Claude Fable 5.2 <noreply@anthropic.com>`.
- A "done when" check that misses its target: change numbers only, at most 5 rounds, then write the measured number into `results/CHECKS.md` and go on (spec 14).

## Review Focus

Inputs the spec implies but does not spell out. Each has a test in the task named.

1. All people die. Every measurement stays a number (0, never `NaN`), the charts and the CSV keep working. Test in Task 2.
2. The creature limit is reached. Births stop, nothing writes outside the arrays, `world.full` is true. Test in Task 2.
3. A lever at its lowest value: `rain 0`, `storeCap 0`, `startPeople 0`, `mutation 0`. No division by zero, no `NaN` in senses. Tests in Tasks 3 and 4.
4. A map with almost no land (`size 64`, `water 0.5`, `mountains 0.3`) and more start creatures than land cells. `createWorld` ends, places creatures on land only, and never loops forever. Test in Task 2.
5. A wrong argument to the compare command (unknown lever, value outside the lever's range, text for a number). It prints which argument is wrong and exits with code 1. It never runs silently with the default. Test in Task 3.
6. The browser tab was hidden for minutes. On return the page does at most one frame's worth of ticks, it does not try to catch up. Checked by hand in Task 2 (the loop takes the time step from a clamped clock).

---

## File map

```
package.json  tsconfig.json  tsconfig.engine.json  vite.config.ts  index.html  .gitignore  .gitattributes  README.md
src/engine/
  rng.ts        the seeded random generator
  config.ts     species table, fixed numbers, lever table, Settings
  map.ts        terrain, elevation and fertility from the seed
  world.ts      the World type, createWorld
  land.ts       season, rain, plant growth, soil, fields
  creatures.ts  add, remove and move a creature; the per-cell lists
  senses.ts     what one creature senses (13 inputs) and its 4 targets
  brain.ts      the network, the three brain modes, inheritance
  turn.ts       one creature's turn: work or move, eat, hunt, pay, learn, die or split
  step.ts       one tick of the whole world
  events.ts     lever changes and buttons as events with a tick
  measure.ts    the measurements, villages, Gini index, collapses
  hash.ts       one short text that stands for the whole state
  run.ts        run a world for N ticks without a page
src/cli/
  args.ts       reads the compare command's arguments
  stats.ts      mean and spread
  job.ts        one run inside a worker thread
  compare.ts    the compare command
  checks.ts     the "done when" checks of spec 14, writes results/CHECKS.md
  bench.ts      ticks each second with 3,000 creatures
src/ui/
  main.ts  App.svelte  app.css
  sim.svelte.ts          the page's state and the tick loop
  chart.ts               draws one line chart on a 2D canvas
  view/palette.ts        the colours of the island
  view/models.ts         the low-poly shapes (tree, bush, rock, crop, hut, person, grazer, predator)
  view/terrain.ts        ground, water, the island's cut sides
  view/props.ts          plants, rocks, beds, crops, huts (instanced)
  view/critters.ts       people and animals (instanced)
  view/island.ts         renderer, sun, camera, drag and zoom, picking
  panels/TitleCard.svelte  Counts.svelte  Dock.svelte  ZoomCard.svelte  Levers.svelte  Inspector.svelte  Charts.svelte  Tags.svelte
tests/          one file per engine and cli file
results/        CSV files of runs (not in git) and CHECKS.md (in git)
docs/UNDERSTANDING.md
```

Shared names used by every task:

```ts
// config.ts
export const PERSON = 0, GRAZER = 1, PREDATOR = 2;      // species ids, also the row in SPECIES
export const WATER = 0, LAND = 1, MOUNTAIN = 2;         // terrain ids
export const STARVED = 0, OLD = 1, SICK = 2, KILLED = 3; // death causes
export const INSTINCT = 0, BLANK = 1, RULES = 2;        // values of the brainMode lever
```

---

### Task 1: Setup, random generator, map, land, the island page (spec 15 step 1)

**Files:**
- Create: the eight root files, `src/engine/{rng,config,map,world,land,step}.ts`, `src/ui/{main.ts,App.svelte,app.css,sim.svelte.ts}`, `src/ui/view/{palette,models,terrain,props,island}.ts`, `src/ui/panels/{TitleCard,Dock,ZoomCard}.svelte`
- Test: `tests/{rng,map,land}.test.ts`

**Interfaces:**
- Produces:

```ts
// rng.ts: the generator is its 4 numbers of state, so it can be copied and hashed
export type Rng = Int32Array;
export function makeRng(seed: number): Rng;
export function rand(r: Rng): number;               // 0 <= x < 1
export function randInt(r: Rng, n: number): number; // 0 .. n-1
export function randTri(r: Rng): number;            // -1 .. 1, most often near 0 (two draws)

// config.ts
export type Species = { name: string; eatsPlants: boolean; eats: number[]; vision: number; steps: number;
  costTick: number; costStep: number; bite: number; maxEnergy: number; birthAt: number; maxAge: number;
  attack: number; defence: number; teamwork: number; canWork: boolean; startEnergy: number };
export const SPECIES: Species[];                    // the table of spec 8, rows PERSON, GRAZER, PREDATOR
export const FIXED: { plantCap: 20; yearLength: 120; tilledFade: 0.01; workGain: 0.25; workCost: 0.5;
  attackCost: 0.5; meatShare: 0.6; hungryBelow: 0.9; storeDrag: 50; ideaStep: 0.1; crowdFree: 10; crowdReach: 2;
  settleTicks: 20; villageMin: 8; villageReach: 2; maxCreatures: 20000; lifespanSpread: 0.2;
  droughtFactor: 0.2; droughtTicks: 300; plagueFactor: 20; plagueTicks: 100; measureEvery: 10;
  collapseDrop: 0.4; collapseWindow: 300; fertileReach: 10; minSoil: 0.05 };
export type LeverName = 'size' | 'water' | 'mountains' | 'rain' | 'seasonStrength' | 'regrow' | 'farmGain'
  | 'soilWear' | 'soilRecover' | 'storeCap' | 'spoilage' | 'ideaChance' | 'teachLoss' | 'copyChance'
  | 'skillGain' | 'disease' | 'mutation' | 'huntPeople' | 'brainMode' | 'startPeople' | 'startGrazers' | 'startPredators';
export type Lever = { name: LeverName; label: string; hint: string; group: 'Map' | 'Climate' | 'Land' | 'People' | 'Life' | 'Start';
  min: number; max: number; step: number; def: number; applies: 'now' | 'newWorld'; choices?: string[] };
export const LEVERS: Lever[];
export type Settings = Record<LeverName, number>;
export function defaultSettings(): Settings;

// map.ts
export type GameMap = { size: number; terrain: Uint8Array; elevation: Float64Array; fertility: Float64Array };
export function makeMap(seed: number, size: number, water: number, mountains: number): GameMap;

// world.ts (Task 2 adds the creature arrays)
export type World = { seed: number; settings: Settings; rng: Rng; tick: number; size: number;
  terrain: Uint8Array; elevation: Float64Array; fertility: Float64Array;
  soil: Float64Array; plants: Float64Array; tilled: Float64Array; fieldSkill: Float64Array;
  droughtUntil: number; plagueUntil: number /* ... */ };
export function createWorld(seed: number, settings: Settings): World;

// land.ts
export function season(tick: number): number;        // triangle wave: -1 at tick 0, +1 at half a year
export function rainNow(w: World): number;
export function growLand(w: World): void;            // plants, soil and tilled of every land cell, one tick

// step.ts
export function stepWorld(w: World): void;           // Task 1: growLand and tick + 1
```

- `water` and `mountains` are shares of the map: `water 0.2` means the lowest 20% of the cells are water, `mountains 0.08` means the highest 8% are mountain. Defaults: `size 128`, `water 0.2`, `mountains 0.08`.
- Elevation: value noise on a grid, 4 layers, smooth step `t*t*(3-2*t)`, no trigonometry. Fertility: `0.2 + 0.6 * max(0, 1 - d / fertileReach) + 0.2 * noise`, where `d` is the distance to the nearest water cell. 0 on water and mountain.
- Start values of the cells: `soil 1`, `tilled 0`, `fieldSkill 0`, `plants = plantCap * fertility * 0.5`.

- [ ] **Step 1: Project files.** `package.json` scripts: `dev: vite`, `build: vite build`, `preview: vite preview`, `check: svelte-check --tsconfig ./tsconfig.json && tsc -p tsconfig.engine.json`, `test: vitest run`, `compare: node src/cli/compare.ts`, `checks: node src/cli/checks.ts`, `bench: node src/cli/bench.ts`. `tsconfig.json` as in Airtone plus `allowImportingTsExtensions` and `erasableSyntaxOnly`. `tsconfig.engine.json` extends it with `lib: ["ES2023"]`, `types: ["node"]`, `include: ["src/engine", "src/cli"]`. `.gitignore`: `node_modules`, `dist`, `*.local`, `results/*.csv`, `results/*.json`, `docs/Kudos Garden/`. Run `git init`, `npm install`.

- [ ] **Step 2: Write the failing tests**

```ts
// tests/rng.test.ts
test('same seed, same numbers')        // 1000 draws of makeRng(7) twice are equal; makeRng(8) differs
test('numbers stay in range')          // 100,000 draws: 0 <= x < 1, mean within 0.5 +- 0.01; randInt(r, 8) in 0..7; -1 <= randTri <= 1
// tests/map.test.ts
test('water and mountain shares')      // makeMap(7,128,0.2,0.08): water share within 0.2 +- 0.01, mountain share within 0.08 +- 0.01
test('fertility is higher near water') // mean fertility of land next to water > mean fertility of land 10 or more cells away; 0 on water and mountain; all in 0..1
test('the map comes from the seed')    // same seed: equal arrays; seed 8: different terrain
// tests/land.test.ts
test('season is a triangle wave')      // season(0) = -1, season(30) = 0, season(60) = 1, season(90) = 0, season(120) = -1
test('rain follows the formula')       // rain 1, seasonStrength 0.5, tick 60: 1.5; tick 0: 0.5; droughtUntil in the future: times 0.2; never below 0
test('wild plants grow slowly')        // fertility 0.5, soil 1, tilled 0, seasonStrength 0: plants + 0.025 each tick, never above 20, water stays 0
test('a worked field grows 41 times faster') // fertility 1, soil 1, tilled 1: + 2.05; with fieldSkill 1: + 4.05
test('worked soil settles near 0.75')  // tilled held at 1 for 5000 ticks: soil within 0.75 +- 0.01; with soilWear 0.002: soil = 0.05
test('a field fades without work')     // tilled 1 -> 0.99 after one tick
```

- [ ] **Step 3: Run `npx vitest run`.** Expected: every test fails because the files do not exist.
- [ ] **Step 4: Implement `rng.ts`, `config.ts`, `map.ts`, `world.ts`, `land.ts`, `step.ts`** to the signatures above. Generator: sfc32, seeded by mixing the seed with splitmix32.
- [ ] **Step 5: Run `npx vitest run` and `npm run check`.** Expected: all pass, 0 errors.
- [ ] **Step 6: The island page.**

```ts
// view/island.ts
export class IslandView {
  constructor(canvas: HTMLCanvasElement);
  setWorld(w: World): void;                 // builds ground, water, sides and props for a new world
  sync(w: World, alpha: number): void;      // copies state into colours and instances; alpha = part of the current tick that has passed, 0..1
  render(): void;
  resize(): void;
  zoomBy(factor: number, clientX?: number, clientY?: number): void;
  fit(): void;
  dispose(): void;
}
// view/palette.ts, a pure function so that it can be tested
export function lawnColour(plants01: number, soil: number, rain01: number, out: [number, number, number]): void;
// sim.svelte.ts
export const sim: { world: World | null; seed: number; playing: boolean; speed: number; tick: number; year: number; ticksPerSecond: number };
export function newWorld(seed: number): void; export function play(): void; export function pause(): void;
export function stepOnce(): void; export function setSpeed(i: number): void;
export const SPEEDS: { label: string; ticksPerSecond: number }[];   // slow 3, normal 12, fast 60, max Infinity
```

  Camera: orthographic, turned 45 degrees, tilted 33 degrees down, drag to move, wheel to zoom at the pointer. Light: one warm sun with a soft shadow map (2048), plus sky light with a violet tone so that shadows are cool. Ground: one mesh of `size + 1` by `size + 1` corners, heights from `elevation` (land almost flat, mountains high, lake beds below a flat water sheet), colours from `lawnColour`. Sides: four walls from the ground edge down to a flat base. Trees and bushes: on the land cells where `hash(x, y, seed) % 12 == 0`, scaled by `plants / plantCap` of their cell. Rocks on mountain cells. The loop runs ticks from a clock that never counts more than 100 ms for one frame. If WebGL is missing, the page shows one sentence instead of the island.

- [ ] **Step 7: Check in the browser.** `npm run dev`, open the page: the island shows, drag and zoom work, play makes the lawn change with the seasons, pause stops it, a new seed gives a new island, the console has no errors. Take a screenshot.
- [ ] **Step 8: Commit** `step 1: setup, random generator, map, land, island page`.

### Task 2: People in `rules` mode, measurements, charts (spec 15 step 2)

**Files:**
- Create: `src/engine/{creatures,senses,brain,turn,measure,hash,run,events}.ts`, `src/cli/bench.ts`, `src/ui/chart.ts`, `src/ui/view/critters.ts`, `src/ui/panels/{Counts,Charts}.svelte`
- Modify: `src/engine/{world,step}.ts`, `src/ui/{sim.svelte.ts,App.svelte}`, `src/ui/view/island.ts`
- Test: `tests/{creatures,turn,measure,determinism,ledger}.test.ts`

**Interfaces:**
- Consumes: everything of Task 1.
- Produces:

```ts
// world.ts: creature slots, one array per value
export type World = { /* Task 1 fields */ cap: number; count: number; full: boolean; nextId: number;
  alive: Uint8Array; species: Uint8Array; x: Int16Array; y: Int16Array; id: Int32Array;
  energy: Float64Array; store: Float64Array; skill: Float64Array;
  age: Int32Array; lifespan: Int32Array; generation: Int32Array;
  headX: Int8Array; headY: Int8Array;      // the way it is going (for the wander drive)
  movedX: Int8Array; movedY: Int8Array;    // its move in the last tick (the page slides the picture along it)
  still: Int32Array;                       // ticks since it last moved
  worked: Uint8Array;                      // 1 if it worked the land in the last tick
  cellHead: Int32Array; nextInCell: Int32Array; prevInCell: Int32Array;   // the creatures of each cell, as a chain
  free: Int32Array; freeCount: number; order: Int32Array;
  weights: Float32Array;                   // cap * WEIGHTS, used from Task 4
  speciesCount: Int32Array;                // living creatures of each species
  ledger: Ledger; tally: Tally; history: Measurement[]; peopleLog: number[]; collapses: number; collapseQuietUntil: number };
export type Ledger = { start: number; plantsEaten: number; preyEaten: number; living: number; moving: number;
  working: number; attacking: number; spoiled: number; lostAtDeath: number };
export type Tally = { births: Int32Array /* 3 */; deaths: Int32Array /* 3 species * 4 causes */; workTicks: number; personTicks: number };
export function createWorld(seed: number, settings: Settings, cap?: number): World;   // cap defaults to FIXED.maxCreatures

// creatures.ts
export function walkable(w: World, x: number, y: number): boolean;
export function spawn(w: World, species: number, x: number, y: number, energy: number): number;  // the slot, or -1 when the world is full
export function remove(w: World, i: number, cause: number): void;   // counts the death and what it carried
export function moveTo(w: World, i: number, x: number, y: number): void;

// senses.ts
export const INPUTS = 13;
export const T_PLANTS = 0, T_PERSON = 1, T_GRAZER = 2, T_PREDATOR = 3;
export type Senses = { inputs: Float64Array; has: Uint8Array; targetX: Int16Array; targetY: Int16Array;
  near: Int32Array;        // slot of the nearest creature of each species, -1 if none
  crowd: number;           // own kind within FIXED.crowdReach cells
  bestSkill: number };     // highest skill among the people in view
export function makeSenses(): Senses;
export function sense(w: World, i: number, s: Senses): void;        // reads only; never draws a random number

// brain.ts (Task 2: the fixed rules only)
export const OUTPUTS = 6;
export const O_PLANTS = 0, O_PERSON = 1, O_GRAZER = 2, O_PREDATOR = 3, O_WANDER = 4, O_WORK = 5;
export function think(w: World, i: number, inputs: Float64Array, out: Float64Array): void;
export function rulesOutputs(species: number, inputs: Float64Array, out: Float64Array): void;

// turn.ts
export function takeTurn(w: World, i: number, s: Senses, out: Float64Array): void;
// measure.ts
export type Measurement = { tick: number; people: number; grazers: number; predators: number;
  birthsPeople: number; birthsGrazers: number; birthsPredators: number;
  starved: number; old: number; sick: number; killed: number;        // people, since the last record
  deathsGrazers: number; deathsPredators: number;
  villages: number; largestVillage: number; settledShare: number; workShare: number;
  meanSkill: number; maxSkill: number; meanWealth: number; gini: number; tilledCells: number; rain: number; collapses: number };
export const MEASURE_KEYS: (keyof Measurement)[];
export function measure(w: World): Measurement;
export function gini(values: Float64Array, n: number): number;
// hash.ts
export function stateHash(w: World): string;
// events.ts (Task 2: the type only. Task 3: the functions.)
export type SimEvent = { tick: number; kind: 'set'; name: LeverName; value: number } | { tick: number; kind: 'drought' } | { tick: number; kind: 'plague' };
// run.ts
export function runWorld(seed: number, settings: Settings, events: SimEvent[], ticks: number, cap?: number): World;
```

- The fixed rules of `rules` mode: plant drive +1, drive to own kind +0.2, drive to what it eats +0.8, drive away from what eats it -1, wander +0.3. The farming rule comes in Task 5.
- Movement (spec 9): each drive is an arrow to its target whose longer side has the length of the output. The creature adds the arrows and takes the walkable neighbour cell that fits the sum best. It stays if the sum is shorter than 0.05 or if no walkable cell lies in the direction of the sum. A creature that wanted to move and could not gets a new random heading.
- Start: creatures stand on random land cells with `startEnergy` (60% of the maximum), a random age in the first half of their lifespan, skill 0, store 0. If there are fewer land cells than creatures, cells are shared. If there is no land, no creature is placed.
- `stepWorld` order: events of this tick, `growLand`, the living creatures in a new random order (`sense`, `think`, `takeTurn`), then `measure` every 10 ticks. A creature born in this tick acts from the next tick.

- [ ] **Step 1: Write the failing tests**

```ts
// tests/creatures.test.ts
test('each cell knows its creatures')      // after 500 random spawn, moveTo and remove calls, walking the chains finds exactly the living creatures, each on its own cell
test('a full world refuses births')        // createWorld(seed, settings, 50): spawn returns -1 at 50 alive, full is true, 2000 ticks run without an error
test('a map with no room still starts')    // size 64, water 0.5, mountains 0.3, startPeople 5000: createWorld returns, every creature stands on land
// tests/turn.test.ts
test('a person eats up to its bite')       // energy 50, 10 plants: energy 54 minus costs, cell 6
test('surplus goes to the store')          // energy 99, store 0, 10 plants: energy 100, store 3 (before costs)
test('a full store takes no more')         // energy 100, store 199: takes 1 plant
test('the store spoils')                   // store 100, spoilage 0.002: loses 0.2
test('a store makes steps dearer')         // store 50: one step costs 0.6
test('a rich family splits')               // energy 100, store 60: two people, each with half; child generation + 1, on the same or a neighbour land cell
test('no energy, no life')                 // energy 0.5 on a bare cell: removed, cause STARVED
test('old age')                            // age above lifespan: removed, cause OLD; lifespans lie within maxAge * 0.8 .. 1.2
test('it walks to the richest cell')       // plant drive +1, richest cell east: movedX = 1; water in the way: another walkable cell or it stays
// tests/measure.test.ts
test('gini')                               // [1,1,1,1] = 0; [0,0,0,4] = 0.75; no values = 0
test('an empty world measures zeros')      // startPeople 0: every field of measure(w) is a finite number
test('a collapse is counted once')         // people 100 -> 55 within 300 ticks: collapses = 1, and still 1 ten ticks later
// tests/determinism.test.ts
test('same seed, same state at tick 2000') // two runWorld(7, defaults, [], 2000) have equal stateHash; seed 8 differs
// tests/ledger.test.ts
test('no energy from nothing')             // after 2000 ticks: sum of energy + store of the living = start + plantsEaten + preyEaten - living - moving - working - attacking - spoiled - lostAtDeath, within 1e-6 of the total
test('plants eaten leave the cells')       // the plants of all cells fall by exactly what one eating person took
```

- [ ] **Step 2: Run `npx vitest run`.** Expected: the new tests fail.
- [ ] **Step 3: Implement** the engine files to the signatures above.
- [ ] **Step 4: Run `npx vitest run` and `npm run check`.** Expected: all pass.
- [ ] **Step 5: `src/cli/bench.ts`.** Builds a world with 3,000 people, runs 300 ticks, prints ticks each second. Run `npm run bench`. Write the number into `results/CHECKS.md` under check 11 (Node). If it is below 60, profile with `node --cpu-prof` before any change.
- [ ] **Step 6: The page.** `critters.ts`: one instanced mesh for each species, placed at cell + a small fixed offset from the creature's id, slid along `movedX, movedY` by `alpha`, turned to its heading. `Counts.svelte`: a chip for each species with its count. `chart.ts`: `drawChart(canvas, series: { values: number[]; colour: string }[], label: string): void`. `Charts.svelte`: six charts (creatures of each kind, villages, settled share, skill, rich-poor gap, rain) from `sim.history`, which halves its resolution above 4,000 records. The page warns when `world.full` is true.
- [ ] **Step 7: Check in the browser.** People walk, eat the lawn pale, multiply and die. The charts move. After hiding the tab for a minute, the tick count has not jumped. Screenshot.
- [ ] **Step 8: Commit** `step 2: people in rules mode, measurements, charts`.

### Task 3: Lever panel, events, compare command (spec 15 step 3)

**Files:**
- Create: `src/cli/{args,stats,job,compare,checks}.ts`, `src/ui/panels/Levers.svelte`
- Modify: `src/engine/{events,world,step,run}.ts`, `src/ui/{sim.svelte.ts,App.svelte}`, `src/ui/panels/Dock.svelte`
- Test: `tests/{config,events,args,stats}.test.ts`

**Interfaces:**
- Produces:

```ts
// events.ts (SimEvent is from Task 2)
export function addEvent(w: World, e: { kind: 'set'; name: LeverName; value: number } | { kind: 'drought' } | { kind: 'plague' }): void;  // at w.tick, the next tick that runs
export function applyEvents(w: World): void;       // called first in stepWorld
// World gets: events: SimEvent[] (the whole list of the run, in tick order) and eventCursor: number
// args.ts
export type CompareArgs = { changes: SimEvent[]; base: SimEvent[]; seeds: number; ticks: number; last: number; name: string };
export function parseArgs(argv: string[]): CompareArgs;        // throws an Error that names the wrong argument
// stats.ts
export function mean(v: number[]): number; export function spread(v: number[]): number;   // spread = standard deviation between seeds
// job.ts: worker thread. workerData: { seed, settings, events, ticks }. Answers with the Measurement rows.
// sim.svelte.ts
export function setLever(name: LeverName, value: number): void;   // 'now' levers: addEvent. 'newWorld' levers: kept for the next New world
export function drought(): void; export function plague(): void;
```

- Command line: `npm run compare -- rain=0.5 --seeds 8 --ticks 10000`. `name=value` is a change in the second arm from tick 0, `name=value@2000` from tick 2000, `drought@5000` and `plague@5000` are button presses. `--base name=value,name=value` changes both arms. `--last 1000` is the window for the table. `--name text` names the files. Defaults: `--seeds 5 --ticks 10000 --last 1000`. Seeds are 1 to N.
- A change of a `newWorld` lever is allowed only at tick 0 (it changes the settings the world starts with). With `@tick` it is an error.
- The command runs every (seed, arm) in a worker thread, at most `cpus - 2` at once, prints one table (`measurement | baseline mean ± spread | changed mean ± spread`) and writes `results/<name>-<arm>-seed<N>.csv` plus `results/<name>.json` with the settings and events of both arms.
- `checks.ts`: `node src/cli/checks.ts [numbers]` runs the checks of spec 14 that exist so far and rewrites `results/CHECKS.md` with one line each: check, target, measured, pass or miss. Task 3 adds check 3. Later tasks add theirs.

- [ ] **Step 1: Write the failing tests**

```ts
// tests/config.test.ts
test('each lever has a sound row')        // names unique; min <= def <= max; defaultSettings() has every name; every group of spec 11 has a lever
test('the species table is the spec')     // people: vision 4, steps 1, costTick 1.0, costStep 0.3, bite 4, maxEnergy 100, birthAt 160, maxAge 900, attack 2, defence 3, teamwork 1.0; grazers 3, 1, 0.4, 0.1, 2, 60, 50, 500, 0, 1, 0.3; predators 6, 2, 0.8, 0.15, 0, 120, 100, 700, 3, 4, 0
// tests/events.test.ts
test('a change waits for its tick')       // set rain 0.5 at tick 100: rainNow follows 1.0 at tick 99 and 0.5 at tick 100
test('a steered run replays exactly')     // run A: addEvent rain 0.5 at 100, drought at 400, storeCap 0 at 700, to tick 2000. Run B: runWorld(seed, settings, A.events, 2000). Equal stateHash.
test('a start lever cannot change in a running world')   // addEvent set size: throws
test('levers at their lowest do no harm') // rain 0, storeCap 0, mutation 0, startPeople 0 from tick 0: 500 ticks, every measurement finite
// tests/args.test.ts
test('reads a plain comparison')          // ['rain=0.5','--seeds','8','--ticks','10000'] -> one change { set rain 0.5 at 0 }, seeds 8, ticks 10000, last 1000
test('reads a later change and buttons')  // 'rain=0.5@2000' -> tick 2000; 'drought@5000' -> { kind: 'drought', tick: 5000 }
test('reads --base')                      // '--base','brainMode=rules,startGrazers=0' -> two base changes; brainMode takes the word or the number
test('names the wrong argument')          // 'rian=0.5' throws /rian/; 'rain=9' throws /rain/ and /0.*2/; 'rain=wet' throws /rain/; 'size=64@100' throws /size/
// tests/stats.test.ts
test('mean and spread')                   // mean([2,4,6]) = 4; spread([2,4,6]) = 2; one value: spread 0; none: both 0
```

- [ ] **Step 2: Run the tests.** Expected: fail.
- [ ] **Step 3: Implement.** Then `npm test`, `npm run check`: all pass. `node src/cli/compare.ts rian=1` prints the error and exits with code 1.
- [ ] **Step 4: `Levers.svelte`.** Built from `LEVERS`: one block for each group, each lever a label, its hint, a slider (or a choice for `choices`) and its value. `newWorld` levers say "at the next New world". Buttons Drought and Plague. The Dock gets buttons that open and close the lever panel and the chart panel.
- [ ] **Step 5: Check 3.** `node src/cli/checks.ts 3`: `rules` mode, no animals, rain 1.0 against rain 0.5, 5 seeds. Target: the people count of the last 1,000 ticks is level (its spread inside each run is under 25% of its mean) and lower with rain 0.5. Tune numbers if it misses (Global Constraints).
- [ ] **Step 6: Check in the browser.** Move Rain to 0: the lawn pales and people die. Press Drought. Screenshot.
- [ ] **Step 7: Commit** `step 3: levers, events, compare command`.

### Task 4: Networks and the creature inspector (spec 15 step 4)

**Files:**
- Modify: `src/engine/{brain,creatures,turn,world}.ts`, `src/ui/{sim.svelte.ts,App.svelte}`, `src/ui/view/island.ts`
- Create: `src/ui/panels/{Inspector,Tags}.svelte`
- Test: `tests/{brain,senses}.test.ts`

**Interfaces:**
- Produces:

```ts
// brain.ts
export const HIDDEN = 12;
export const WEIGHTS = 246;     // 13*12 + 12 + 12*6 + 6
export function squash(x: number): number;                       // x / (1 + |x|)
export function forward(weights: Float32Array, at: number, inputs: Float64Array, out: Float64Array): void;
export function initBrain(w: World, i: number): void;            // by the brainMode setting
export function inheritBrain(w: World, parent: number, child: number): void;   // copy, plus mutation * randTri * 2.449 on each weight
export const INPUT_NAMES: string[]; export const OUTPUT_NAMES: string[];        // for the inspector
// island.ts
pick(clientX: number, clientY: number, w: World): number;        // slot of the creature under the pointer, or -1
toScreen(cellX: number, cellY: number, out: { x: number; y: number }): boolean;
// sim.svelte.ts
export function select(slot: number): void;    // sim.selected = { id, slot } and the inspector follows that id
```

- Weight layout for creature `i`, from `i * WEIGHTS`: 156 input-to-hidden weights (hidden neuron by input), 12 hidden biases, 72 hidden-to-output weights, 6 output biases.
- `instinct`: input-to-hidden weights and hidden biases random in ±0.5. Hidden-to-output weights random in ±0.1 for the five drives. Output biases are the instincts: plants +1.5, own kind +0.3, what it eats +1.0, what eats it -1.5, other species 0, wander +0.4. The work output of each person: bias random in ±1 and hidden-to-output weights random in ±1, so each person starts with its own random habit of working (spec 9: "farming is not an instinct").
- `blank`: every weight random in ±1.
- The inputs (spec 9), each in -1..1: `2*energy/maxEnergy - 1`, `2*store/storeCap - 1` (or -1 when it cannot store), `2*plants/plantCap - 1`, the same for the richest cell in view, `2*soil - 1`, `2*tilled - 1`, closeness of the nearest person, grazer and predator `(vision + 1 - distance) / vision` capped at 1 (0 if none), `2*min(1, ownKindInView/12) - 1`, `season(tick)`, `season(tick + yearLength/4)`, `2*skill/(1+skill) - 1`.

- [ ] **Step 1: Write the failing tests**

```ts
// tests/brain.test.ts
test('squash')                          // 0 -> 0, 1 -> 0.5, -3 -> -0.75
test('246 weights')                     // WEIGHTS === 246
test('a hand-made network')             // all weights 0 except: hidden[0] from input[0] = 1, output[0] from hidden[0] = 2, output bias[1] = 1. Input[0] = 1: out[0] = squash(2 * 0.5) = 0.5, out[1] = 0.5, the others 0
test('instincts point the right way')   // 200 of each species, inputs all 0: plant drive > 0 for all; grazers: predator drive < 0; predators: grazer drive > 0; people: grazer drive > 0, predator drive < 0
test('the work habit starts random')    // 200 people, inputs all 0: between 30% and 70% have work > 0
test('blank brains know nothing')       // 200 blank people: between 30% and 70% have plant drive > 0
test('a child is almost its parent')    // mutation 0.05: mean |difference| of the 246 weights between 0.02 and 0.06; mutation 0: equal
test('rules mode ignores the weights')  // brainMode RULES: think gives rulesOutputs whatever the weights are
// tests/senses.test.ts
test('it senses what is around it')     // person at the centre of a 21 by 21 land map, grazer 2 cells east, predator 3 cells north, 20 plants 4 cells south: closeness 0.75, 0.5 for vision 4; targets on those cells; inputs[3] = 1
test('nothing in view gives 0')         // alone: inputs 6, 7, 8 are 0, has[] is 0
test('it cannot see beyond its vision') // a grazer 5 cells from a person (vision 4) is not sensed
test('sensing and thinking draw no random number')   // the Rng state is equal before and after sense and think
test('no NaN at storeCap 0')            // every input finite
```

- [ ] **Step 2: Run the tests.** Expected: fail.
- [ ] **Step 3: Implement.** `npm test`, `npm run check`: all pass. The Task 2 determinism and ledger tests still pass in `instinct` mode (now the default).
- [ ] **Step 4: Inspector and tags.** A click on the island calls `pick`. `Inspector.svelte` shows species, age, generation, energy, store, skill, 13 bars for the senses and 6 bars for the drives (recomputed each frame with `sense` and `think`, which change nothing), and closes when the creature dies. `Tags.svelte` puts a tag over the selected creature.
- [ ] **Step 5: Check 4.** `node src/cli/checks.ts 4`: `blank` mode, no animals, `farmGain 0`, against `rules` with the same settings. Target: at tick 10,000 the blank people count is at least 70% of the rules count on 4 of 5 seeds.
- [ ] **Step 6: Check in the browser.** Click a person: bars move while it walks. Screenshot.
- [ ] **Step 7: Commit** `step 4: networks and the creature inspector`.

### Task 5: Working the land, soil, villages (spec 15 step 5)

**Files:**
- Modify: `src/engine/{turn,brain,measure}.ts`, `src/ui/view/{props,island}.ts`, `src/ui/panels/Tags.svelte`
- Test: `tests/{farming,villages}.test.ts`

**Interfaces:**
- Produces: `export type Village = { x: number; y: number; size: number }` and `export function findVillages(w: World): Village[]` in `measure.ts` (centre cell and number of people; used by `measure` and by the tags).
- The fixed farming rule of `rules` mode: a person works when its energy is above 50% of the maximum, the soil of its cell is above 0.3 and the cell's `tilled` is below 0.75.

- [ ] **Step 1: Write the failing tests**

```ts
// tests/farming.test.ts
test('work tills the cell')               // work switch on: tilled + 0.25, never above 1; fieldSkill = the person's skill; the person pays 0.5 more and does not move; worked = 1
test('only people work')                  // a grazer with work output +1 changes nothing
// tests/villages.test.ts
test('eight settled neighbours are a village')   // 8 people, still >= 20, in a chain with gaps of 2 cells: 1 village of size 8
test('seven are not')                     // 0 villages
test('far groups are separate villages')  // two groups of 8, 5 cells apart: 2 villages
test('wanderers do not count')            // 8 people with still < 20: 0 villages, settledShare 0
```

- [ ] **Step 2: Run, implement, run.** All tests pass.
- [ ] **Step 3: The page.** `props.ts`: a brown bed on each cell with `tilled > 0.25`, crops on it whose height follows `plants`, a hut at each settled person. `Tags.svelte`: a tag on each village with a name made from its place on the map and its size (at most 12 tags, the largest villages).
- [ ] **Step 4: Checks 5 and 6.** `node src/cli/checks.ts 5 6`. Targets as in spec 14. This is the main tuning work (spec 16).
- [ ] **Step 5: Check in the browser, screenshot, commit** `step 5: farming, soil, villages`.

### Task 6: Skill (spec 15 step 6)

**Files:** Modify `src/engine/turn.ts`. Test: `tests/skill.test.ts`.

- [ ] **Step 1: Write the failing tests**

```ts
test('an idea raises skill by 0.1')       // ideaChance 1, skill 0, one work action: skill 0.1
test('ideas get harder')                  // ideaChance 0.02, skill held at 1, 10,000 work actions: between 20 and 80 ideas (expected 50)
test('a child learns from its parent')    // parent skill 1, teachLoss 0.1: child skill 0.9
test('copying closes half the gap')       // copyChance 1, skill 0 next to skill 1: 0.5 after one tick; copyChance 0: no change; it never copies a lower skill
```

- [ ] **Step 2: Run, implement, run.** All pass.
- [ ] **Step 3: Check 7.** `node src/cli/checks.ts 7`.
- [ ] **Step 4: Commit** `step 6: skill`.

### Task 7: Grazers, predators, hunting (spec 15 step 7)

**Files:** Modify `src/engine/{turn,config}.ts`, `src/ui/view/{models,critters}.ts`. Test: `tests/hunting.test.ts`.

**Interfaces:**
- Produces: `export function hitChance(attack: number, teamA: number, friendsA: number, defence: number, teamD: number, friendsD: number): number` in `turn.ts`.
- Default start counts become 200 people, 300 grazers, 20 predators (they are 200, 0, 0 until this task).

- [ ] **Step 1: Write the failing tests**

```ts
test('the chance of a kill')              // predator alone on a lone grazer: 3 / (3 + 1) = 0.75; a person with 2 friends on a lone grazer: 6 / 7; a predator on a person with 3 friends: 3 / 15 = 0.2
test('a kill feeds the hunter')           // prey energy 40: prey removed with cause KILLED, hunter + 24 - 0.5, never above what it can hold
test('a miss still costs')                // attacker - 0.5, prey lives
test('a fed hunter does not hunt')        // energy at 95% of the maximum and no room in a store: no attack
test('it must be next to its prey')       // prey 2 cells away: no attack
test('grazers never attack')
test('the switch protects people')        // huntPeople 0: 1000 ticks with predators next to people, killed stays 0 for people
test('the books still balance')           // the ledger test of Task 2 with all three species
```

- [ ] **Step 2: Run, implement, run.** All pass.
- [ ] **Step 3: Check 9.** `node src/cli/checks.ts 9`: all three species alive at tick 10,000 on 3 of 5 seeds.
- [ ] **Step 4: Check in the browser, screenshot, commit** `step 7: grazers, predators, hunting`.

### Task 8: Disease, drought, plague (spec 15 step 8)

**Files:** Modify `src/engine/{turn,events,land}.ts`, `src/cli/checks.ts`. Test: `tests/disease.test.ts`.

**Interfaces:**
- Produces: `export function diseaseChance(disease: number, ownKindNear: number, plague: boolean): number` in `turn.ts`.

- [ ] **Step 1: Write the failing tests**

```ts
test('crowds are dangerous')              // diseaseChance(0.00001, 10, false) = 0; (0.00001, 30, false) = 0.0002; with plague: 0.004
test('a plague lasts 100 ticks')          // plague at tick 50: plagueUntil = 150; at tick 150 the chance is the normal one again
test('a drought lasts 300 ticks')         // drought at tick 50: rainNow times 0.2 from tick 50 to 349
```

- [ ] **Step 2: Run, implement, run.** All pass.
- [ ] **Step 3: Checks 8 and 10.** `node src/cli/checks.ts 8 10`. Check 10 runs each `now` lever at its lowest and highest value (3 seeds, 4,000 ticks) and lists the measurement that changed most. A lever that changes nothing is repaired or removed.
- [ ] **Step 4: Commit** `step 8: disease, drought, plague`.

### Task 9: Speed and final tuning (spec 15 step 9)

- [ ] **Step 1:** `npm run bench` again. Measure in the browser: max speed with about 3,000 creatures, read the "ticks each second" line of the title card. Target: 60 or more. Write both numbers into `results/CHECKS.md`.
- [ ] **Step 2:** `node src/cli/checks.ts` (all checks) with the final numbers. Every starting value that changed gets a comment in `config.ts` with the measured reason.
- [ ] **Step 3: Commit** `step 9: speed and final tuning`.

### Task 10: The understanding document (spec 15 step 10)

**Files:** Create `docs/UNDERSTANDING.md`. Modify `README.md`.

- [ ] **Step 1:** One section for each idea: what it is in plain English, where it is in the code (file and function), one thing to try on the page, and the measured result from `results/CHECKS.md`. A last section marks which topics of `docs/learn/TOPICS.md` the program covers and which it does not (backpropagation, PyTorch, Q-learning).
- [ ] **Step 2:** Check 12: every section names a file that exists and a function that exists in it (`grep`).
- [ ] **Step 3: Commit** `step 10: the understanding document`.
