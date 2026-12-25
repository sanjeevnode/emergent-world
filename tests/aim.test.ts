import { Vector3 } from 'three';
import { expect, test } from 'vitest';
import { groundAt, pan, pinch, zoomAt } from '../src/ui/view/aim.ts';

test('after a drag, the ground that was under the pointer is still under the pointer', () => {
  const target = new Vector3(12, 0, -7);            // away from the middle of the island, as after a zoom
  const zoom = 20;
  const under = groundAt(target, zoom, 100, 50);    // the ground under the pointer when the drag starts
  pan(target, zoom, 120, 60);                       // the pointer goes 120 pixels right and 60 down
  const now = groundAt(target, zoom, 220, 110);
  expect(now.x).toBeCloseTo(under.x, 6);
  expect(now.z).toBeCloseTo(under.z, 6);
});

test('after a zoom, the ground that was under the pointer is still under the pointer', () => {
  const target = new Vector3(-20, 0, 9);
  const under = groundAt(target, 12, -150, 80);
  zoomAt(target, 12, 30, -150, 80);                 // from 12 to 30 pixels for a cell, with the pointer at -150, 80
  const now = groundAt(target, 30, -150, 80);
  expect(now.x).toBeCloseTo(under.x, 6);
  expect(now.z).toBeCloseTo(under.z, 6);
});

// Two fingers on a phone. Places are pixels from the middle of the picture.
test('two fingers that move apart make the picture larger, and the ground under each finger stays under it', () => {
  const target = new Vector3(5, 0, 14);
  const a0 = { x: -60, y: 20 }, b0 = { x: 80, y: -40 };
  // the fingers go apart to one and a half times their distance, and both go 30 right and 20 up on the way
  const mx = 10, my = -10;
  const a1 = { x: mx + (a0.x - mx) * 1.5 + 30, y: my + (a0.y - my) * 1.5 - 20 };
  const b1 = { x: mx + (b0.x - mx) * 1.5 + 30, y: my + (b0.y - my) * 1.5 - 20 };
  const underA = groundAt(target, 10, a0.x, a0.y), underB = groundAt(target, 10, b0.x, b0.y);
  const zoom = pinch(target, 10, a0, b0, a1, b1, 1, 100);
  expect(zoom).toBeCloseTo(15, 6);
  const nowA = groundAt(target, zoom, a1.x, a1.y), nowB = groundAt(target, zoom, b1.x, b1.y);
  expect(nowA.x).toBeCloseTo(underA.x, 6);
  expect(nowA.z).toBeCloseTo(underA.z, 6);
  expect(nowB.x).toBeCloseTo(underB.x, 6);
  expect(nowB.z).toBeCloseTo(underB.z, 6);
});

test('two fingers that move together make the picture smaller', () => {
  const target = new Vector3(0, 0, 0);
  const zoom = pinch(target, 20, { x: -100, y: 0 }, { x: 100, y: 0 }, { x: -50, y: 0 }, { x: 50, y: 0 }, 1, 100);
  expect(zoom).toBeCloseTo(10, 6);
  expect(target.x).toBeCloseTo(0, 6);               // the middle of the fingers did not move, so the middle of the picture stays
  expect(target.z).toBeCloseTo(0, 6);
});

test('a pinch stops at the limits of the zoom, and the ground under the middle of the fingers still stays there', () => {
  for (const [a1, b1, limit] of [[{ x: -400, y: 60 }, { x: 400, y: 60 }, 40], [{ x: -1, y: 60 }, { x: 3, y: 60 }, 8]] as const) {
    const target = new Vector3(3, 0, -4);
    const a0 = { x: -40, y: 0 }, b0 = { x: 40, y: 0 };
    const under = groundAt(target, 20, 0, 0);       // the ground under the middle of the fingers
    const zoom = pinch(target, 20, a0, b0, a1, b1, 8, 40);
    expect(zoom).toBe(limit);
    const now = groundAt(target, zoom, (a1.x + b1.x) / 2, (a1.y + b1.y) / 2);
    expect(now.x).toBeCloseTo(under.x, 6);
    expect(now.z).toBeCloseTo(under.z, 6);
  }
});

test('two fingers on one point give no size to compare: the zoom stays, and the picture goes with the fingers', () => {
  const target = new Vector3(0, 0, 0);
  const under = groundAt(target, 20, 10, 10);
  const zoom = pinch(target, 20, { x: 10, y: 10 }, { x: 10, y: 10 }, { x: 60, y: 30 }, { x: 60, y: 30 }, 1, 100);
  expect(zoom).toBe(20);
  const now = groundAt(target, 20, 60, 30);
  expect(now.x).toBeCloseTo(under.x, 6);
  expect(now.z).toBeCloseTo(under.z, 6);
});
