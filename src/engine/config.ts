// Every number of the world's rules lives in this file.
// SPECIES: one row for each kind of creature. FIXED: numbers that never change during a run.
// LEVERS: numbers that you can change on the page or in the compare command.

// ---------------------------------------------------------------------------------------------- names for ids

export const PERSON = 0, GRAZER = 1, PREDATOR = 2;        // species ids. Also the row in SPECIES.
export const WATER = 0, LAND = 1, MOUNTAIN = 2;           // terrain ids
export const RIVER = 3;                                   // a cell of a river: water too, but one that a bridge can cross
export const BRIDGE = 4;                                  // a cell of a river with a bridge on it: everybody can walk over it
export const STARVED = 0, OLD = 1, SICK = 2, KILLED = 3;  // causes of death
export const INSTINCT = 0, BLANK = 1, RULES = 2;          // values of the brainMode lever

// ---------------------------------------------------------------------------------------------- species

export type Species = {
  name: string;
  eatsPlants: boolean;
  eats: number[];        // ids of the species it hunts
  vision: number;        // cells it sees in each direction
  steps: number;         // cells it goes in one walk
  walkTicks: number;     // ticks that one walk takes
  costTick: number;      // energy it pays each tick for being alive
  costStep: number;      // energy it pays for each step
  bite: number;          // plants it eats in each tick of a meal
  eatTicks: number;      // ticks that a meal lasts at most. Eating what it killed takes this many ticks too.
  workTicks: number;     // ticks that it works the land in one go (0: it cannot work)
  maxEnergy: number;
  startEnergy: number;   // energy of the creatures a new world starts with
  birthAt: number;       // it splits in two when energy plus store reaches this
  maxAge: number;        // ticks
  attack: number;
  defence: number;
  teamwork: number;      // how much each friend next to it adds to its attack and defence
  canWork: boolean;      // can work land, store food and learn skill
};

// A species is one row of numbers. The rules almost never name a species: they read its row. The exceptions are the
// lever "Predators hunt people", the animals from outside (a grazer or a predator), and skill, which only people have.
// (The engine is written for exactly these three. A fourth would also need its own sense, its own drive and its own start count.)
//
// Numbers that were tuned (design values in brackets): defence of people 40 (3), defence of grazers 20 (1),
// attack of predators 2 (3). With the design values the predators grew from 8 to 98 in the first 100 ticks, killed every
// grazer and nine people in ten, and then starved. And where people did well, they hunted the grazers out.
//
// The body of the predator was tuned a second time, together with the rule "a hunter does not attack a group that is
// too strong" (FIXED.attackAbove): a tick costs it 0.3 (0.8), a step 0.1 (0.15), it holds up to 200 energy (120) and
// splits at 180 (100). Before that, predators starved even among hundreds of grazers: a hunt brought in less than
// living and running cost. Now a predator eats little, can go a long time without a kill, and has young only when
// it is well fed. On 10 seeds all three kinds were alive at tick 10,000.
//
// The lengths in ticks (walkTicks, eatTicks, workTicks) were added on 2026-12-25, the owner asked for them: each kind
// lives at its own pace. A person goes one cell in 2 ticks, a grazer one cell in 1 tick, a predator 2 cells in 1 tick.
// See clock.ts for how a turn is put together from them.
//
// Three numbers were tuned with the lengths, on the same day, because two things that were free now take ticks:
// - A creature eats only in the ticks of its meal. Before, it ate in every tick, while it walked or worked. With the
//   old bite of 4 the people died out on 4 of 5 seeds: the grazers, who do nothing but walk and eat, took the land.
//   With a bite of 8 a family that works and eats gets about as much food in a tick as before.
// - An attack takes a tick of its own, so a hunter attacks about half as often. With the old attack of 2 the predators
//   starved among 400 grazers (2 to 5 of them were alive, and often none). So the attack of both hunters is 4, and
//   FIXED.attackAbove moved with it, so that exactly the same groups are safe from an attack as before.
export const SPECIES: Species[] = [
  { name: 'person',   eatsPlants: true,  eats: [GRAZER],         vision: 4, steps: 1, walkTicks: 2, costTick: 1.0, costStep: 0.3,  bite: 8, eatTicks: 2, workTicks: 3, maxEnergy: 100, startEnergy: 60, birthAt: 160, maxAge: 900, attack: 4, defence: 40, teamwork: 1.0, canWork: true },
  { name: 'grazer',   eatsPlants: true,  eats: [],               vision: 3, steps: 1, walkTicks: 1, costTick: 0.4, costStep: 0.1,  bite: 2, eatTicks: 3, workTicks: 0, maxEnergy: 60,  startEnergy: 36, birthAt: 50,  maxAge: 500, attack: 0, defence: 20, teamwork: 0.3, canWork: false },
  { name: 'predator', eatsPlants: false, eats: [GRAZER, PERSON], vision: 6, steps: 2, walkTicks: 1, costTick: 0.3, costStep: 0.1,  bite: 0, eatTicks: 4, workTicks: 0, maxEnergy: 200, startEnergy: 72, birthAt: 180, maxAge: 700, attack: 4, defence: 4, teamwork: 0,   canWork: false },
];

