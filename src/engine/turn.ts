// One creature's turn: work or walk, eat, attack, pay, die or split. And one tick of a creature that is busy.
// Each rule is one small function. How long a turn takes is said in clock.ts.

import { BRIDGE, FIXED, KILLED, LAND, OLD, PERSON, PREDATOR, RIVER, SICK, SPECIES, STARVED } from './config.ts';
import { O_PACE, O_WANDER, O_WORK, inheritBrain } from './brain.ts';
import { A_ATTACK, A_BUILD, A_EAT, A_HURRY, A_KILL, A_REST, A_WALK, A_WORK, mealTicks } from './clock.ts';
import { DIR_X, DIR_Y, moveTo, remove, spawn, walkable } from './creatures.ts';
import { rand, randInt } from './rng.ts';
import type { Senses } from './senses.ts';
import type { World } from './world.ts';

// 1 / square root of 2. A diagonal step is longer than a straight one, so its fit to the wanted direction counts for less.
const DIAGONAL = 0.7071067811865476;

// What one step costs this creature now. A family that carries a store pays more:
// so staying in one place is not a rule, it just becomes cheaper than moving.
export function stepCost(w: World, i: number): number {
  const kind = SPECIES[w.species[i]];
  return kind.canWork ? kind.costStep * (1 + w.store[i] / FIXED.storeDrag) : kind.costStep;
}

// Builds a bridge over the river cell at x, y, if creature i can. Returns true if it did.
// Only a person can build, and it pays with food from its store: somebody who lives from hand to mouth cannot.
// Nobody builds near a bridge that is there already (FIXED.bridgeApart): one bridge is enough for a place.
// The bridge stays for good, and everybody can walk over it, animals too.
export function buildBridge(w: World, i: number, x: number, y: number): boolean {
  if (!SPECIES[w.species[i]].canWork || w.store[i] < FIXED.bridgeCost) return false;
  if (x < 0 || y < 0 || x >= w.size || y >= w.size || w.terrain[y * w.size + x] !== RIVER) return false;
  const reach = FIXED.bridgeApart;
  for (let ny = y - reach; ny <= y + reach; ny++) {
    for (let nx = x - reach; nx <= x + reach; nx++) {
      if (nx < 0 || ny < 0 || nx >= w.size || ny >= w.size) continue;
      if (w.terrain[ny * w.size + nx] === BRIDGE) return false;
    }
  }
  w.terrain[y * w.size + x] = BRIDGE;
  w.bridges++;
  w.store[i] -= FIXED.bridgeCost;
  w.ledger.building += FIXED.bridgeCost;
  return true;
}

// One walk of up to `steps` steps (as many as the species can go in a walk, or twice as many in a hurry).
// Returns the number of steps taken.
//
// Each drive is an arrow toward its target, as long as the brain's output for it (a negative output points away).
// The creature adds the arrows and takes the neighbour cell that fits the sum best.
// Nobody tells it what is food and what is danger: the outputs decide that.
//
// A river can lie in the way. If a river cell fits the wanted direction better than every cell that can be walked on,
// the creature wants to cross. A person who can pay builds a bridge there, in place of its walk.
// Everybody else takes the best cell that can be walked on, as at a lake.
function walk(w: World, i: number, s: Senses, out: Float64Array, steps: number): number {
  let taken = 0;
  for (let n = 0; n < steps; n++) {
    const x = w.x[i], y = w.y[i];

    let ax = out[O_WANDER] * w.headX[i], ay = out[O_WANDER] * w.headY[i];
    for (let t = 0; t < 4; t++) {
      if (!s.has[t]) continue;
      const dx = s.targetX[t] - x, dy = s.targetY[t] - y;
      const far = Math.max(Math.abs(dx), Math.abs(dy));
      if (far === 0) continue;                       // it stands on the target: no pull
      ax += out[t] * dx / far;
      ay += out[t] * dy / far;
    }
    if (Math.abs(ax) < FIXED.stayBelow && Math.abs(ay) < FIXED.stayBelow) break;

    let best = -1, bestFit = 0;
    let river = -1, riverFit = 0;
    for (let d = 0; d < 8; d++) {
      const nx = x + DIR_X[d], ny = y + DIR_Y[d];
      let fit = ax * DIR_X[d] + ay * DIR_Y[d];
      if (DIR_X[d] !== 0 && DIR_Y[d] !== 0) fit *= DIAGONAL;
      if (walkable(w, nx, ny)) {
        if (fit > bestFit) { bestFit = fit; best = d; }
      } else if (fit > riverFit && nx >= 0 && ny >= 0 && nx < w.size && ny < w.size && w.terrain[ny * w.size + nx] === RIVER) {
        riverFit = fit; river = d;
      }
    }
    if (river >= 0 && riverFit > bestFit && buildBridge(w, i, x + DIR_X[river], y + DIR_Y[river])) break;
    if (best < 0) {
      // Water, rock or the edge is in the way. It turns to a new random heading, or it would push against the wall forever.
      const way = randInt(w.rng, 8);
      w.headX[i] = DIR_X[way];
      w.headY[i] = DIR_Y[way];
      break;
    }
    moveTo(w, i, x + DIR_X[best], y + DIR_Y[best]);
    w.headX[i] = DIR_X[best];
    w.headY[i] = DIR_Y[best];
    w.movedX[i] += DIR_X[best];
    w.movedY[i] += DIR_Y[best];
    taken++;
  }
  return taken;
}

