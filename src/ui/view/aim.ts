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
