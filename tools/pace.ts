// Do the creatures use their pace with sense? (The pace: the output "hurry or rest" of the network, see
// takeTurn in src/engine/turn.ts and note L in results/notes.md.)
// For each kind, early and late in a run: how many of its walks were hurried and how many of its ticks were rest.
// And for the networks that are about to decide: how often they choose to hurry or to rest, by what the creature
// senses at that moment (hungry or full, food or no food in view, a hunter in view, the season).
//
//   node tools/pace.ts 10000 seeds=1-5
//   node tools/pace.ts 10000 seeds=1-3 F.restCost=0.5
//
// First the ticks of each run, then seeds=, then F.x=value to try another FIXED number.
// shortcut: F.x writes into the constants of config.ts with a cast, so it is not type-checked. A tool for tuning only.
import { OUTPUTS, O_PACE, think } from '../src/engine/brain.ts';
import { A_HURRY, A_REST, A_WALK } from '../src/engine/clock.ts';
import { FIXED, GRAZER, PERSON, PREDATOR, defaultSettings } from '../src/engine/config.ts';
import { I_BEST_PLANTS, I_ENERGY, I_NEAR_GRAZER, I_NEAR_PERSON, I_NEAR_PREDATOR, I_PLANTS, I_SEASON, makeSenses, sense } from '../src/engine/senses.ts';
import { stepWorld } from '../src/engine/step.ts';
import { createWorld } from '../src/engine/world.ts';

const ticks = Number(process.argv[2] ?? 10000);
const seeds: number[] = [];
for (const arg of process.argv.slice(3)) {
  const [k, v] = arg.split('=');
  if (k === 'seeds') { const [first, end = first] = v.split('-').map(Number); for (let s = first; s <= end; s++) seeds.push(s); }
  else if (k.startsWith('F.')) (FIXED as any)[k.slice(2)] = Number(v);
  else throw new Error('unknown ' + arg);
}
if (seeds.length === 0) seeds.push(1, 2, 3);

const NAMES = ['person', 'grazer', 'predator'];
const s = makeSenses(), out = new Float64Array(OUTPUTS);
// what the networks choose, for each kind, stretch of the run and state of the creature
const chosen: Record<string, { n: number; hurry: number; rest: number }> = {};
function add(key: string, pace: number): void {
  const c = (chosen[key] ??= { n: 0, hurry: 0, rest: 0 });
  c.n++;
  if (pace > FIXED.hurryAbove) c.hurry++;
  if (pace < FIXED.restBelow) c.rest++;
}
// what the creatures did
const did: Record<string, { walks: number; hurried: number; ticks: number; rest: number }> = {};

for (const seed of seeds) {
  const w = createWorld(seed, defaultSettings());
  for (let t = 0; t < ticks; t++) {
    const when = t < 1000 ? 'ticks 1 to 1,000' : t >= ticks - 1000 ? 'the last 1,000 ticks' : '';
    if (when && t % 5 === 0) {
      for (let i = 0; i < w.cap; i++) {
        if (!w.alive[i] || w.busy[i] > 0) continue;          // only the ones that decide in this tick
        sense(w, i, s);                                       // sensing and thinking only read the world
        think(w, i, s.inputs, out);
        const kind = NAMES[w.species[i]], pace = out[O_PACE], inp = s.inputs;
        add(`${kind} | ${when} | all`, pace);
        if (inp[I_ENERGY] < -0.3) add(`${kind} | ${when} | hungry (energy below a third)`, pace);
        if (inp[I_ENERGY] > 0.6) add(`${kind} | ${when} | full (energy above four fifths)`, pace);
        if (w.species[i] === PREDATOR) {
          add(`${kind} | ${when} | ${inp[I_NEAR_GRAZER] > 0 || inp[I_NEAR_PERSON] > 0 ? 'prey in view' : 'no prey in view'}`, pace);
        } else {
          const hunter = w.species[i] === GRAZER ? Math.max(inp[I_NEAR_PREDATOR], inp[I_NEAR_PERSON]) : inp[I_NEAR_PREDATOR];
          add(`${kind} | ${when} | ${hunter > 0 ? 'a hunter in view' : 'no hunter in view'}`, pace);
          add(`${kind} | ${when} | ${inp[I_PLANTS] > -0.5 ? 'food on its cell' : inp[I_BEST_PLANTS] > -0.5 ? 'food in view, none here' : 'no food in view'}`, pace);
        }
        add(`${kind} | ${when} | ${inp[I_SEASON] < -0.5 ? 'dry season' : inp[I_SEASON] > 0.5 ? 'wet season' : 'between the seasons'}`, pace);
      }
    }
    stepWorld(w);
    if (when) {
      for (let i = 0; i < w.cap; i++) {
        if (!w.alive[i]) continue;
        const d = (did[`${NAMES[w.species[i]]} | ${when}`] ??= { walks: 0, hurried: 0, ticks: 0, rest: 0 });
        d.ticks++;
        if ((w.act[i] & A_REST) !== 0) d.rest++;
        // a turn that began in this tick and has a walk
        if (w.busy[i] === w.span[i] - 1 && w.born[i] !== w.tick - 1 && (w.act[i] & A_WALK) !== 0) { d.walks++; if ((w.act[i] & A_HURRY) !== 0) d.hurried++; }
      }
    }
  }
  console.log(`seed ${seed} at tick ${w.tick} (people / grazers / predators): ${w.speciesCount[PERSON]} / ${w.speciesCount[GRAZER]} / ${w.speciesCount[PREDATOR]}`);
}
const share = (a: number, b: number): string => b > 0 ? (100 * a / b).toFixed(0).padStart(3) + '%' : '   -';
console.log('What the creatures did:');
for (const key of Object.keys(did).sort()) { const d = did[key]; console.log(`  ${key.padEnd(34)} walks in a hurry ${share(d.hurried, d.walks)}   ticks at rest ${share(d.rest, d.ticks)}`); }
console.log('What the networks choose when they decide, by what the creature senses (states with fewer than 200 decisions are left out):');
for (const key of Object.keys(chosen).sort()) { const c = chosen[key]; if (c.n >= 200) console.log(`  ${key.padEnd(66)} hurry ${share(c.hurry, c.n)}   rest ${share(c.rest, c.n)}   (${c.n} decisions)`); }
