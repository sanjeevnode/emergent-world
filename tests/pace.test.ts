// The speed of the page, said in time of the world for each second of real time.

import { expect, test } from 'vitest';
import { FIXED } from '../src/engine/config.ts';
import { SPEEDS, START_SPEED, STEP_SECONDS, rateText, showsDays, stepShare } from '../src/ui/pace.ts';

const stop = (label: string) => SPEEDS.find(s => s.label === label)!;

test('the stops of the speed slider go from slow to fast, and the last one has no limit', () => {
  for (let k = 1; k < SPEEDS.length; k++) expect(SPEEDS[k].daysPerSecond, SPEEDS[k].label).toBeGreaterThan(SPEEDS[k - 1].daysPerSecond);
  expect(SPEEDS[SPEEDS.length - 1].daysPerSecond).toBe(Infinity);
  for (const speed of SPEEDS) expect(speed.says.length, speed.label).toBeGreaterThan(5);
});

// The owner asked for the plain names on the page ("Slow", "Normal", "Fast", "Max"), not for a sentence.
// One stop was added below "Slow": only there is a day long enough to show its sunrise and its sunset.
test('the stops have plain names, and the page starts at "Normal"', () => {
  expect(SPEEDS.map(s => s.label)).toEqual(['Very slow', 'Slow', 'Normal', 'Fast', 'Max']);
  expect(SPEEDS[START_SPEED].label).toBe('Normal');
});

// One tick is one day, so "1 second is 1 year" has to mean as many ticks as the engine's year has.
test('a stop that names a year or a month means the year and the month of the engine', () => {
  const says = (text: string) => SPEEDS.find(s => s.says === text)!;
  expect(says('1 day takes 10 seconds').daysPerSecond).toBe(0.1);
  expect(says('1 second is 1 day').daysPerSecond).toBe(1);
  expect(says('1 second is 1 week').daysPerSecond).toBe(7);
  expect(says('1 second is 1 month').daysPerSecond).toBe(FIXED.yearLength / 12);
  expect(stop('Very slow').says).toBe('1 day takes 10 seconds');
  expect(stop('Slow').says).toBe('1 second is 1 day');
  expect(stop('Normal').says).toBe('1 second is 1 week');
  expect(stop('Fast').says).toBe('1 second is 1 month');
});

test('a day is shown with its sunrise and sunset only when it lasts 2 seconds or more on the screen', () => {
  expect(showsDays(0.1)).toBe(true);        // 1 day takes 10 seconds
  expect(showsDays(0.5)).toBe(true);        // 1 day takes 2 seconds
  expect(showsDays(1)).toBe(false);         // light and dark once each second would be a flicker, not a day
  expect(showsDays(360)).toBe(false);
  expect(showsDays(Infinity)).toBe(false);
  // the slowest stop is there to watch single days, and it is the only one
  expect(SPEEDS.map(s => showsDays(s.daysPerSecond))).toEqual([true, false, false, false, false]);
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

// The title card ends its line "... days since the start" with this, while the world runs.
test('the title card says how many days pass in each second', () => {
  expect(rateText(stop('Normal'), false, 7)).toBe('7 each second');
  expect(rateText(stop('Slow'), false, 1)).toBe('1 each second');
  expect(rateText(stop('Fast'), false, 30)).toBe('30 each second');
  expect(rateText(stop('Very slow'), false, 0)).toBe('1 every 10 seconds');
  // the computer cannot keep up, or the stop is "Max": what it really reaches
  expect(rateText(stop('Fast'), true, 21.4)).toBe('21 each second');
  expect(rateText(stop('Max'), false, 212.4)).toBe('212 each second');
  expect(rateText(stop('Max'), false, 2345.6)).toBe('2,346 each second');
  expect(rateText(stop('Max'), false, 4.26)).toBe('4.3 each second');
  expect(rateText(stop('Max'), false, 0)).toBe('');                     // nothing is measured yet
});
