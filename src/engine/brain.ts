// How a creature decides. The brain turns the 13 senses into 6 outputs:
// five drives (how much it wants to go toward or away from something) and the work switch.
//
// The brain is a small neural network: 13 inputs, 12 hidden neurons, 6 outputs. Its 246 numbers ("weights")
// are the creature's whole character. A child gets its parent's weights with small random changes,
// and nothing else ever changes them: a network does not learn during its life.

import { BLANK, GRAZER, INSTINCT_START, PERSON, PREDATOR, RULES, RULES_DRIVES, SPECIES } from './config.ts';
import { rand, randTri } from './rng.ts';
import { INPUTS, I_ENERGY, I_PLANTS, I_SOIL, I_TILLED } from './senses.ts';
import type { World } from './world.ts';

export const HIDDEN = 12;
export const OUTPUTS = 6;
// The place of each output. The first four have the same places as the four targets of senses.ts.
export const O_PLANTS = 0, O_PERSON = 1, O_GRAZER = 2, O_PREDATOR = 3, O_WANDER = 4, O_WORK = 5;

// The weights of one creature, in this order:
//   156 weights from the inputs to the hidden neurons (12 rows of 13)
//    12 biases of the hidden neurons (a bias is what a neuron gives when all its inputs are 0)
//    72 weights from the hidden neurons to the outputs (6 rows of 12)
//     6 biases of the outputs
const HIDDEN_BIAS = INPUTS * HIDDEN;
const TO_OUTPUT = HIDDEN_BIAS + HIDDEN;
const OUTPUT_BIAS = TO_OUTPUT + HIDDEN * OUTPUTS;
export const WEIGHTS = OUTPUT_BIAS + OUTPUTS;     // 246

export const INPUT_NAMES = [
  'energy', 'store', 'plants here', 'richest plants in view', 'soil here', 'field here',
  'person near', 'grazer near', 'predator near', 'own kind in view', 'season', 'season, 30 ticks on', 'skill',
];
export const OUTPUT_NAMES = ['to plants', 'to people', 'to grazers', 'to predators', 'keep walking', 'work the land'];

// Squeezes any number into -1 .. 1. Small numbers stay almost as they are, large ones come close to 1.
// Why this curve and not the usual "tanh": it needs only a division, which gives the same result on every computer.
export function squash(x: number): number {
  return x / (1 + Math.abs(x));
}

const hidden = new Float64Array(HIDDEN);    // working space

// Runs the network whose weights start at `at`. Each neuron adds up its inputs, each times its weight,
// adds its bias and squashes the sum.
export function forward(weights: Float32Array, at: number, inputs: Float64Array, out: Float64Array): void {
  for (let h = 0; h < HIDDEN; h++) {
    let sum = weights[at + HIDDEN_BIAS + h];
    const row = at + h * INPUTS;
    for (let k = 0; k < INPUTS; k++) sum += weights[row + k] * inputs[k];
    hidden[h] = squash(sum);
  }
  for (let o = 0; o < OUTPUTS; o++) {
    let sum = weights[at + OUTPUT_BIAS + o];
    const row = at + TO_OUTPUT + o * HIDDEN;
    for (let h = 0; h < HIDDEN; h++) sum += weights[row + h] * hidden[h];
    out[o] = squash(sum);
  }
}

// ---------------------------------------------------------------------------------------------- the fixed rules

// What a creature of species `self` wants with a creature of species `other`, as one of three words.
function relation(self: number, other: number): 'ownKind' | 'prey' | 'flee' | 'none' {
  if (self === other) return 'ownKind';
  if (SPECIES[self].eats.includes(other)) return 'prey';
  if (SPECIES[other].eats.includes(self)) return 'flee';
  return 'none';
}

// The drive for each pair of species, worked out once. At [self * 3 + other].
function driveTable(drives: { ownKind: number; prey: number; flee: number }): number[] {
  const table: number[] = [];
  for (const self of [PERSON, GRAZER, PREDATOR]) {
    for (const other of [PERSON, GRAZER, PREDATOR]) {
      const r = relation(self, other);
      table.push(r === 'none' ? 0 : r === 'prey' ? drives.prey * SPECIES[self].chase : drives[r]);
    }
  }
  return table;
}
const RULE_TABLE = driveTable(RULES_DRIVES);

