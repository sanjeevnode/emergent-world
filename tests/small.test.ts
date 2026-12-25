// Small windows: a phone held upright or on its side.
// There the page has room for one panel at a time: the controls, the charts, or the panel of a creature.

import { expect, test } from 'vitest';
import { SMALL_WINDOW, fitPanels, roomForCreature, togglePanel } from '../src/ui/small.ts';

const closed = () => ({ showControls: false, showCharts: false });

test('in a wide window the controls and the charts can be open together', () => {
  const open = closed();
  togglePanel(open, 'showControls', false);
  togglePanel(open, 'showCharts', false);
  expect(open).toEqual({ showControls: true, showCharts: true });
});

test('in a small window, opening one panel closes the other', () => {
  const open = closed();
  togglePanel(open, 'showControls', true);
  expect(open).toEqual({ showControls: true, showCharts: false });
  togglePanel(open, 'showCharts', true);
  expect(open).toEqual({ showControls: false, showCharts: true });
  togglePanel(open, 'showControls', true);
  expect(open).toEqual({ showControls: true, showCharts: false });
});

test('pressing the button of an open panel closes it, in any window', () => {
  for (const small of [false, true]) {
    const open = closed();
    togglePanel(open, 'showCharts', small);
    togglePanel(open, 'showCharts', small);
    expect(open).toEqual(closed());
  }
  // closing one in a wide window leaves the other open
  const both = { showControls: true, showCharts: true };
  togglePanel(both, 'showControls', false);
  expect(both).toEqual({ showControls: false, showCharts: true });
});

test('when a window becomes small while both panels are open, only the controls stay', () => {
  const open = { showControls: true, showCharts: true };
  fitPanels(open, false);
  expect(open).toEqual({ showControls: true, showCharts: true });
  fitPanels(open, true);
  expect(open).toEqual({ showControls: true, showCharts: false });
  // one open panel is left alone
  const one = { showControls: false, showCharts: true };
  fitPanels(one, true);
  expect(one).toEqual({ showControls: false, showCharts: true });
});

test('a tap on a creature in a small window closes the two panels, so that the panel of the creature has room', () => {
  const open = { showControls: true, showCharts: false };
  roomForCreature(open, false);
  expect(open).toEqual({ showControls: true, showCharts: false });
  roomForCreature(open, true);
  expect(open).toEqual(closed());
});

// The styles of the panels use the same two limits. If you change them here, change them there too.
test('a window is small when it is narrow or low', () => {
  expect(SMALL_WINDOW).toBe('(max-width: 620px), (max-height: 480px)');
});
