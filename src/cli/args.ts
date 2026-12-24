// Reads the arguments of the compare command. Example:
//
//   npm run compare rain=0.5 seeds=8 ticks=10000
//
//   rain=0.5          the changed world has rain 0.5 from the start
//   rain=0.5@2000     ... from tick 2000
//   drought@5000      the Drought button is pressed at tick 5000 (also: plague@5000)
//   base=a=1,b=2      changes for BOTH worlds (the baseline too)
//   seeds=8           how many seeds (1 to 8) each world runs with
//   ticks=10000       how long each run is
//   last=1000         the table shows the mean over this many last ticks
//   name=text         name of the files in results/
//
// The options can also be written the usual way: --seeds 8 --ticks 10000 --base a=1,b=2.
// But PowerShell hands the words that start with -- to npm itself, so the form without dashes is the safe one.
//
// A wrong argument stops the command with a sentence that names it. It never runs with a silent default.

import { LEVERS, defaultSettings } from '../engine/config.ts';
import type { Settings } from '../engine/config.ts';
import type { SimEvent } from '../engine/events.ts';

export type CompareArgs = {
  changes: SimEvent[];     // for the changed world only
  base: SimEvent[];        // for both worlds
  seeds: number;
  ticks: number;
  last: number;
  name: string;
};

function wholeNumber(text: string | undefined, flag: string, least: number): number {
  const n = Number(text);
  if (text === undefined || text === '' || !Number.isInteger(n) || n < least) {
    throw new Error(`${flag} needs a whole number of at least ${least}, not "${text ?? ''}".`);
  }
  return n;
}

// One change, written as name=value, name=value@tick, drought@tick or plague@tick.
function parseChange(text: string): SimEvent {
  const [what, when, ...more] = text.split('@');
  if (more.length > 0) throw new Error(`"${text}" has more than one @.`);
  let tick = 0;
  if (when !== undefined) {
    tick = Number(when);
    if (when === '' || !Number.isInteger(tick) || tick < 0) throw new Error(`"${when}" is not a tick, in "${text}".`);
  }

  if (what === 'drought' || what === 'plague') return { tick, kind: what };

  const equals = what.indexOf('=');
  if (equals < 0) throw new Error(`"${text}" is not a change. Write it like rain=0.5, rain=0.5@2000 or drought@5000.`);
  const name = what.slice(0, equals), valueText = what.slice(equals + 1);
  const lever = LEVERS.find(l => l.name === name);
  if (!lever) throw new Error(`There is no lever named "${name}". The levers are: ${LEVERS.map(l => l.name).join(', ')}.`);

  // a lever that is a choice also takes the word, for example brainMode=rules
  const choice = lever.choices ? lever.choices.indexOf(valueText) : -1;
  const value = choice >= 0 ? lever.min + choice : Number(valueText);
  if (valueText === '' || Number.isNaN(value)) {
    throw new Error(`"${valueText}" is not a number, in "${text}".${lever.choices ? ` Or use one of: ${lever.choices.join(', ')}.` : ''}`);
  }
  if (value < lever.min || value > lever.max) {
    throw new Error(`${name}=${valueText} is outside the range of the lever "${name}": ${lever.min} to ${lever.max}.`);
  }
  // a choice or a count has no half steps: brainMode=1.5 would silently run as one of the two modes
  if ((lever.choices || lever.whole) && !Number.isInteger(value)) {
    throw new Error(`${name}=${valueText}: the lever "${name}" takes whole numbers only.${lever.choices ? ` Or use one of: ${lever.choices.join(', ')}.` : ''}`);
  }
  if (lever.applies === 'newWorld' && tick > 0) {
    throw new Error(`The lever "${name}" belongs to a new world. It cannot change at tick ${tick}.`);
  }
  return { tick, kind: 'set', name: lever.name, value };
}

export function parseArgs(argv: string[]): CompareArgs {
  const args: CompareArgs = { changes: [], base: [], seeds: 5, ticks: 10000, last: 1000, name: '' };
  const written: string[] = [];      // the changes as they were typed, for the default name of the files
  const all: { event: SimEvent; text: string }[] = [];
  const option = (name: string, value: string | undefined) => {
    if (name === 'seeds') args.seeds = wholeNumber(value, name, 1);
    else if (name === 'ticks') args.ticks = wholeNumber(value, name, 10);
    else if (name === 'last') args.last = wholeNumber(value, name, 10);
    else if (name === 'name') args.name = value ?? '';
    else {
      if (!value) throw new Error('base needs a list of changes, for example base=brainMode=rules,startGrazers=0.');
      for (const part of value.split(',')) {
        const event = parseChange(part);
        args.base.push(event);
        all.push({ event, text: part });
      }
    }
  };
  for (let k = 0; k < argv.length; k++) {
    const arg = argv[k];
    const plain = /^(seeds|ticks|last|name|base)=(.*)$/.exec(arg);         // seeds=8
    if (plain) option(plain[1], plain[2]);
    else if (/^--(seeds|ticks|last|name|base)$/.test(arg)) option(arg.slice(2), argv[++k]);   // --seeds 8
    else if (arg.startsWith('--')) throw new Error(`There is no option ${arg}. The options are seeds, ticks, last, name and base.`);
    else {
      const event = parseChange(arg);
      args.changes.push(event);
      all.push({ event, text: arg });
      written.push(arg);
    }
  }
  if (args.changes.length === 0) throw new Error('Give at least one change to compare against the baseline, for example rain=0.5.');
  if (args.last > args.ticks) throw new Error(`last ${args.last} is longer than the run (ticks ${args.ticks}).`);
  // a change at or after the end of the run would never happen: the two worlds would be the same, without a word
  for (const { event, text } of all) {
    if (event.tick >= args.ticks) throw new Error(`"${text}" comes at tick ${event.tick}, but the run ends at tick ${args.ticks}.`);
  }

  if (args.name === '') args.name = written.join('_');
  args.name = args.name.replace(/[^A-Za-z0-9._@-]+/g, '-').replace(/=/g, '-').replace(/^-+|-+$/g, '') || 'compare';
  return args;
}

// The settings and events of one world of the comparison.
// A lever change at tick 0 becomes part of the settings the world starts with. Everything later is an event.
export function buildArm(base: SimEvent[], changes: SimEvent[]): { settings: Settings; events: SimEvent[] } {
  const settings = defaultSettings();
  const events: SimEvent[] = [];
  for (const e of [...base, ...changes]) {
    if (e.kind === 'set' && e.tick === 0) settings[e.name] = e.value;
    else events.push(e);
  }
  events.sort((a, b) => a.tick - b.tick);
  return { settings, events };
}
