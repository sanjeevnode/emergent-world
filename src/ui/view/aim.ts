// Where the camera looks: the arithmetic between pixels on the screen and places on the ground.
// Nothing is drawn here, so this part can be tested without a browser.

import { Vector3 } from 'three';

export const TURN = Math.PI / 4;                 // the camera looks at a corner of the island
export const TILT = 33 * Math.PI / 180;          // and this far down from the horizon

// The point on the ground (height 0) that is drawn px, py screen pixels from the middle of the picture,
// when `target` is in the middle and one cell is `zoom` pixels wide.
export function groundAt(target: Vector3, zoom: number, px: number, py: number): Vector3 {
  const right = px / zoom;
  const away = -py / (zoom * Math.sin(TILT));    // a step away from the viewer looks shorter, because of the tilt
  return new Vector3(
    target.x + right * Math.cos(TURN) - away * Math.sin(TURN),
    0,
    target.z - right * Math.sin(TURN) - away * Math.cos(TURN),
  );
}

// Moves the target so that the picture shifts by dx, dy screen pixels: the ground follows the pointer.
export function pan(target: Vector3, zoom: number, dx: number, dy: number): void {
  const to = groundAt(target, zoom, dx, dy);     // read before the target changes
  target.x += target.x - to.x;
  target.z += target.z - to.z;
}

// Changes the zoom from `from` to `to` pixels for one cell, and moves the target so that the ground that is
// drawn px, py pixels from the middle of the picture stays where it is. So a zoom goes toward the pointer.
export function zoomAt(target: Vector3, from: number, to: number, px: number, py: number): void {
  const before = groundAt(target, from, px, py), after = groundAt(target, to, px, py);
  target.x += before.x - after.x;
  target.z += before.z - after.z;
}

export type Point = { x: number; y: number };

// Two fingers on the screen went from a0 and b0 to a1 and b1 (pixels from the middle of the picture).
// Moves the target and returns the new zoom, so that the ground under the fingers stays under them:
// the picture grows by as much as the fingers went apart, and it goes with the middle of the two fingers.
// least, most: the limits of the zoom. At a limit the size stays, and the picture still goes with the fingers.
export function pinch(target: Vector3, zoom: number, a0: Point, b0: Point, a1: Point, b1: Point, least: number, most: number): number {
  const before = Math.hypot(b0.x - a0.x, b0.y - a0.y), after = Math.hypot(b1.x - a1.x, b1.y - a1.y);
  // two fingers on one point have no distance to compare, so the size stays
  const grow = before > 1 && after > 1 ? after / before : 1;
  const to = Math.min(most, Math.max(least, zoom * grow));
  const fromX = (a0.x + b0.x) / 2, fromY = (a0.y + b0.y) / 2;
  zoomAt(target, zoom, to, fromX, fromY);                                     // the ground under the middle of the fingers stays there
  pan(target, to, (a1.x + b1.x) / 2 - fromX, (a1.y + b1.y) / 2 - fromY);       // and then goes with the middle
  return to;
}
