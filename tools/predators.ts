// How the predators live and die: for each seed and each stretch of time, how many there were (mean, lowest,
// ticks with none), how many grazers, and how many predators were born, starved or died of old age.
// The last line says on how many seeds people, grazers and predators were all alive at the end.
//
//   node tools/predators.ts 10000 seeds=5 every=2500 first=6 D.maxEnergy=160 F.attackAbove=0.04
//
// Arguments as in tools/probe.ts. every= is the length of a stretch, first= the first seed.
// shortcut: it writes into the constants of config.ts with a cast, so it is not type-checked. A tool for tuning only.
import { FIXED, PREDATOR, GRAZER, SPECIES, defaultSettings } from '../src/engine/config.ts';
import { createWorld } from '../src/engine/world.ts';
import { stepWorld } from '../src/engine/step.ts';

const ticks = Number(process.argv[2] ?? 10000);
const settings: Record<string, number> = { ...defaultSettings() };
let seeds = 2, every = 1000, first = 1;
for (const arg of process.argv.slice(3)) {
  const [k, v] = arg.split('=');
  const value = Number(v);
  if (k === 'seeds') seeds = value;
  else if (k === 'every') every = value;
  else if (k === 'first') first = value;
  else if (k.startsWith('P.')) (SPECIES[0] as any)[k.slice(2)] = value;
  else if (k.startsWith('G.')) (SPECIES[1] as any)[k.slice(2)] = value;
  else if (k.startsWith('D.')) (SPECIES[2] as any)[k.slice(2)] = value;
  else if (k.startsWith('F.')) (FIXED as any)[k.slice(2)] = value;
  else if (k in settings) settings[k] = value;
  else throw new Error('unknown ' + k);
}

const pad = (v: number | string, n: number) => String(v).padStart(n);
let alive3 = 0;
for (let seed = first; seed < first + seeds; seed++) {
  const w = createWorld(seed, settings as any);

  let starved = 0, old = 0, other = 0, births = 0, zeroTicks = 0, minPred = 1e9, sumPred = 0, sumGraz = 0;
  const before = new Map<number, { slot: number; age: number; life: number; energy: number }>();
  for (let t = 0; t < ticks; t++) {
    before.clear();
    for (let i = 0; i < w.cap; i++) {
      if (w.alive[i] && w.species[i] === PREDATOR) before.set(w.id[i], { slot: i, age: w.age[i], life: w.lifespan[i], energy: w.energy[i] });
    }
    const bornBefore = w.tally.births[PREDATOR];
    stepWorld(w);
    const bornAfter = w.tally.births[PREDATOR];
    births += bornAfter >= bornBefore ? bornAfter - bornBefore : bornAfter;   // the count starts again at each record
    for (const [id, was] of before) {
      if (w.alive[was.slot] && w.id[was.slot] === id) continue;
      if (was.age + 1 > was.life) old++;
      else if (was.energy < 3) starved++;
      else other++;
    }
    const pred = w.speciesCount[PREDATOR];
    if (pred === 0) zeroTicks++;
    if (pred < minPred) minPred = pred;
    sumPred += pred; sumGraz += w.speciesCount[GRAZER];
    if ((t + 1) % every === 0) {
      let energy = 0, n = 0;
      for (let i = 0; i < w.cap; i++) if (w.alive[i] && w.species[i] === PREDATOR) { energy += w.energy[i]; n++; }
      console.log(`s${seed} t${pad(t + 1, 6)} ppl ${pad(w.speciesCount[0], 5)} grz ${pad(w.speciesCount[1], 5)} prd ${pad(pred, 4)} (mean ${pad((sumPred / every).toFixed(1), 6)}, low ${pad(minPred, 3)}, none for ${pad(zeroTicks, 4)} ticks) grzMean ${pad((sumGraz / every).toFixed(0), 4)} energy ${pad(n ? (energy / n).toFixed(0) : '-', 3)} born ${pad(births, 4)} starved ${pad(starved, 4)} old ${pad(old, 3)} other ${pad(other, 3)}`);
      starved = old = other = births = zeroTicks = 0; minPred = 1e9; sumPred = 0; sumGraz = 0;
    }
  }
  if (w.speciesCount[0] > 0 && w.speciesCount[1] > 0 && w.speciesCount[2] > 0) alive3++;
}
console.log(`all three kinds alive at the end: ${alive3} of ${seeds} seeds`);
