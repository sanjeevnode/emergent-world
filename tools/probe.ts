// A tuning probe: runs worlds with changed numbers and prints a few lines of their history for each seed.
// It can change numbers that are not levers, which the compare command cannot. Nothing is saved.
//
//   node tools/probe.ts 6000 seeds=3 rows=3 seasonStrength=1 F.yearLength=300 D.costTick=0.3
//
// First the number of ticks, then name=value pairs: a lever name sets a lever. P.x, G.x and D.x set a number in the
// row of the person, the grazer and the predator (the letter D is for the dark animal). F.x sets a FIXED number,
// I.x an INSTINCT_START number, R.x a RULES_DRIVES number. seeds=3 runs seeds 1 to 3, rows=5 prints 5 lines for each.
// R.ownKind, R.prey and R.flee change nothing here: the engine reads those three once, when it is loaded.
// shortcut: it writes into the constants of config.ts with a cast, so it is not type-checked. A tool for tuning only.
import { FIXED, INSTINCT_START, RULES_DRIVES, SPECIES, defaultSettings } from '../src/engine/config.ts';
import { runWorld } from '../src/engine/run.ts';

const ticks = Number(process.argv[2] ?? 10000);
const settings: Record<string, number> = { ...defaultSettings() };
let seeds = 2, rows = 5;
for (const arg of process.argv.slice(3)) {
  const [k, v] = arg.split('=');
  const value = Number(v);
  if (k === 'seeds') seeds = value;
  else if (k === 'rows') rows = value;
  else if (k.startsWith('P.')) (SPECIES[0] as any)[k.slice(2)] = value;
  else if (k.startsWith('G.')) (SPECIES[1] as any)[k.slice(2)] = value;
  else if (k.startsWith('D.')) (SPECIES[2] as any)[k.slice(2)] = value;
  else if (k.startsWith('F.')) (FIXED as any)[k.slice(2)] = value;
  else if (k.startsWith('I.')) (INSTINCT_START as any)[k.slice(2)] = value;
  else if (k.startsWith('R.')) (RULES_DRIVES as any)[k.slice(2)] = value;
  else if (k in settings) settings[k] = value;
  else throw new Error('unknown ' + k);
}
for (let seed = 1; seed <= seeds; seed++) {
  const t0 = performance.now();
  const w = runWorld(seed, settings as any, [], ticks);
  const h = w.history;
  const every = Math.max(1, Math.floor(h.length / rows));
  const pick = [];
  for (let k = every - 1; k < h.length; k += every) pick.push(h[k]);
  for (const m of pick) {
    console.log(`s${seed} t${String(m.tick).padStart(6)} ppl ${String(m.people).padStart(5)} grz ${String(m.grazers).padStart(5)} prd ${String(m.predators).padStart(4)} settled ${m.settledShare.toFixed(2)} work ${m.workShare.toFixed(2)} wealth ${m.meanWealth.toFixed(0).padStart(4)} gini ${m.gini.toFixed(2)} vill ${String(m.villages).padStart(2)} big ${String(m.largestVillage).padStart(4)} skill ${m.meanSkill.toFixed(2)}/${m.maxSkill.toFixed(1)} tilled ${String(m.tilledCells).padStart(5)} sick ${m.sick} killed ${m.killed}`);
  }
  console.log(`s${seed} done in ${((performance.now() - t0) / 1000).toFixed(1)} s, collapses ${w.collapses}`);
}
