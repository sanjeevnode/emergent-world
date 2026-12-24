// How a creature decides. The brain turns the 13 senses into 6 outputs:
// five drives (how much it wants to go toward or away from something) and the work switch.

import { GRAZER, PERSON, PREDATOR, RULES_DRIVES, SPECIES } from './config.ts';
import { I_PLANTS } from './senses.ts';
import type { World } from './world.ts';

export const OUTPUTS = 6;
// The place of each output. The first four have the same places as the four targets of senses.ts.
export const O_PLANTS = 0, O_PERSON = 1, O_GRAZER = 2, O_PREDATOR = 3, O_WANDER = 4, O_WORK = 5;

// What a creature of species `self` wants with a creature of species `other`, by the fixed rules.
function ruleDrive(self: number, other: number): number {
  if (self === other) return RULES_DRIVES.ownKind;
  if (SPECIES[self].eats.includes(other)) return RULES_DRIVES.prey;
  if (SPECIES[other].eats.includes(self)) return RULES_DRIVES.flee;
  return 0;
}

// The same as a table, worked out once: RULE_TABLE[self * 3 + other].
const RULE_TABLE: number[] = [];
for (const self of [PERSON, GRAZER, PREDATOR]) {
  for (const other of [PERSON, GRAZER, PREDATOR]) RULE_TABLE.push(ruleDrive(self, other));
}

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
  out[O_WORK] = -1;
}

export function think(w: World, i: number, inputs: Float64Array, out: Float64Array): void {
  rulesOutputs(w.species[i], inputs, out);
}