// One tick of work on the cell it stands on. The cell becomes more of a field, and remembers the skill of the one who worked it.
// A field grows far more food (see growLand), but only while somebody keeps working it, and it wears the soil.
export function work(w: World, i: number): void {
  const cell = w.y[i] * w.size + w.x[i];
  const tilled = w.tilled[cell] + FIXED.workGain;
  w.tilled[cell] = tilled > 1 ? 1 : tilled;
  w.fieldSkill[cell] = w.skill[i];
  w.worked[i] = 1;
  w.tally.workTicks++;
  maybeIdea(w, i);
}

// Work on a field can give an idea: skill rises by one step. The more skill a person has, the rarer the next idea.
function maybeIdea(w: World, i: number): void {
  const harder = (1 + w.skill[i]) * (1 + w.skill[i]);
  if (rand(w.rng) < w.settings.ideaChance / harder) w.skill[i] += FIXED.ideaStep;
}

// Now and then a person looks at the most skilled person it can see and closes a part of the gap (FIXED.copyStep).
// So skill spreads inside a village, and a lonely family has nobody to learn from.
function maybeCopy(w: World, i: number, bestSkillInView: number): void {
  if (bestSkillInView <= w.skill[i]) return;
  if (rand(w.rng) < w.settings.copyChance) w.skill[i] += (bestSkillInView - w.skill[i]) * FIXED.copyStep;
}

// A meal of the plants on its own cell: up to one bite for each tick that a meal can last, up to what is there,
// up to what it can hold. Food above the maximum energy goes into the store (people only).
// Returns how much it ate. The whole meal is taken at once: how long the creature is busy with it is counted from that.
export function eatPlants(w: World, i: number): number {
  const kind = SPECIES[w.species[i]];
  if (!kind.eatsPlants) return 0;
  const cell = w.y[i] * w.size + w.x[i];
  let room = kind.maxEnergy - w.energy[i];
  if (kind.canWork) room += Math.max(0, w.settings.storeCap - w.store[i]);
  const take = Math.min(kind.bite * kind.eatTicks, w.plants[cell], room);
  if (take <= 0) return 0;
  w.plants[cell] -= take;
  w.ledger.plantsEaten += take;
  takeIn(w, i, take);
  return take;
}

// Adds food to a creature. What does not fit into its energy goes into its store.
export function takeIn(w: World, i: number, food: number): void {
  const max = SPECIES[w.species[i]].maxEnergy;
  const energy = w.energy[i] + food;
  if (energy > max) {
    w.store[i] += energy - max;
    w.energy[i] = max;
  } else {
    w.energy[i] = energy;
  }
}

// The chance that one attack kills.
// Each friend next to the attacker adds to its attack, each friend next to the defender to its defence.
// So a lone person is easy prey, and a group of people is not. Nobody tells them to stay together.
export function hitChance(attack: number, teamA: number, friendsA: number, defence: number, teamD: number, friendsD: number): number {
  const a = attack * (1 + teamA * friendsA);
  const d = defence * (1 + teamD * friendsD);
  return a > 0 ? a / (a + d) : 0;
}

