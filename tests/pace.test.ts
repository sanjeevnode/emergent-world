// The speed of the page, said in time of the world for each second of real time.

import { expect, test } from 'vitest';
import { FIXED } from '../src/engine/config.ts';
import { SPEEDS, START_SPEED, STEP_SECONDS, showsDays, span, speedText, stepShare } from '../src/ui/pace.ts';

const stop = (label: string) => SPEEDS.find(s => s.label === label)!;

test('the stops of the speed slider go from slow to fast, and the last one has no limit', () => {
  for (let k = 1; k < SPEEDS.length; k++) expect(SPEEDS[k].daysPerSecond, SPEEDS[k].label).toBeGreaterThan(SPEEDS[k - 1].daysPerSecond);
  expect(SPEEDS[SPEEDS.length - 1].daysPerSecond).toBe(Infinity);
  expect(SPEEDS[START_SPEED]).toBeDefined();
  for (const speed of SPEEDS) expect(speed.says.length, speed.label).toBeGreaterThan(5);
});

// One tick is one day, so "1 second is 1 year" has to mean as many ticks as the engine's year has.
test('a stop that names a year or a month means the year and the month of the engine', () => {
  const says = (text: string) => SPEEDS.find(s => s.says === text)!;
  expect(says('1 day takes 10 seconds').daysPerSecond).toBe(0.1);
  expect(says('1 second is 1 day').daysPerSecond).toBe(1);
  expect(says('1 second is 1 week').daysPerSecond).toBe(7);
  expect(says('1 second is 1 month').daysPerSecond).toBe(FIXED.yearLength / 12);
  expect(says('1 second is 1 year').daysPerSecond).toBe(FIXED.yearLength);
});

test('a day is shown with its sunrise and sunset only when it lasts 2 seconds or more on the screen', () => {
  expect(showsDays(0.1)).toBe(true);        // 1 day takes 10 seconds
  expect(showsDays(0.5)).toBe(true);        // 1 day takes 2 seconds
  expect(showsDays(1)).toBe(false);         // light and dark once each second would be a flicker, not a day
  expect(showsDays(360)).toBe(false);
  expect(showsDays(Infinity)).toBe(false);
  // the slowest stop is there to watch single days, and it is the only one
  expect(SPEEDS.map(s => showsDays(s.daysPerSecond))).toEqual([true, false, false, false, false, false]);
});

// A creature takes its step at the start of the day, in about a second. It does not float for a whole slow day.
test('at a slow speed a step is over after a second, at a fast speed it fills the day', () => {
  expect(STEP_SECONDS).toBe(1);
  expect(stepShare(0.05, 0.1)).toBeCloseTo(0.5, 12);     // half a second into a day of 10 seconds: half of the step
  expect(stepShare(0.1, 0.1)).toBeCloseTo(1, 12);
  expect(stepShare(0.7, 0.1)).toBe(1);                   // the rest of the day it stands where it went
  expect(stepShare(0.3, 1)).toBeCloseTo(0.3, 12);        // one day each second: the step takes the whole day
  expect(stepShare(0.3, 30)).toBeCloseTo(0.3, 12);
  expect(stepShare(1, Infinity)).toBe(1);
});

test('a number of days is said in days, and from one year on in years', () => {
  expect(span(1)).toBe('1 day');
  expect(span(7)).toBe('7 days');
  expect(span(5.23)).toBe('5.2 days');
  expect(span(212.4)).toBe('212 days');
  expect(span(FIXED.yearLength)).toBe('1 year');
  expect(span(FIXED.yearLength * 5.6)).toBe('5.6 years');
});

test('the line at the speed slider says what one second is right now', () => {
  const week = stop('1 week'), year = stop('1 year'), max = stop('Max');
  expect(speedText(week, false, false, 0)).toBe('1 second is 1 week');             // the world stands still: what the stop means
  expect(speedText(week, true, false, 7)).toBe('1 second is 1 week');
  expect(speedText(year, true, true, 212.4)).toBe('1 second is 212 days, not 1 year');      // the computer cannot keep up
  expect(speedText(max, false, false, 0)).toBe('as fast as this computer can');
  expect(speedText(max, true, false, 212.4)).toBe('1 second is 212 days');
  expect(speedText(max, true, false, 2000)).toBe('1 second is 5.6 years');
  expect(speedText(max, true, false, 0)).toBe('as fast as this computer can');     // nothing is measured yet
});
