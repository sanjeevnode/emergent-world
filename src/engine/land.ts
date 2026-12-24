// The land: seasons, rain, plants, soil and fields.

import { FIXED, LAND } from './config.ts';
import type { World } from './world.ts';

// The season as a number from -1 (driest day) to +1 (wettest day).
// It goes up in a straight line for half a year and down for the other half.
// Why a straight line: the engine may not use Math.sin (browsers can differ in its last digit).
export function season(tick: number): number {
  const year = FIXED.yearLength;
  const part = (tick % year) / year;
  return part < 0.5 ? 4 * part - 1 : 3 - 4 * part;
}

// How much it rains in this tick. 1 is the normal amount.
export function rainNow(w: World): number {
  const s = w.settings;
  const drought = w.tick < w.droughtUntil ? FIXED.droughtFactor : 1;
  const rain = s.rain * (1 + s.seasonStrength * season(w.tick)) * drought;
  return rain > 0 ? rain : 0;
}

// One tick of growth for every land cell.
export function growLand(w: World): void {
  const s = w.settings;
  const growth = s.regrow * rainNow(w);
  const cells = w.size * w.size;

  for (let i = 0; i < cells; i++) {
    if (w.terrain[i] !== LAND) continue;
    const tilled = w.tilled[i];

    // Plants. A worked field grows much more than wild land, and more again if a skilled person worked it.
    const field = 1 + s.farmGain * tilled * (1 + s.skillGain * w.fieldSkill[i]);
    const plants = w.plants[i] + growth * w.fertility[i] * w.soil[i] * field;
    w.plants[i] = plants < FIXED.plantCap ? plants : FIXED.plantCap;

    // Soil. It gets well by itself, and a worked field wears it. So farming has a cost that shows only later.
    let soil = w.soil[i] + s.soilRecover * (1 - w.soil[i]) - s.soilWear * tilled;
    if (soil > 1) soil = 1;
    if (soil < FIXED.minSoil) soil = FIXED.minSoil;
    w.soil[i] = soil;

    // A field goes back to wild land when nobody works it.
    const faded = tilled * (1 - FIXED.tilledFade);
    w.tilled[i] = faded < FIXED.wildBelow ? 0 : faded;
  }
}
