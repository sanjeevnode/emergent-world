// The pointers on the island: one mouse pointer, or one or two fingers.
// What their moves mean: a drag, a pinch, or a click.

import { expect, test } from 'vitest';
import { Fingers } from '../src/ui/view/fingers.ts';

test('one pointer that moves is a drag by as far as it went', () => {
  const f = new Fingers();
  f.down(1, 100, 100);
  expect(f.move(1, 130, 90)).toEqual({ kind: 'drag', dx: 30, dy: -10 });
  expect(f.move(1, 135, 95)).toEqual({ kind: 'drag', dx: 5, dy: 5 });
  expect(f.up(1)).toBe(false);                      // it moved, so it is no click
});

test('a press that does not move is a click', () => {
  const f = new Fingers();
  f.down(1, 100, 100);
  expect(f.up(1)).toBe(true);
  // a hand is never quite still: a few pixels are still a click
  f.down(2, 50, 50);
  f.move(2, 52, 51);
  expect(f.up(2)).toBe(true);
});

test('a pointer that is not down does nothing: a mouse that only moves over the island', () => {
  const f = new Fingers();
  expect(f.move(1, 10, 10)).toBe(null);
  expect(f.up(1)).toBe(false);
});

test('two fingers are a pinch: each move says where both fingers were and where they are', () => {
  const f = new Fingers();
  f.down(1, 100, 200);
  f.down(2, 300, 200);
  expect(f.move(2, 340, 210)).toEqual({
    kind: 'pinch', a0: { x: 300, y: 200 }, b0: { x: 100, y: 200 }, a1: { x: 340, y: 210 }, b1: { x: 100, y: 200 },
  });
  expect(f.move(1, 80, 190)).toEqual({
    kind: 'pinch', a0: { x: 100, y: 200 }, b0: { x: 340, y: 210 }, a1: { x: 80, y: 190 }, b1: { x: 340, y: 210 },
  });
});

test('after a pinch, the finger that stays drags on from where it is, and lifting it is no click', () => {
  const f = new Fingers();
  f.down(1, 100, 200);
  f.down(2, 300, 200);
  f.move(2, 340, 210);
  expect(f.up(2)).toBe(false);
  expect(f.move(1, 110, 205)).toEqual({ kind: 'drag', dx: 10, dy: 5 });   // from its own last place: the picture does not jump
  expect(f.up(1)).toBe(false);
});

test('two fingers that tap together are no click', () => {
  const f = new Fingers();
  f.down(1, 100, 200);
  f.down(2, 300, 200);
  expect(f.up(1)).toBe(false);
  expect(f.up(2)).toBe(false);
  // the next single press is a click again
  f.down(3, 10, 10);
  expect(f.up(3)).toBe(true);
});

test('a third finger is not followed', () => {
  const f = new Fingers();
  f.down(1, 100, 200);
  f.down(2, 300, 200);
  f.down(3, 500, 500);
  expect(f.move(3, 510, 510)).toBe(null);
  expect(f.up(3)).toBe(false);
  expect(f.move(2, 320, 200)?.kind).toBe('pinch');  // the first two go on
});

test('a pointer that the system takes away is forgotten, and what follows is no click', () => {
  const f = new Fingers();
  f.down(1, 100, 100);
  f.cancel(1);
  expect(f.move(1, 120, 100)).toBe(null);
  expect(f.up(1)).toBe(false);
  // of two fingers one is taken away: the other drags on, and lifting it is no click
  f.down(2, 100, 100);
  f.down(3, 200, 100);
  f.cancel(3);
  expect(f.move(2, 104, 100)).toEqual({ kind: 'drag', dx: 4, dy: 0 });
  expect(f.up(2)).toBe(false);
});
