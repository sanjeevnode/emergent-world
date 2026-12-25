// The time system of the page. The tick is the unit for everything:
// the speed is said as real seconds to ticks, and the sun of the picture takes a fixed number of ticks for a day and a night.

import { expect, test } from 'vitest';
import { DAY_TICKS, SPEEDS, START_SPEED, dayPart, rateText, showsDays } from '../src/ui/pace.ts';

const stop = (label: string) => SPEEDS.find(s => s.label === label)!;

// The owner asked for exactly these four names, and for a speed that is defined as real time to ticks.
test('the speed slider has the four stops Slow, Normal, Fast and Max, and the page starts at Normal', () => {
  expect(SPEEDS.map(s => s.label)).toEqual(['Slow', 'Normal', 'Fast', 'Max']);
  expect(SPEEDS[START_SPEED].label).toBe('Normal');
});

test('each stop is a number of ticks in one second of real time, and says so', () => {
  expect(SPEEDS.map(s => s.ticksPerSecond)).toEqual([1, 7, 30, Infinity]);
  expect(stop('Slow').says).toBe('1 second = 1 tick');
  expect(stop('Normal').says).toBe('1 second = 7 ticks');
  expect(stop('Fast').says).toBe('1 second = 30 ticks');
  expect(stop('Max').says).toBe('as many ticks as this computer can');
  // the owner asked for 5 to 10 ticks in a second at the usual speed
  expect(stop('Normal').ticksPerSecond).toBeGreaterThanOrEqual(5);
  expect(stop('Normal').ticksPerSecond).toBeLessThanOrEqual(10);
});

// The title card always says how real time and ticks stand to each other.
test('the title card says how many ticks one second is', () => {
  // the world stands still, or it keeps up with the stop: what the stop means
  expect(rateText(stop('Normal'), false, false, 0)).toBe('1 second = 7 ticks');
  expect(rateText(stop('Normal'), true, false, 7)).toBe('1 second = 7 ticks');
  expect(rateText(stop('Slow'), true, false, 1)).toBe('1 second = 1 tick');
  expect(rateText(stop('Max'), false, false, 0)).toBe('as many ticks as this computer can');
  // the computer cannot keep up, or the stop is Max: what it really reaches
  expect(rateText(stop('Fast'), true, true, 21.4)).toBe('1 second = 21 ticks');
  expect(rateText(stop('Max'), true, false, 212.4)).toBe('1 second = 212 ticks');
  expect(rateText(stop('Max'), true, false, 2345.6)).toBe('1 second = 2,346 ticks');
  expect(rateText(stop('Max'), true, false, 4.26)).toBe('1 second = 4.3 ticks');
  expect(rateText(stop('Max'), true, false, 1)).toBe('1 second = 1 tick');
  expect(rateText(stop('Max'), true, false, 0)).toBe('as many ticks as this computer can');     // nothing is measured yet
});

// Day and night are only in the picture. One day and one night together take 24 ticks: one tick is like one hour for the sun.
test('one day and night of the picture takes 24 ticks', () => {
  expect(DAY_TICKS).toBe(24);
  expect(dayPart(0, 0)).toBe(0);                         // the first tick of a day
  expect(dayPart(12, 0)).toBeCloseTo(0.5, 12);           // half a day later
  expect(dayPart(6, 0.5)).toBeCloseTo(6.5 / 24, 12);     // half way through the seventh tick
  expect(dayPart(24, 0)).toBe(0);                        // the next day begins
  expect(dayPart(24 * 15 + 3, 0)).toBeCloseTo(3 / 24, 12);
  expect(dayPart(23, 1)).toBeCloseTo(1, 12);             // the very end of a day
});

test('the picture shows day and night only when a day lasts 2 seconds or more on the screen', () => {
  expect(showsDays(1)).toBe(true);          // Slow: a day takes 24 seconds
  expect(showsDays(7)).toBe(true);          // Normal: a day takes about three and a half seconds
  expect(showsDays(12)).toBe(true);         // a day of exactly 2 seconds
  expect(showsDays(30)).toBe(false);        // Fast: light and dark more than once a second would be a flicker
  expect(showsDays(Infinity)).toBe(false);
  expect(SPEEDS.map(s => showsDays(s.ticksPerSecond))).toEqual([true, true, false, false]);
});