// ---------------------------------------------------------------------------------------------- fixed numbers

export const FIXED = {
  plantCap: 20,          // the most plants one cell can hold
  // Tuned after the first build (design value: 120). A body can go about 100 ticks without food. With a dry half-year
  // of 60 ticks everybody simply waited it out, and the lever "Season strength" changed nothing. With 180 ticks the dry
  // season is longer than a body lasts, so stores decide who gets through it. (For a while the page called a tick a day for that reason. Now it says tick.)
  yearLength: 360,       // ticks in one year
  // Tuned in step 5 (design value: 0.01). With slow fading, one family kept several fields and walked between them,
  // and nobody settled. With 0.05 a field is only worth having if somebody stays on it.
  tilledFade: 0.05,      // share of a field's "tilled" that fades each tick without work
  wildBelow: 0.001,      // a field that has faded below this is wild land again
  minSoil: 0.05,         // soil never gets worse than this
  fertileReach: 10,      // cells from water at which the water no longer helps the land
  workGain: 0.25,        // how much one tick of work adds to "tilled"
  workCost: 0.5,         // energy for one tick of work
  attackCost: 0.5,       // energy for one attack, hit or miss
  attackTicks: 1,        // ticks that one attack takes, hit or miss
  // A lone predator has this chance against a lone person (9.1%) and against a grazer with up to 3 others beside it.
  // A grazer in a herd of 5 and two people side by side are safe from it. That is the safe place the grazers
  // need: without it the predators hunted them out.
  // (It was 0.045 while the attack of a hunter was 2. With an attack of 4 the same herds are safe at 0.086.)
  attackAbove: 0.086,    // a hunter attacks only if its chance of a kill is at least this
  meatShare: 0.6,        // share of the prey's energy that the hunter gets
  hungryBelow: 0.9,      // a meat eater hunts when its energy is below this share of its maximum
  storeDrag: 50,         // each 50 units of stored food make a step cost one more time its normal cost
  ideaStep: 0.1,         // how much one idea adds to skill
  // Tuned after the first build (first value: 0.5). With a half, a child had copied back within a year what its
  // parent had failed to teach it, and the lever "Teaching loss" changed nothing.
  copyStep: 0.1,         // share of the gap to a more skilled person that one look at that person closes
  crowdFree: 10,         // disease starts when more than this many of the own kind are near
  crowdReach: 2,         // "near" for disease: this many cells in each direction
  // Changed on 2026-12-25, the owner asked for it. Before, the disease killed at once. Now a creature gets sick,
  // stays sick, and its age goes up by this much each tick (a well creature's by 1). So it dies early.
  sickAgeing: 5,
  settleTicks: 20,       // a person that has not moved for this many ticks counts as settled
  villageMin: 8,         // a village has at least this many settled people
  villageReach: 2,       // settled people at most this many cells apart belong to one village
  maxCreatures: 20000,   // no births above this number
  lifespanSpread: 0.2,   // a creature's own lifespan differs from the maximum age by up to this share
  droughtFactor: 0.2,    // rain during a drought, as a share of normal rain
  droughtTicks: 300,
  plagueFactor: 20,      // disease during a plague, as a multiple of normal disease
  plagueTicks: 100,
  measureEvery: 10,      // ticks between two records of the measurements
  collapseDrop: 0.4,     // a collapse: the number of people fell by this share or more ...
  collapseWindow: 300,   // ... within this many ticks
  startPlants: 0.5,      // a new world's cells start with this share of the plants they could hold at their fertility
  stayBelow: 0.05,       // a creature whose drives add up to less than this stays where it is
  crowdScale: 12,        // this many of its own kind in view is 'as crowded as it can sense'
  fieldAbove: 0.25,      // a cell that is tilled more than this counts as a field
  collapseMinPeople: 20, // a fall from fewer people than this is not called a collapse
  strayPredatorShare: 0.3, // of the animals that walk in from outside the map, this share are predators
  // fertility of a land cell = fertileBase + fertileNearWater * (how near water it is, 0 to 1) + fertilePatch * (noise, 0 to 1)
  fertileBase: 0.2,
  fertileNearWater: 0.6,
  fertilePatch: 0.2,
  fertilePatchStep: 8,   // the patches of the fertility noise are about this many cells wide
  // Rivers (added on 2026-12-25, the owner asked for them).
  riverMinLength: 8,     // a river is at least this many cells long. A shorter way from a mountain to a lake makes none.
  // Tuned after the first run of the checks with rivers (first value: 10, the reach of a lake). With 10, three rivers
  // made so much good land that the people became many more, and check 9 missed: the grazers died out on 2 of 5 seeds.
  riverReach: 3,         // cells from a river at which the river no longer helps the land. A lake reaches 10 (fertileReach).
  // The land of this map is very smooth, and on a smooth slope the lowest way down is a dead straight line.
  // So the way of a river is looked for on heights with a small wobble added. Then it winds a little, like a real one.
  riverWind: 0.06,       // how much the wobble changes a height at most (the land rises about 0.33 from lake to rock)
  riverWindStep: 3,      // the bumps of the wobble are about this many cells wide
  riverTries: 30,        // for each river that is wanted, this many springs are tried before the map gives up
  highLandShare: 0.02,   // on a map without mountains the springs lie on this share of the land: the highest
  // Bridges (added on 2026-12-25, the owner asked for them).
  // Tuned when it was built (first values: 60 and 2). A family splits in two when it has 160 in all, and a body holds
  // at most 100. So no store ever reaches 60: with that price not one bridge was built in 6,000 ticks on three seeds.
  // About one person in twenty has 50 or more in store, while the island is not yet full. And with 2 cells between
  // bridges a river had a bridge for about every fourth cell after 5,000 ticks, so it stopped nobody.
  // With 5 a world got about 8 to 13 bridges.
  // (Since the clock of the same day people put less aside: about 2 in 100 have 50 or more in store, and a world
  // gets 2 to 6 bridges in 6,000 ticks. The two numbers were left as they are. See results/notes.md, note J.)
  bridgeCost: 50,        // food that a bridge costs. It is paid from the store, so only somebody who has put food aside can build.
  bridgeApart: 5,        // nobody builds a bridge that would be this near to another bridge, or nearer, in cells
  // The bridge can be used from the tick in which the building begins. Its builder is busy for this long.
  bridgeTicks: 10,       // ticks that the building of a bridge takes
  // Hurry and rest (added on 2026-12-25, the owner asked for it: the network of a creature chooses its own pace).
  // The seventh output of the network says it. Between the two limits everything is as it was.
  hurryAbove: 0.5,       // the output "hurry or rest" above this: the creature hurries
  restBelow: -0.5,       // below this: it rests
  hurrySteps: 2,         // a hurried walk goes this many times as far, in the same ticks
  hurryCost: 2,          // and it costs this many times as much: each step, and the living of the ticks of the walk
  restTicks: 4,          // ticks that one rest lasts
  // Tuned when it was built (first value: 0.5, "sleep at half the cost"). At a half, resting never paid: after 10,000
  // ticks the creatures rested in 1 or 2 ticks of 100, whatever they sensed, and after 30,000 ticks it was the same.
  // At a quarter people rest two to three times as often in the dry season as in the wet one, and hungry grazers
  // rest where full ones never do. At a tenth people rest in a fifth of all their ticks, also when they are full and
  // stand on food: then it is no choice any more. See results/notes.md, note L.
  restCost: 0.25,        // share of the cost of living that a resting creature pays
} as const;

