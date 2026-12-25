// How fast the world runs on the page, said in time of the world for each second of real time.
// One tick of the engine is one day of the world. So a speed is simply a number of days for each second.

import { FIXED } from '../engine/config.ts';

export type Speed = {
  label: string;           // the short name of the stop on the slider
  says: string;            // the same as a sentence, in real time
  daysPerSecond: number;   // days of the world in one second. Infinity: as many as the computer manages.
};

// The stops of the speed slider, from slow to fast.
// A month is a twelfth of the engine's year (30 days), so that the stops stay true if the year is ever changed.
export const SPEEDS: Speed[] = [
  { label: 'Day by day', says: '1 day takes 10 seconds', daysPerSecond: 0.1 },
  { label: '1 day', says: '1 second is 1 day', daysPerSecond: 1 },
  { label: '1 week', says: '1 second is 1 week', daysPerSecond: 7 },
  { label: '1 month', says: '1 second is 1 month', daysPerSecond: FIXED.yearLength / 12 },
  { label: '1 year', says: '1 second is 1 year', daysPerSecond: FIXED.yearLength },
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

// A number of days in words: "212 days", "1 day", "5.6 years".
export function span(days: number): string {
  if (days >= FIXED.yearLength) {
    const years = (days / FIXED.yearLength).toFixed(1);
    return years === '1.0' ? '1 year' : years + ' years';
  }
  const text = days >= 10 ? days.toFixed(0) : String(Number(days.toFixed(1)));
  return text === '1' ? '1 day' : text + ' days';
}

// The line at the speed slider: what one second of real time is in the world right now.
// playing: false while the world stands still. measured: the days that really ran in each of the last seconds.
// behind: true when the computer cannot run as many days as the stop asks for.
export function speedText(speed: Speed, playing: boolean, behind: boolean, measured: number): string {
  if (!playing || measured <= 0) return speed.says;
  if (speed.daysPerSecond === Infinity) return '1 second is ' + span(measured);
  if (behind) return '1 second is ' + span(measured) + ', not ' + speed.label;
  return speed.says;
}

// How much of a creature's step is done. dayShare: the part of the running day that has passed, 0 to 1.
export function stepShare(dayShare: number, daysPerSecond: number): number {
  const secondsIntoDay = dayShare / daysPerSecond;       // 0 at Max, where a day takes no time at all
  const share = STEP_SECONDS * daysPerSecond >= 1 ? dayShare : secondsIntoDay / STEP_SECONDS;
  return share < 1 ? share : 1;
}