// How many of its own kind stand at most 1 cell from creature i.
function friendsNear(w: World, i: number): number {
  const species = w.species[i];
  let friends = 0;
  for (let y = w.y[i] - 1; y <= w.y[i] + 1; y++) {
    for (let x = w.x[i] - 1; x <= w.x[i] + 1; x++) {
      if (x < 0 || y < 0 || x >= w.size || y >= w.size) continue;
      for (let j = w.cellHead[y * w.size + x]; j >= 0; j = w.nextInCell[j]) {
        if (j !== i && w.species[j] === species) friends++;
      }
    }
  }
  return friends;
}

// A meat eater that has room for more food attacks a creature it can eat, if one is at most 1 cell away.
// Of several it takes the one that is easiest to kill. If even that one is too strong (a herd, or people who stand
// together), it does not attack: an attack costs energy, and no animal fights a group that it cannot beat.
// One attempt in each turn. Returns what the attempt costs (0 if there was none). On a kill the prey dies
// and the hunter gets a share of the prey's energy, as much as it can hold.
// It marks the attempt, and the kill, in the hunter's `act`: the turn gets longer by them.
export function hunt(w: World, i: number): number {
  const species = w.species[i];
  const kind = SPECIES[species];
  if (kind.eats.length === 0) return 0;
  const room = kind.maxEnergy - w.energy[i] + (kind.canWork ? Math.max(0, w.settings.storeCap - w.store[i]) : 0);
  const hasRoom = w.energy[i] < kind.maxEnergy * FIXED.hungryBelow || (kind.canWork && w.store[i] < w.settings.storeCap);
  if (!hasRoom) return 0;

  // the prey on its own cell or a neighbour cell that it has the best chance to kill
  let prey = -1, chance = 0, friends = -1;
  for (let y = w.y[i] - 1; y <= w.y[i] + 1; y++) {
    for (let x = w.x[i] - 1; x <= w.x[i] + 1; x++) {
      if (x < 0 || y < 0 || x >= w.size || y >= w.size) continue;
      for (let j = w.cellHead[y * w.size + x]; j >= 0; j = w.nextInCell[j]) {
        const other = w.species[j];
        if (!kind.eats.includes(other)) continue;
        // the lever 'Predators hunt people' can protect the people
        if (other === PERSON && species === PREDATOR && w.settings.huntPeople === 0) continue;
        if (friends < 0) friends = kind.teamwork > 0 ? friendsNear(w, i) : 0;
        const victim = SPECIES[other];
        const odds = hitChance(kind.attack, kind.teamwork, friends, victim.defence, victim.teamwork, victim.teamwork > 0 ? friendsNear(w, j) : 0);
        if (odds > chance) { chance = odds; prey = j; }
      }
    }
  }
  if (prey < 0 || chance < FIXED.attackAbove) return 0;

  w.act[i] |= A_ATTACK;
  if (rand(w.rng) < chance) {
    w.act[i] |= A_KILL;
    const won = w.energy[prey] * FIXED.meatShare;
    remove(w, prey, KILLED);
    const eaten = won < room ? won : room;
    takeIn(w, i, eaten);
    w.ledger.preyEaten += eaten;
  }
  return FIXED.attackCost;
}

// The chance that a creature gets sick in this tick.
// Up to FIXED.crowdFree neighbours of its own kind cost nothing. Each one more adds the same chance.
// So crowded places are dangerous, and a village pays for its size. A plague multiplies the chance.
// A sick creature is not dead: it lives on and ages faster (FIXED.sickAgeing), so it dies early.
export function diseaseChance(disease: number, ownKindNear: number, plague: boolean): number {
  const tooMany = ownKindNear - FIXED.crowdFree;
  if (tooMany <= 0) return 0;
  return disease * (plague ? FIXED.plagueFactor : 1) * tooMany;
}

