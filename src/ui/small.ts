// Small windows: a phone held upright (a narrow window) or on its side (a low window).
// In a wide window each panel has its own place at the edge of the window. In a small one there is no room for that:
// the controls, the charts and the panel of a creature share one place, and one of them is shown at a time.
//
// The two limits stand here and in the styles of the panels. If you change them, change them in both places:
// look for "max-width: 620px" (narrow) and "max-height: 480px" (low) in the .svelte files.
export const SMALL_WINDOW = '(max-width: 620px), (max-height: 480px)';

// Is the window a small one right now?
export function isSmallWindow(): boolean {
  return typeof matchMedia === 'function' && matchMedia(SMALL_WINDOW).matches;
}

// The two panels that the bottom bar opens and closes.
export type Open = { showControls: boolean; showCharts: boolean };

// A press on a button of the bottom bar: opens the panel `which`, or closes it when it is open.
// small: the window is a small one. There, opening one panel closes the other.
export function togglePanel(open: Open, which: keyof Open, small: boolean): void {
  const show = !open[which];
  if (show && small) {
    open.showControls = false;
    open.showCharts = false;
  }
  open[which] = show;
}

// Call when the window has changed its size. A window that became small keeps the controls and closes the charts.
export function fitPanels(open: Open, small: boolean): void {
  if (small && open.showControls && open.showCharts) open.showCharts = false;
}

// Call when a creature was picked. In a small window the two panels close, so that the panel of the creature has room.
export function roomForCreature(open: Open, small: boolean): void {
  if (!small) return;
  open.showControls = false;
  open.showCharts = false;
}
