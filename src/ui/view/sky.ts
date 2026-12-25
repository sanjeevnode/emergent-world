// The sky over the island: the light of day and night, and the clouds.
// Day and night are only for the eye. The rules of the world do not know them: one tick is a whole day.
// The picture gives them a fixed length in ticks (DAY_TICKS in pace.ts): at the speeds "Slow" and "Normal"
// the sun rises and sets once in each such day. When the days pass too fast for that, the sun stays at noon
// (see showsDays in pace.ts).
// The clouds do mean something: the more it rains now, the more of them there are.

import * as THREE from 'three';
import { cloud } from './models.ts';
import { PAINT } from './palette.ts';
import { painted } from './paint.ts';
import { place } from './props.ts';
import { fleck } from './terrain.ts';

// ---------------------------------------------------------------------------------------------- day and night
export const DAY_SHARE = 0.72;      // the part of a day and a night that is day
export const NOON = DAY_SHARE / 2;
export const RUSH_SECONDS = 1.5;    // the shown time of day never moves faster than one whole day in this many seconds
// The first tick of a day of the picture is at this time of day: in the early morning, a little after sunrise.
// Why not at sunrise itself: at that moment it is still dark, and a new world would start as a black picture.
export const WAKE = 0.08;

const SUN_POWER = 2.5, MOON_POWER = 0.7;
const SKY_POWER = 1.7, NIGHT_SKY_POWER = 1.5;
const SUN_TURN = Math.atan2(-1, 0.35);            // at noon the sun stands to the upper left of the picture
const SUN_SWEEP = 100 * Math.PI / 180;            // and from sunrise to sunset it goes round by this much
const LOW = 18 * Math.PI / 180, HIGH = 52 * Math.PI / 180;      // how high the sun stands at the ends of the day and at noon
const MOON_AT = new THREE.Vector3(0.7, 1.05, -0.4).normalize();

// What the lamps of the picture are set to at one moment.
export type Light = {
  sun: THREE.Vector3;               // the direction to the sun, or at night to the moon. Length 1.
  sunColour: THREE.Color;
  sunPower: number;
  skyColour: THREE.Color;           // the light from above that also reaches the shadows
  groundColour: THREE.Color;        // and the weaker light from below
  skyPower: number;
  paper: THREE.Color;               // the sheet around the island
  dark: number;                     // 0 in the day, 1 in the night, between them at dawn and dusk
};

export function newLight(): Light {
  return {
    sun: new THREE.Vector3(0, 1, 0), sunColour: new THREE.Color(), sunPower: 0,
    skyColour: new THREE.Color(), groundColour: new THREE.Color(), skyPower: 0,
    paper: new THREE.Color(), dark: 0,
  };
}

// 0 below `from`, 1 above `to`, and a soft curve between them. Works also when `from` is the larger one.
function ramp(from: number, to: number, x: number): number {
  const t = Math.min(1, Math.max(0, (x - from) / (to - from)));
  return t * t * (3 - 2 * t);
}

const scratch = new THREE.Color();

// The light at one moment. phase: 0 = sunrise, DAY_SHARE = sunset, 1 = the next sunrise.
// Sun and moon change places while their power is 0, so the eye never sees a jump.
export function daylight(phase: number, out: Light): void {
  const p = phase - Math.floor(phase);
  if (p < DAY_SHARE) {
    const day = p / DAY_SHARE;                                  // 0 at sunrise, 1 at sunset
    const up = Math.sin(Math.PI * day);                         // how high the sun stands, 0 to 1
    const lift = LOW + (HIGH - LOW) * up;
    const turn = SUN_TURN + (day - 0.5) * SUN_SWEEP;
    out.sun.set(Math.cos(lift) * Math.sin(turn), Math.sin(lift), Math.cos(lift) * Math.cos(turn));
    out.sunPower = SUN_POWER * ramp(0, 0.1, day) * ramp(1, 0.9, day);
    out.sunColour.set(PAINT.dawn).lerp(scratch.set(PAINT.sun), ramp(0, 0.5, up));    // orange when it is low
    out.dark = 1 - ramp(0, 0.16, day) * ramp(1, 0.84, day);
  } else {
    const night = (p - DAY_SHARE) / (1 - DAY_SHARE);
    out.sun.copy(MOON_AT);
    out.sunPower = MOON_POWER * ramp(0, 0.15, night) * ramp(1, 0.85, night);
    out.sunColour.set(PAINT.moon);
    out.dark = 1;
  }
  out.skyColour.set(PAINT.sky).lerp(scratch.set(PAINT.nightSky), out.dark);
  out.groundColour.set(PAINT.ground).lerp(scratch.set(PAINT.nightGround), out.dark);
  out.skyPower = SKY_POWER + (NIGHT_SKY_POWER - SKY_POWER) * out.dark;
  out.paper.set(PAINT.paper).lerp(scratch.set(PAINT.nightPaper), out.dark);
}