// The layers of noise that make the height of the map: [cells between two grid points, strength].
// From broad hills to small bumps. Each layer is half as wide and half as strong as the one before.
export const MAP_LAYERS = [[32, 1], [16, 0.5], [8, 0.25], [4, 0.125]] as const;

// The fixed drives of the 'rules' brain mode (no network). Also the starting point for the instincts.
export const RULES_DRIVES = {
  plants: 1,             // go to the richest cell in view
  ownKind: 0.2,          // stay loosely near the own kind
  prey: 0.8,             // go to what it eats
  flee: -1,              // go away from what eats it
  wander: 0.5,           // keep walking ...
  wanderBelow: 0.05,     // ... but only while its own cell has less than this share of the plants a cell can hold
  // the one fixed farming rule: a person works its cell when all three are true
  workAboveEnergy: 0.5,  // its energy is above this share of the maximum
  workAboveSoil: 0.3,    // the soil of the cell is better than this
  workBelowTilled: 0.75, // the cell is tilled less than this
} as const;

// What the networks of the 'instinct' brain mode start with. After the start, evolution changes all of it freely.
export const INSTINCT_START = {
  plants: 1.5,           // bias of the drive to the richest cell
  ownKind: 0.3,          // bias of the drive to the own kind
  prey: 1.0,             // ... to what it eats
  flee: -1.5,            // ... to what eats it (negative: away)
  wander: 0.4,           // bias of the wander drive
  hiddenSpread: 0.5,     // the weights into the hidden neurons start as random numbers up to this size
  driveSpread: 0.1,      // the weights from the hidden neurons to the five drives: small, so that the instincts rule at first
  workSpread: 1,         // the weights and the bias of the work switch: large and random, so that each person works by its own habit
  paceSpread: 1,         // the same for the output "hurry or rest": each creature starts with its own habit of pace
} as const;

