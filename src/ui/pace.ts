// How fast the world runs on the page, said in time of the world for each second of real time.
// One tick of the engine is one day of the world. So a speed is simply a number of days for each second.

import { FIXED } from '../engine/config.ts';

export type Speed = {
  label: string;           // the name of the stop, as the page shows it
  says: string;            // what the stop means in real time. The page shows it when the pointer rests on the slider.
  daysPerSecond: number;   // days of the world in one second. Infinity: as many as the computer manages.
};

// The stops of the speed slider, from slow to fast.
// The page shows the plain names: the owner asked for them. One stop was added below "Slow", because only there
// a day is long enough to show its sunrise and its sunset (see showsDays).
// A month is a twelfth of the engine's year (30 days), so that the stops stay true if the year is ever changed.
export const SPEEDS: Speed[] = [
  { label: 'Very slow', says: '1 day takes 10 seconds', daysPerSecond: 0.1 },
  { label: 'Slow', says: '1 second is 1 day', daysPerSecond: 1 },
  { label: 'Normal', says: '1 second is 1 week', daysPerSecond: 7 },
  { label: 'Fast', says: '1 second is 1 month', daysPerSecond: FIXED.yearLength / 12 },
  { label: 'Max', says: 'as fast as this computer can', daysPerSecond: Infinity },
];

// The stop the page starts with.
export const START_SPEED = 2;

// The picture shows a day with its sunrise and its sunset only when the day lasts at least this long on the screen.
// Why: a faster change from light to dark would be a flicker, not a day.
export const SHOW_DAY_SECONDS = 2;

export function showsDays(daysPerSecond: number): boolean {
  return daysPerSecond > 0 && 1 / daysPerSecond >= SHOW_DAY_SECONDS;
}

// A creature takes its step at the start of a day, and the picture shows that step for at most this many seconds.
// Why: at a slow speed it would otherwise float through the air for the whole day.
export const STEP_SECONDS = 1;

// How fast the days pass right now, for the line "... days since the start" of the title card:
// "7 each second", or "1 every 10 seconds" at the slowest stop.
// measured: the days that really ran in each of the last seconds. behind: true when the computer cannot run
// as many days as the stop asks for. Then, and at "Max", the line says what the computer reaches.
// It is empty when there is nothing to say yet.
export function rateText(speed: Speed, behind: boolean, measured: number): string {
  if (speed.daysPerSecond === Infinity || behind) {
    if (measured <= 0) return '';
    const days = measured >= 10 ? Math.round(measured).toLocaleString('en') : String(Math.round(measured * 10) / 10);
    return days + ' each second';
  }
  if (speed.daysPerSecond >= 1) return speed.daysPerSecond + ' each second';
  return '1 every ' + Math.round(1 / speed.daysPerSecond) + ' seconds';
}

// How much of a creature's step is done. dayShare: the part of the running day that has passed, 0 to 1.
export function stepShare(dayShare: number, daysPerSecond: number): number {
  const secondsIntoDay = dayShare / daysPerSecond;       // 0 at Max, where a day takes no time at all
  const share = STEP_SECONDS * daysPerSecond >= 1 ? dayShare : secondsIntoDay / STEP_SECONDS;
  return share < 1 ? share : 1;
}
