// The parts of the picture that are plain arithmetic: the light of day and night, and the directions of the ink line.

import * as THREE from 'three';
import { expect, test } from 'vitest';
import { outward } from '../src/ui/view/paint.ts';
import { DAY_SHARE, NOON, RUSH_SECONDS, WAKE, daylight, newLight, skyStep } from '../src/ui/view/sky.ts';

test('at noon the sun stands high, shines at full power, and it is not dark', () => {
  const light = newLight();
  daylight(DAY_SHARE / 2, light);
  expect(light.sun.y).toBeGreaterThan(0.75);
  expect(light.sun.length()).toBeCloseTo(1, 6);
  expect(light.sunPower).toBeCloseTo(2.5, 6);
  expect(light.dark).toBe(0);
});

test('in the middle of the night it is dark and the moon is much weaker than the sun', () => {
  const light = newLight();
  daylight((DAY_SHARE + 1) / 2, light);
  expect(light.dark).toBe(1);
  expect(light.sunPower).toBeGreaterThan(0.2);
  expect(light.sunPower).toBeLessThan(1);
  expect(light.skyPower).toBeLessThan(1.7);
});

test('the light never jumps, also not at sunrise, at sunset and from one day to the next', () => {
  const a = newLight(), b = newLight();
  const lit = (l: typeof a) => [l.sunColour.r * l.sunPower, l.sunColour.g * l.sunPower, l.sunColour.b * l.sunPower,
    l.sun.x * l.sunPower, l.sun.y * l.sunPower, l.sun.z * l.sunPower,
    l.skyColour.r * l.skyPower, l.skyColour.g * l.skyPower, l.skyColour.b * l.skyPower, l.paper.r, l.paper.g, l.paper.b, l.dark];
  let largest = 0;
  for (let step = 0; step < 2000; step++) {
    daylight(step / 2000, a);
    daylight((step + 1) / 2000, b);          // the last step goes from the end of the night to the next sunrise
    const before = lit(a), after = lit(b);
    for (let k = 0; k < before.length; k++) largest = Math.max(largest, Math.abs(after[k] - before[k]));
  }
  expect(largest).toBeLessThan(0.05);
});

test('corners that lie at one place are pushed out in one direction, away from the middle', () => {
  const box = new THREE.BoxGeometry(2, 2, 2).toNonIndexed();     // 8 places, each used by 3 sides
  const out = outward(box);
  const position = box.attributes.position;
  for (let i = 0; i < position.count; i++) {
    const want = new THREE.Vector3(position.getX(i), position.getY(i), position.getZ(i)).normalize();
    expect(out.getX(i)).toBeCloseTo(want.x, 5);
    expect(out.getY(i)).toBeCloseTo(want.y, 5);
    expect(out.getZ(i)).toBeCloseTo(want.z, 5);
  }
});

// The sky follows the days of the world only at a slow speed. skyStep moves the time of day that is shown
// toward the time that is wanted, a little in each picture, so that the light never jumps.
test('the shown time of day follows the day of the world, also from one day to the next', () => {
  expect(skyStep(0.2, 0.25, 1)).toBeCloseTo(0.25, 12);
  expect(skyStep(0.5, 0.5, 1)).toBe(0.5);                 // the world stands still: so does the sun
  expect(skyStep(0.95, 0.05, 1)).toBeCloseTo(0.05, 12);   // the next day has begun ...
  expect(skyStep(0.95, 0.05, 0.03)).toBeCloseTo(0.97, 12);        // ... and the way there is forward, through the sunrise
  expect(skyStep(0.9, 1.05, 1)).toBeCloseTo(0.05, 12);    // a wanted time past the end of the day means the next day
});

test('the shown time of day never moves faster than one day in a second and a half', () => {
  expect(RUSH_SECONDS).toBe(1.5);
  expect(skyStep(0.1, 0.5, 0.15)).toBeCloseTo(0.2, 12);
  expect(skyStep(0.3, 0.9, 0.15)).toBeCloseTo(0.2, 12);   // the short way from 0.3 to 0.9 is back, through the sunrise
});

test('when the days pass too fast to show, the sun goes to noon by the short way and stays there', () => {
  let shown = 0.6;                                        // late afternoon: back to noon
  expect(skyStep(shown, NOON, 1 / 60)).toBeLessThan(shown);
  for (let k = 0; k < 200; k++) shown = skyStep(shown, NOON, 1 / 60);
  expect(shown).toBeCloseTo(NOON, 9);
  shown = 0.95;                                           // late night: forward to noon, over the sunrise
  expect(skyStep(shown, NOON, 1 / 60)).toBeGreaterThan(shown);
  for (let k = 0; k < 200; k++) shown = skyStep(shown, NOON, 1 / 60);
  expect(shown).toBeCloseTo(NOON, 9);
});

test('a day of the world starts in the early morning: the sun is up, low, and it is almost light', () => {
  const light = newLight();
  daylight(WAKE, light);
  expect(light.sunPower).toBeGreaterThan(2);
  expect(light.dark).toBeLessThan(0.35);
  expect(light.sun.y).toBeLessThan(0.55);                 // still low: long shadows
  daylight(WAKE + 0.5, light);                            // half a day later it is afternoon, not yet night
  expect(light.dark).toBe(0);
});