// Pays this tick's costs, then eats from the store if hungry, then lets a part of the store rot.
export function settle(w: World, i: number, cost: number): void {
  const max = SPECIES[w.species[i]].maxEnergy;
  let energy = w.energy[i] - cost;
  let store = w.store[i];

  if (store > 0) {
    // the storage may have been made smaller with the lever: what no longer fits is lost
    const cap = w.settings.storeCap;
    if (store > cap) { w.ledger.spoiled += store - cap; store = cap; }
    const hunger = max - energy;
    if (hunger >= store) { energy += store; store = 0; }
    else { energy = max; store -= hunger; }
    const rot = store * w.settings.spoilage;
    store -= rot;
    w.ledger.spoiled += rot;
  }
  // nobody can pay what it does not have. The part it could not pay is written down, so the books stay right.
  if (energy < 0) { w.ledger.unpaid -= energy; energy = 0; }

  w.energy[i] = energy;
  w.store[i] = store;
}

// One creature becomes two. The child gets half of the energy and half of the store,
// and starts on a neighbour cell (or on the same cell, if that neighbour cannot be walked on).
// Returns the child's slot, or -1 if the world is full.
export function split(w: World, i: number): number {
  const way = randInt(w.rng, 8);
  let x = w.x[i] + DIR_X[way], y = w.y[i] + DIR_Y[way];
  if (!walkable(w, x, y)) { x = w.x[i]; y = w.y[i]; }

  const half = w.energy[i] / 2;
  const child = spawn(w, w.species[i], x, y, half);
  if (child < 0) return -1;
  w.energy[i] = half;
  const halfStore = w.store[i] / 2;
  w.store[i] = halfStore;
  w.store[child] = halfStore;
  w.generation[child] = w.generation[i] + 1;
  // teaching: the child starts with the parent's skill, less the part that is lost on the way
  w.skill[child] = w.skill[i] * (1 - w.settings.teachLoss);
  inheritBrain(w, i, child);
  w.tally.births[w.species[i]]++;
  return child;
}

// One tick older, or five if it is sick. Then it dies if it has no energy left or has reached its length of life.
// Returns false if it died.
function growOlder(w: World, i: number): boolean {
  w.age[i] += w.sick[i] ? FIXED.sickAgeing : 1;
  if (w.energy[i] <= 0) { remove(w, i, STARVED); return false; }
  // its own length of life, made longer or shorter by the lever "Life span".
  // A sick creature reaches it early: that is a death by the disease, not of old age.
  if (w.age[i] > w.lifespan[i] * w.settings.lifeSpan) { remove(w, i, w.sick[i] ? SICK : OLD); return false; }
  return true;
}

