import { Vector3 } from 'three';
import { expect, test } from 'vitest';
import { groundAt, pan } from '../src/ui/view/aim.ts';

test('after a drag, the ground that was under the pointer is still under the pointer', () => {
  const target = new Vector3(12, 0, -7);            // away from the middle of the island, as after a zoom
  const zoom = 20;
  const under = groundAt(target, zoom, 100, 50);    // the ground under the pointer when the drag starts
  pan(target, zoom, 120, 60);                       // the pointer goes 120 pixels right and 60 down
  const now = groundAt(target, zoom, 220, 110);
  expect(now.x).toBeCloseTo(under.x, 6);
  expect(now.z).toBeCloseTo(under.z, 6);
});
