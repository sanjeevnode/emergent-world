// One tick of the whole world.

import { growLand } from './land.ts';
import type { World } from './world.ts';

export function stepWorld(w: World): void {
  growLand(w);
  w.tick++;
}