// The first tick of a turn. `s` and `out` are what this creature sensed and decided in this tick.
// Everything it decided happens here, at once. The turn then lasts as many ticks as its parts take together,
// and for the rest of them the creature is busy (see busyTick, and clock.ts).
//
// The pace is the choice of the network too (its output "hurry or rest"). Far below 0 the whole turn is a rest:
// the creature sleeps for restTicks ticks at a part of the cost of living, and does nothing else. Far above 0 it
// hurries: its walk goes hurrySteps times as far in the same ticks and costs hurryCost times as much. Nobody tells
// a creature when to do which. A network that hurries when it pays and rests when it can leaves more children.
export function takeTurn(w: World, i: number, s: Senses, out: Float64Array): void {
  const kind = SPECIES[w.species[i]];
  w.worked[i] = 0;
  w.movedX[i] = 0;
  w.movedY[i] = 0;
  w.act[i] = 0;

  if (out[O_PACE] < FIXED.restBelow) {
    // It rests. Asleep it does not work, walk, eat, attack or learn, and it cannot flee.
    const asleep = kind.costTick * FIXED.restCost;
    w.ledger.living += asleep;
    w.tally.ticks++;
    w.tally.restTicks++;
    // (the ticks of a rest do not count as "staying in one place": `still` is left as it is. See world.ts.)
    w.act[i] = A_REST;
    w.span[i] = FIXED.restTicks;
    w.busy[i] = FIXED.restTicks - 1;
    settle(w, i, asleep);
    if (kind.canWork) w.tally.personTicks++;
    endOfFirstTick(w, i, s, FIXED.restTicks);
    return;
  }

  let cost = kind.costTick;
  w.ledger.living += kind.costTick;
  w.tally.ticks++;
  let ticks = 0;
  if (kind.canWork && out[O_WORK] > 0 && w.terrain[w.y[i] * w.size + w.x[i]] === LAND) {
    // The work switch is on: it works the land and does not walk. (On a bridge there is no land to work.)
    // It works for workTicks ticks in one go, and that is the work and the cost of so many ticks.
    for (let n = 0; n < kind.workTicks; n++) work(w, i);
    const working = FIXED.workCost * kind.workTicks;
    cost += working;
    w.ledger.working += working;
    w.still[i]++;
    w.act[i] |= A_WORK;
    ticks += kind.workTicks;
  } else {
    const bridges = w.bridges;
    const hurry = out[O_PACE] > FIXED.hurryAbove;
    const steps = walk(w, i, s, out, hurry ? kind.steps * FIXED.hurrySteps : kind.steps);
    if (steps > 0) {
      let walking = stepCost(w, i) * steps;
      if (hurry) {
        // In a hurry the walk costs hurryCost times as much: each step, and the living of the ticks of the walk.
        // (The living of those ticks is paid once as living, tick by tick. What comes on top is paid here, as moving.)
        walking = walking * FIXED.hurryCost + (FIXED.hurryCost - 1) * kind.costTick * kind.walkTicks;
        w.act[i] |= A_HURRY;
        w.tally.hurried++;
      }
      cost += walking;
      w.ledger.moving += walking;
      w.still[i] = 0;
      w.act[i] |= A_WALK;
      w.tally.walks++;
      ticks += kind.walkTicks;
    } else {
      w.still[i]++;
    }
    if (w.bridges > bridges) { w.act[i] |= A_BUILD; ticks += FIXED.bridgeTicks; }
  }

  const eaten = eatPlants(w, i);
  if (eaten > 0) { w.act[i] |= A_EAT; ticks += mealTicks(kind.bite, eaten); }
  const attack = hunt(w, i);
  cost += attack;
  w.ledger.attacking += attack;
  if ((w.act[i] & A_ATTACK) !== 0) ticks += FIXED.attackTicks;
  if ((w.act[i] & A_KILL) !== 0) ticks += kind.eatTicks;
  if (ticks < 1) ticks = 1;                 // it did nothing: it waits one tick and decides again
  w.span[i] = ticks;
  w.busy[i] = ticks - 1;

  settle(w, i, cost);
  if (kind.canWork) {
    w.tally.personTicks++;
    // one look at the others for each tick of the turn, so a long turn teaches as much as so many short ones
    for (let n = 0; n < ticks; n++) maybeCopy(w, i, s.bestSkill);
  }

  endOfFirstTick(w, i, s, ticks);
}

// The end of the first tick of a turn of `ticks` ticks: older, maybe dead, maybe sick, maybe two.
function endOfFirstTick(w: World, i: number, s: Senses, ticks: number): void {
  if (!growOlder(w, i)) return;
  if (!w.sick[i]) {
    // The chance to get sick is a chance for each tick. It does not look around while it is busy,
    // so the dice for all ticks of the turn are thrown now, with the crowd that it sees now.
    const ill = diseaseChance(w.settings.disease, s.crowd, w.tick < w.plagueUntil);
    if (ill > 0) for (let n = 0; n < ticks && !w.sick[i]; n++) if (rand(w.rng) < ill) w.sick[i] = 1;
  }
  if (w.energy[i] + w.store[i] >= SPECIES[w.species[i]].birthAt) split(w, i);
}

// One tick of a creature that is in the middle of its turn. It does nothing new: it pays for living,
// eats from its store if it is hungry, and gets older. A creature that rests pays only a part of the cost of living.
export function busyTick(w: World, i: number): void {
  const kind = SPECIES[w.species[i]];
  const resting = (w.act[i] & A_REST) !== 0;
  const living = resting ? kind.costTick * FIXED.restCost : kind.costTick;
  w.busy[i]--;
  w.ledger.living += living;
  settle(w, i, living);
  w.tally.ticks++;
  if (resting) w.tally.restTicks++;
  if (kind.canWork) w.tally.personTicks++;
  if (!resting) w.still[i]++;
  growOlder(w, i);
}