// ---------------------------------------------------------------------------------------------- levers

export type LeverName =
  | 'size' | 'water' | 'mountains' | 'rivers'
  | 'rain' | 'seasonStrength'
  | 'regrow' | 'farmGain' | 'soilWear' | 'soilRecover'
  | 'storeCap' | 'spoilage' | 'ideaChance' | 'teachLoss' | 'copyChance' | 'skillGain'
  | 'lifeSpan' | 'disease' | 'mutation' | 'huntPeople' | 'strays'
  | 'brainMode' | 'startPeople' | 'startGrazers' | 'startPredators';

export type LeverGroup = 'Map' | 'Climate' | 'Land' | 'People' | 'Life' | 'Start';

export type Lever = {
  name: LeverName;
  label: string;
  hint: string;
  group: LeverGroup;
  min: number;
  max: number;
  step: number;
  def: number;                    // the default value
  applies: 'now' | 'newWorld';    // 'now': changes the running world. 'newWorld': used when the next world is made.
  choices?: string[];             // for a lever that is a choice, the word for each whole number from min to max
  whole?: boolean;                // true: only whole numbers make sense (a count of creatures or cells)
};

export const LEVER_GROUPS: LeverGroup[] = ['Climate', 'Land', 'People', 'Life', 'Map', 'Start'];

