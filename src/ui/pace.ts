// The time system of the page. The tick is the unit for everything.
// One tick is one step of the world (what a creature does takes one or more of them). Real time comes in only here:
// a speed is a number of ticks in one second of real time.

export type Speed = {
  label: string;            // the name of the stop, as the page shows it
  says: string;             // what the stop means: real time to ticks
  ticksPerSecond: number;   // Infinity: as many as the computer manages
};

// The stops of the speed slider, from slow to fast. The owner asked for these four names,
// and for a usual speed of 5 to 10 ticks in a second.
export const SPEEDS: Speed[] = [
  { label: 'Slow', says: '1 second = 1 tick', ticksPerSecond: 1 },
  { label: 'Normal', says: '1 second = 7 ticks', ticksPerSecond: 7 },
  { label: 'Fast', says: '1 second = 30 ticks', ticksPerSecond: 30 },
  { label: 'Max', says: 'as many ticks as this computer can', ticksPerSecond: Infinity },
];

// The stop the page starts with.
export const START_SPEED = 1;

// How real time and ticks stand to each other right now, for the title card: "1 second = 7 ticks".
// playing: false while the world stands still. measured: the ticks that really ran in each of the last seconds.
// behind: true when the computer cannot run as many ticks as the stop asks for.
// While the world runs at "Max", or cannot keep up, the line says what the computer really reaches.
export function rateText(speed: Speed, playing: boolean, behind: boolean, measured: number): string {
  const real = playing && measured > 0 && (speed.ticksPerSecond === Infinity || behind);
  if (!real) return speed.says;
  const ticks = measured >= 10 ? Math.round(measured).toLocaleString('en') : String(Math.round(measured * 10) / 10);
  return '1 second = ' + ticks + (ticks === '1' ? ' tick' : ' ticks');
}

// ---------------------------------------------------------------------------------------------- day and night
// Day and night are only in the picture: the rules of the world do not know them.
// One day and one night together take this many ticks. So one tick is like one hour for the sun.
export const DAY_TICKS = 24;

// The time of day as a part of a day: 0 at the first tick of a day, 1 at the first tick of the next.
// tick: the tick that runs next. tickShare: the part of that tick that has already passed on the screen, 0 to 1.
export function dayPart(tick: number, tickShare: number): number {
  return (tick % DAY_TICKS + tickShare) / DAY_TICKS;
}

// The picture shows a day with its sunrise and its sunset only when the day lasts at least this long on the screen.
// Why: a faster change from light to dark would be a flicker, not a day. Then the light stays at noon.
export const SHOW_DAY_SECONDS = 2;

export function showsDays(ticksPerSecond: number): boolean {
  return ticksPerSecond > 0 && DAY_TICKS / ticksPerSecond >= SHOW_DAY_SECONDS;
}