// The time of day that the picture shows next. A time of day is a part of a day: 0 = sunrise, 1 = the next sunrise.
// shown: what it shows now. wanted: what it should show. seconds: the time since the last picture.
// It goes there by the short way, forward or back. While the sky follows the days of the world, that is a small
// step forward in each picture, also from the end of one day into the next.
// It never moves faster than one day in RUSH_SECONDS, so the light never jumps.
export function skyStep(shown: number, wanted: number, seconds: number): number {
  let way = (wanted - Math.floor(wanted)) - (shown - Math.floor(shown));      // -1 to 1
  if (way > 0.5) way -= 1;
  if (way < -0.5) way += 1;                             // now the short way, -0.5 to 0.5
  const most = seconds / RUSH_SECONDS;
  if (way > most) way = most;
  if (way < -most) way = -most;
  const next = shown + way;
  return next - Math.floor(next);
}

// ---------------------------------------------------------------------------------------------- clouds
const MOST_CLOUDS = 14;
const WIND = 1.1;                   // cells a cloud drifts in one second
const MARGIN = 26;                  // how far outside the island a cloud comes and goes, in cells

// How much of the sky is clouded for this much rain, 0 to 1. Normal rain (1) gives half of the clouds.
export function cloudCover(rain: number): number {
  return Math.min(1, rain / 2);
}

export class Clouds {
  readonly mesh: THREE.InstancedMesh;
  private size: number;
  private seed: number;
  private grown = new Float32Array(MOST_CLOUDS);     // how far each cloud has grown, 0 to 1
  private solid: THREE.MeshLambertMaterial;

  constructor(size: number, seed: number) {
    this.size = size;
    this.seed = seed;
    const shape = cloud();
    // A cloud is drawn twice: first only its depth, then its colour, half clear.
    // Without the first pass the far side of a cloud would show through its near side.
    const all = shape.attributes.position.count;
    shape.addGroup(0, all, 0);
    shape.addGroup(0, all, 1);
    this.solid = painted(new THREE.MeshLambertMaterial({ vertexColors: true, transparent: true, depthWrite: false }));
    this.mesh = new THREE.InstancedMesh(shape, [new THREE.MeshBasicMaterial({ colorWrite: false }), this.solid], MOST_CLOUDS);
    this.mesh.castShadow = true;        // the shadow of a cloud wanders over the land
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 1;          // after everything else, so that the land is already there behind a cloud
  }

  // cover: how much of the sky is clouded, 0 to 1. seconds: the time on the sky's clock.
  // step: seconds since the last call. Clouds come and go over a few seconds. A large step sets them at once.
  // see: how well the clouds are seen, 0 to 1. Zoomed in they fade, so that they do not hide what the user looks at.
  update(cover: number, seconds: number, step: number, see: number): void {
    const reach = this.size * Math.SQRT1_2 + MARGIN;         // from the middle of the island to where a cloud turns round
    const grow = Math.min(1, step * 0.4);
    for (let k = 0; k < MOST_CLOUDS; k++) {
      const wanted = Math.min(1, Math.max(0, cover * MOST_CLOUDS - k));
      this.grown[k] += (wanted - this.grown[k]) * grow;

      const dice = k * 97 + this.seed;
      const speed = WIND * (0.7 + 0.6 * fleck(dice + 3));
      let along = (fleck(dice + 13) * 2 * reach + speed * seconds) % (2 * reach) - reach;     // with the wind
      const across = (fleck(dice + 7) - 0.5) * this.size * 1.3;
      // it grows where it comes in and shrinks where it leaves, so that it never pops up or vanishes
      const ends = Math.min(1, (reach - Math.abs(along)) / 14);
      const scale = (1.7 + 1.5 * fleck(dice + 11)) * this.size / 128 * this.grown[k] * ends * (2 - ends);
      // the wind blows from the left of the picture to the right: that is the direction (1, 0, -1) on the ground
      place(this.mesh, k,
        (along + across) * Math.SQRT1_2, 12 + 5 * fleck(dice + 5), (across - along) * Math.SQRT1_2,
        Math.max(scale, 0.0001), Math.PI / 4 + (fleck(dice + 17) - 0.5) * 0.5);
    }
    this.mesh.instanceMatrix.needsUpdate = true;
    this.solid.opacity = 0.2 + 0.65 * see;
  }

  dispose(): void {
    this.mesh.geometry.dispose();
    for (const material of this.mesh.material as THREE.Material[]) material.dispose();
    this.mesh.dispose();
  }
}
