// The pointers on the island: the mouse, or one or two fingers. This part says what their moves mean.
// It draws nothing and knows no browser, so it can be tested without one.
//
//   one pointer that moves             a drag: the picture goes with it
//   one pointer that does not move     a click: it picks the creature under it
//   two fingers                        a pinch: the picture grows and shrinks with their distance (pinch in aim.ts)
//
// After a pinch, the finger that stays down drags on from where it is, and lifting it is no click.
import type { Point } from './aim.ts';

// What a move of a pointer asks of the picture. Places are where the browser says the pointer is.
export type Gesture =
  | { kind: 'drag'; dx: number; dy: number }                              // one pointer went dx, dy pixels
  | { kind: 'pinch'; a0: Point; b0: Point; a1: Point; b1: Point };        // two fingers: where they were, where they are

// A press that moved less than this many pixels in all is still a click: a hand is never quite still.
const STILL = 5;

export class Fingers {
  private at = new Map<number, Point>();     // every pointer that is down and followed, by its id. At most two.
  private gone = 0;                           // how many pixels the pointers went since the first one came down
  private click = false;                      // true while this press can still be a click

  // A pointer came down. A third finger is not followed.
  down(id: number, x: number, y: number): void {
    if (this.at.size >= 2) return;
    if (this.at.size === 0) {
      this.gone = 0;
      this.click = true;
    } else {
      this.click = false;                     // a second finger: this is a pinch
    }
    this.at.set(id, { x, y });
  }

  // A pointer moved. Returns what the picture must do, or null for a pointer that is not down or not followed.
  move(id: number, x: number, y: number): Gesture | null {
    const was = this.at.get(id);
    if (!was) return null;
    const now = { x, y };
    this.at.set(id, now);
    this.gone += Math.abs(x - was.x) + Math.abs(y - was.y);
    for (const [other, place] of this.at) {
      if (other !== id) return { kind: 'pinch', a0: was, b0: place, a1: now, b1: place };
    }
    return { kind: 'drag', dx: x - was.x, dy: y - was.y };
  }

  // A pointer went up. True: this was a click, a press of one pointer that did not move.
  up(id: number): boolean {
    if (!this.at.delete(id)) return false;
    return this.at.size === 0 && this.click && this.gone < STILL;
  }

  // The system took a pointer away, for example when a call comes in. What follows is no click.
  cancel(id: number): void {
    if (this.at.delete(id)) this.click = false;
  }
}