// The page builds its sliders from this table, and the compare command reads its names and ranges from it.
export const LEVERS: Lever[] = [
  { name: 'rain',           label: 'Rain',            hint: 'How much it rains. Plants grow in step with rain.',                       group: 'Climate', min: 0,    max: 2,      step: 0.05,     def: 1,       applies: 'now' },
  { name: 'seasonStrength', label: 'Season strength', hint: 'How different the dry and the wet half of the year are.',                group: 'Climate', min: 0,    max: 1,      step: 0.05,     def: 0.5,     applies: 'now' },

  { name: 'regrow',         label: 'Plant regrowth',  hint: 'How fast plants grow back.',                                              group: 'Land',    min: 0,    max: 0.2,    step: 0.005,    def: 0.05,    applies: 'now' },
  // farmGain and soilWear were tuned in steps 5 and 6 (design values: 40 and 0.0005). With those, a family that works its field
  // all the time could live only on the very best cells, and settled farming died out when the soil wore down.
  { name: 'farmGain',       label: 'Farming gain',    hint: 'How many times faster a worked field grows than wild land.',              group: 'Land',    min: 0,    max: 120,    step: 1,        def: 50,      applies: 'now' },
  { name: 'soilWear',       label: 'Soil wear',       hint: 'How much a worked field tires its soil.',                                 group: 'Land',    min: 0,    max: 0.004,  step: 0.0001,   def: 0.0003,  applies: 'now' },
  { name: 'soilRecover',    label: 'Soil recovery',   hint: 'How fast tired soil gets well again.',                                    group: 'Land',    min: 0,    max: 0.01,   step: 0.0005,   def: 0.002,   applies: 'now' },

  { name: 'storeCap',       label: 'Storage size',    hint: 'How much food one family can put aside.',                                 group: 'People',  min: 0,    max: 400,    step: 10,       def: 200,     applies: 'now' },
  { name: 'spoilage',       label: 'Spoilage',        hint: 'Share of the stored food that rots each tick.',                           group: 'People',  min: 0,    max: 0.02,   step: 0.0005,   def: 0.002,   applies: 'now' },
  // ideaChance and skillGain were tuned in step 6 (design values: 0.02 and 1). In a village everybody copies the most
  // skilled person, so skill only goes up. With the design values the fields grew four times as much food within
  // 1,500 ticks and the world filled up to its limit of 20,000 creatures.
  { name: 'ideaChance',     label: 'Idea chance',     hint: 'Chance that work on a field gives a new idea.',                           group: 'People',  min: 0,    max: 0.01,   step: 0.0001,   def: 0.0005,  applies: 'now' },
  { name: 'teachLoss',      label: 'Teaching loss',   hint: 'Share of a parent\'s skill that a child does not get.', group: 'People',  min: 0,    max: 0.5,    step: 0.01,     def: 0.1,     applies: 'now' },
  { name: 'copyChance',     label: 'Copy chance',     hint: 'Chance each tick that a person learns from the most skilled person it sees.', group: 'People', min: 0,  max: 0.1,    step: 0.005,    def: 0.02,    applies: 'now' },
  { name: 'skillGain',      label: 'Skill gain',      hint: 'How much more a skilled farmer\'s field grows, for each point of skill.',  group: 'People',  min: 0,    max: 1,      step: 0.01,     def: 0.05,    applies: 'now' },

  // Added on 2026-12-25, the owner asked for it. Every creature has its own length of life (see spawn): this lever
  // multiplies all of them, at once and for everybody. With the default 1 the world is the same as before the lever.
  { name: 'lifeSpan',       label: 'Life span',       hint: 'How long all lives are. With 1 a person lives about 900 ticks, a grazer 500 and a predator 700.', group: 'Life', min: 0.2, max: 3, step: 0.05, def: 1, applies: 'now' },
  { name: 'disease',        label: 'Disease',         hint: 'Chance each tick to get sick, for each neighbour above ten. A sick creature ages 5 times as fast.', group: 'Life',    min: 0,    max: 0.0002, step: 0.000005, def: 0.00001, applies: 'now' },
  // The top of mutation was tuned after the build (first value: 0.3). Between 0 and 0.3 no measurement of the world
  // was clearly apart on all three sets of five seeds that were tried. With 1, each weight of a child changes by about 1, and the weights themselves are
  // about that large. So a child's network is almost a new one. That shows early: more fields and more people than
  // with no mutation.
  { name: 'mutation',       label: 'Mutation',        hint: 'Size of the random change in a child\'s network.',                        group: 'Life',    min: 0,    max: 1,      step: 0.01,     def: 0.05,    applies: 'now' },
  { name: 'huntPeople',     label: 'Predators hunt people', hint: 'If predators may attack people.',                                   group: 'Life',    min: 0,    max: 1,      step: 1,        def: 1,       applies: 'now', choices: ['no', 'yes'] },
  // Added in step 7, as the design's section 16 allows: in a world this small the animals die out now and then,
  // and without newcomers they would be gone for good.
  { name: 'strays',         label: 'Animals from outside', hint: 'Chance each tick that an animal walks in at the edge of the map. About one in three is a predator.', group: 'Life', min: 0, max: 0.2, step: 0.005, def: 0.02, applies: 'now' },

  { name: 'size',           label: 'Map size',        hint: 'Cells along one side of the island.',                                     group: 'Map',     min: 64,   max: 192,    step: 16,       def: 128,     applies: 'newWorld', whole: true },
  { name: 'water',          label: 'Water',           hint: 'Share of the map that is water. Land near water is more fertile.',        group: 'Map',     min: 0.05, max: 0.5,    step: 0.01,     def: 0.2,     applies: 'newWorld' },
  { name: 'mountains',      label: 'Mountains',       hint: 'Share of the map that is rock. Nothing grows or walks there.',            group: 'Map',     min: 0,    max: 0.3,    step: 0.01,     def: 0.08,    applies: 'newWorld' },
  // Added on 2026-12-25, the owner asked for rivers. A river is water: the two old rules for water hold for it
  // (nobody walks on it, the land near it is fertile). What is new is where the water is.
  { name: 'rivers',         label: 'Rivers',          hint: 'How many rivers run from the mountains down to the lakes. Nobody can walk through a river, and the land beside it is fertile. A person with enough food in store builds a bridge.', group: 'Map', min: 0, max: 8, step: 1, def: 3, applies: 'newWorld', whole: true },

  { name: 'brainMode',      label: 'Brains',          hint: 'instinct: networks start with basic instincts. blank: networks start random. rules: fixed rules and no network.', group: 'Start', min: 0, max: 2, step: 1, def: INSTINCT, applies: 'newWorld', choices: ['instinct', 'blank', 'rules'] },
  { name: 'startPeople',    label: 'People at the start',    hint: 'Each person stands for one family group.',                         group: 'Start',   min: 0,    max: 1000,   step: 10,       def: 200,     applies: 'newWorld', whole: true },
  { name: 'startGrazers',   label: 'Grazers at the start',   hint: 'Animals that eat plants.',                                         group: 'Start',   min: 0,    max: 2000,   step: 10,       def: 100,     applies: 'newWorld', whole: true },
  { name: 'startPredators', label: 'Predators at the start', hint: 'Animals that eat grazers and people.',                             group: 'Start',   min: 0,    max: 200,    step: 1,        def: 4,       applies: 'newWorld', whole: true },
];

export type Settings = Record<LeverName, number>;

export function defaultSettings(): Settings {
  const s = {} as Settings;
  for (const lever of LEVERS) s[lever.name] = lever.def;
  return s;
}