// The 'rules' brain: fixed drives, no network, nothing evolves. It is the baseline that the networks are compared against.
export function rulesOutputs(species: number, inputs: Float64Array, out: Float64Array): void {
  const kind = SPECIES[species];
  out[O_PLANTS] = kind.eatsPlants ? RULES_DRIVES.plants : 0;
  out[O_PERSON] = RULE_TABLE[species * 3 + PERSON];
  out[O_GRAZER] = RULE_TABLE[species * 3 + GRAZER];
  out[O_PREDATOR] = RULE_TABLE[species * 3 + PREDATOR];
  // A plant eater walks on only while its own cell is almost bare. On a cell with food it stays and eats.
  const plantsHere = (inputs[I_PLANTS] + 1) / 2;
  out[O_WANDER] = !kind.eatsPlants || plantsHere < RULES_DRIVES.wanderBelow ? RULES_DRIVES.wander : 0;
  // The one fixed farming rule: a fed person on good soil keeps its cell tilled.
  const energy = (inputs[I_ENERGY] + 1) / 2, soil = (inputs[I_SOIL] + 1) / 2, tilled = (inputs[I_TILLED] + 1) / 2;
  const works = kind.canWork && energy > RULES_DRIVES.workAboveEnergy && soil > RULES_DRIVES.workAboveSoil && tilled < RULES_DRIVES.workBelowTilled;
  out[O_WORK] = works ? 1 : -1;
}

// ---------------------------------------------------------------------------------------------- the networks

// A random number from -spread to +spread.
function around(w: World, spread: number): number {
  return (2 * rand(w.rng) - 1) * spread;
}

// Gives one of the world's first creatures its brain.
export function initBrain(w: World, i: number): void {
  const at = i * WEIGHTS;
  const weights = w.weights;
  const mode = w.settings.brainMode;

  if (mode === RULES) return;       // the fixed rules use no weights

  if (mode === BLANK) {
    // Fully random: this creature knows nothing. Most of them die. The lucky ones start the evolution.
    for (let k = 0; k < WEIGHTS; k++) weights[at + k] = around(w, 1);
    return;
  }

  // 'instinct': the output biases carry basic instincts (go to food, go to prey, run from what eats you, stay near
  // your own kind). All other weights are small and random: the material that evolution works on.
  const species = w.species[i];
  const kind = SPECIES[species];
  const s = INSTINCT_START;
  const INSTINCT_TABLE = driveTable(s);
  for (let k = 0; k < TO_OUTPUT; k++) weights[at + k] = around(w, s.hiddenSpread);
  for (let k = TO_OUTPUT; k < OUTPUT_BIAS; k++) weights[at + k] = around(w, s.driveSpread);
  weights[at + OUTPUT_BIAS + O_PLANTS] = kind.eatsPlants ? s.plants : 0;
  weights[at + OUTPUT_BIAS + O_PERSON] = INSTINCT_TABLE[species * 3 + PERSON];
  weights[at + OUTPUT_BIAS + O_GRAZER] = INSTINCT_TABLE[species * 3 + GRAZER];
  weights[at + OUTPUT_BIAS + O_PREDATOR] = INSTINCT_TABLE[species * 3 + PREDATOR];
  weights[at + OUTPUT_BIAS + O_WANDER] = s.wander;
  // Farming is not an instinct. Each person starts with its own random habit of working:
  // a random bias and random weights from the hidden neurons to the work switch.
  const work = at + TO_OUTPUT + O_WORK * HIDDEN;
  for (let h = 0; h < HIDDEN; h++) weights[work + h] = around(w, s.workSpread);
  weights[at + OUTPUT_BIAS + O_WORK] = around(w, s.workSpread);
}

// The square root of 6. randTri() times this has a typical size (standard deviation) of exactly 1.
const TRI_TO_UNIT = 2.449489742783178;

// A child's brain: the parent's weights, each with a small random change. The size of the change is the mutation lever.
// This is all there is to evolution here: copies with small errors, and the copies that feed themselves have more children.
export function inheritBrain(w: World, parent: number, child: number): void {
  if (w.settings.brainMode === RULES) return;
  const from = parent * WEIGHTS, to = child * WEIGHTS;
  const size = w.settings.mutation * TRI_TO_UNIT;
  for (let k = 0; k < WEIGHTS; k++) w.weights[to + k] = w.weights[from + k] + size * randTri(w.rng);
}

// The creature's decision in this tick.
export function think(w: World, i: number, inputs: Float64Array, out: Float64Array): void {
  if (w.settings.brainMode === RULES) rulesOutputs(w.species[i], inputs, out);
  else forward(w.weights, i * WEIGHTS, inputs, out);
}
