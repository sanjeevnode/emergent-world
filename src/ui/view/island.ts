// The picture of the world: a small 3D island on white paper, seen from above at a slant.
// This file owns the renderer, the light, the sky, the camera and the pointer (drag to move, wheel or two fingers to zoom).
// It only reads the world. It never changes it.

import * as THREE from 'three';
import { rainNow } from '../../engine/land.ts';
import type { World } from '../../engine/world.ts';
import { TILT, TURN, groundAt, pan, pinch, zoomAt } from './aim.ts';
import { Fingers } from './fingers.ts';
import type { Gesture } from './fingers.ts';
import { Critters } from './critters.ts';
import { PAINT } from './palette.ts';
import { setInk } from './paint.ts';
import { Props } from './props.ts';
import { Clouds, NOON, cloudCover, daylight, newLight, skyStep } from './sky.ts';
import type { Light } from './sky.ts';
import { Terrain } from './terrain.ts';

const FAR = 600;                          // distance of the camera. With no perspective it only has to be "outside the island".
const MAX_ZOOM = 130;                     // screen pixels for one cell, at most
const REPAINT_MS = 100;                   // the ground colours follow the world at most this often
const INK_WIDE = 1.5;                     // the ink line in screen pixels when zoomed in. Zoomed out it gets thinner.

// The light at noon. Its sun is where the sun stands for someone who asked for less motion.
function noonLight(): Light {
  const light = newLight();
  daylight(NOON, light);
  return light;
}

export class IslandView {
  needsRender = true;                     // true when the picture on screen is out of date
  onPick: ((slot: number) => void) | null = null;   // called after a click on the island, with the creature under it or -1

  private canvas: HTMLCanvasElement;
  private renderer: THREE.WebGLRenderer;
  private scene = new THREE.Scene();
  private camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 1, FAR * 2);
  private sun = new THREE.DirectionalLight(PAINT.sun, 2.5);
  private skyLamp = new THREE.HemisphereLight(PAINT.sky, PAINT.ground, 1.7);
  private light = newLight();
  private skyAt = NOON;                   // the time of day that the picture shows: 0 = sunrise, 1 = the next sunrise
  private skyFresh = true;                // true for a new world: its sky starts at the wanted time of day, without a slide
  private windClock = 0;                  // how long the clouds have drifted, in milliseconds. It runs only while the world runs.
  // Someone who has asked their system for less motion gets clouds that stand still, and a sun that keeps its place:
  // if they switch day and night on, these are only a change of light, and no shadow moves over the land.
  private calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  private noonSun = noonLight().sun;
  private terrain: Terrain | null = null;
  private props: Props | null = null;
  private critters: Critters | null = null;
  private clouds: Clouds | null = null;
  private shownTick = -1;                 // what the creatures on screen were last drawn from
  private shownAlpha = -1;
  private world: World | null = null;
  private selected = -1;                  // slot of the creature that is being inspected
  private spot = new THREE.Vector3();

  private target = new THREE.Vector3();   // the point on the ground in the middle of the screen
  private zoom = 4;                       // screen pixels for one cell
  private fitZoom = 4;
  private size = 128;
  private width = 1;
  private height = 1;
  private paintedTick = -1;
  private paintedAt = 0;
  private fingers = new Fingers();        // the pointers that are down on the island, and what their moves mean
  private stop: (() => void)[] = [];

  // Throws if the browser has no WebGL. The page shows a sentence then.
  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas;
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    this.renderer.setClearColor(PAINT.paper, 1);
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;

    // Warm sun from the upper left, cool light from the sky. A place in shadow gets only the sky, so shadows are violet.
    this.scene.add(this.skyLamp);
    this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(2048, 2048);
    this.sun.shadow.bias = -0.0006;
    this.sun.shadow.normalBias = 0.04;
    this.scene.add(this.sun, this.sun.target);

    const on = <K extends keyof HTMLElementEventMap>(type: K, fn: (e: HTMLElementEventMap[K]) => void, options?: AddEventListenerOptions) => {
      canvas.addEventListener(type, fn, options);
      this.stop.push(() => canvas.removeEventListener(type, fn, options));
    };
    // One pointer drags the picture, two fingers zoom it, and a press that did not move is a click (fingers.ts).
    on('pointerdown', e => {
      canvas.setPointerCapture(e.pointerId);
      this.fingers.down(e.pointerId, e.clientX, e.clientY);
    });
    on('pointermove', e => {
      const gesture = this.fingers.move(e.pointerId, e.clientX, e.clientY);
      if (!gesture) return;
      if (gesture.kind === 'drag') this.moveBy(gesture.dx, gesture.dy);
      else this.pinchBy(gesture);
    });
    on('pointerup', e => {
      // a click picks the creature under it
      if (this.fingers.up(e.pointerId)) this.onPick?.(this.pick(e.clientX, e.clientY));
    });
    on('pointercancel', e => this.fingers.cancel(e.pointerId));
    on('wheel', e => {
      e.preventDefault();
      this.zoomBy(Math.exp(-e.deltaY * 0.0015), e.clientX, e.clientY);
    }, { passive: false });
    on('keydown', e => {
      const step = 60;
      if (e.key === 'ArrowLeft') this.moveBy(step, 0);
      else if (e.key === 'ArrowRight') this.moveBy(-step, 0);
      else if (e.key === 'ArrowUp') this.moveBy(0, step);
      else if (e.key === 'ArrowDown') this.moveBy(0, -step);
      else if (e.key === '+' || e.key === '=') this.zoomBy(1.25);
      else if (e.key === '-') this.zoomBy(0.8);
      else if (e.key === '0') this.fit();
      else return;
      e.preventDefault();
    });

    this.resize();
  }

  // Builds the ground and everything on it for a new world.
  setWorld(w: World): void {
    this.clear();
    this.world = w;
    this.selected = -1;
    this.size = w.size;
    this.terrain = new Terrain(w);
    this.props = new Props(w, this.terrain);
    this.critters = new Critters(w, this.terrain);
    this.clouds = new Clouds(w.size, w.seed);
    this.scene.add(this.terrain.group, this.props.group, this.critters.group, this.clouds.mesh);
    this.shownTick = -1;
    this.skyFresh = true;
    this.windClock = 0;

    // the sun's shadow picture has to cover the whole island
    const reach = w.size * 0.75;
    this.sun.target.position.set(0, 0, 0);
    const box = this.sun.shadow.camera;
    box.left = -reach; box.right = reach; box.top = reach; box.bottom = -reach;
    box.near = 1; box.far = w.size * 3.5;
    box.updateProjectionMatrix();

    this.paintedTick = w.tick;
    this.fit();
    this.showSky(99);
  }

  // Lets the sky go on: the sun moves and the clouds drift. The page calls it for each frame.
  // ms: time since the last frame. running: true while the world runs.
  // timeOfDay: the time of day (0 = sunrise, 1 = the next sunrise), if the picture is to show day and night
  // with sunrise and sunset. null: the days pass too fast for that, or day and night are switched off.
  // Then the sun goes to noon and stays there.
  pass(ms: number, running: boolean, timeOfDay: number | null): void {
    const before = this.skyAt;
    const wanted = timeOfDay ?? NOON;
    this.skyAt = this.skyFresh ? skyStep(wanted, wanted, 0) : skyStep(before, wanted, ms / 1000);
    this.skyFresh = false;
    if (running && !this.calm) this.windClock += ms;
    // a world that stands still under a sky that stands still needs no new picture
    if (running || this.skyAt !== before) this.showSky(ms / 1000);
  }

  // Sets the lamps, the lit windows and the clouds from the sky's clock. step: seconds since the last time.
  private showSky(step: number): void {
    const w = this.world;
    if (!w || !this.props || !this.clouds) return;
    const light = this.light;
    daylight(this.skyAt, light);
    if (this.calm && light.dark < 1) light.sun.copy(this.noonSun);      // by day the sun keeps its place (at night it is the moon)
    this.sun.position.copy(light.sun).multiplyScalar(this.size * 1.5);
    this.sun.color.copy(light.sunColour);
    this.sun.intensity = light.sunPower;
    this.skyLamp.color.copy(light.skyColour);
    this.skyLamp.groundColor.copy(light.groundColour);
    this.skyLamp.intensity = light.skyPower;
    this.renderer.setClearColor(light.paper, 1);
    this.props.setDark(light.dark);
    // Zoomed in, the clouds fade. Their shadows stay, but they do not hide what the user looks at.
    const see = 1 - Math.min(1, Math.max(0, (this.zoom / this.fitZoom - 1.5) / 2.5));
    this.clouds.update(cloudCover(rainNow(w)), this.windClock / 1000, step, see);
    this.needsRender = true;
  }

  // Copies the state of the world into the picture.
  // alpha: the part of the next tick that has passed, 0 to 1. The creatures slide along their last move by it.
  sync(w: World, alpha: number): void {
    if (!this.terrain || !this.props || !this.critters) return;
    if (w.tick !== this.shownTick || alpha !== this.shownAlpha) {
      this.critters.update(w, alpha, this.selected);
      this.shownTick = w.tick;
      this.shownAlpha = alpha;
      this.needsRender = true;
    }
    const now = performance.now();
    if (w.tick !== this.paintedTick && now - this.paintedAt >= REPAINT_MS) {
      this.terrain.paint(w);
      this.props.update(w);
      this.paintedTick = w.tick;
      this.paintedAt = now;
      this.needsRender = true;
    }
  }

  render(): void {
    this.renderer.render(this.scene, this.camera);
    this.needsRender = false;
  }

  // Marks one creature with a ring. -1 takes the ring away.
  setSelected(slot: number): void {
    if (slot === this.selected) return;
    this.selected = slot;
    this.shownTick = -1;        // so that the next sync redraws the creatures
  }

  // The creature that is drawn nearest to this point of the window, or -1 if none is close.
  pick(clientX: number, clientY: number): number {
    const w = this.world;
    if (!w || !this.critters) return -1;
    const box = this.canvas.getBoundingClientRect();
    const px = clientX - box.left, py = clientY - box.top;
    const ground = this.groundAt(px - this.width / 2, py - this.height / 2);
    const cx = Math.floor(ground.x + this.size / 2), cy = Math.floor(ground.z + this.size / 2);

    // A creature stands a little above height 0, so it is drawn a little higher than its cell.
    // So this looks at all creatures a few cells around and takes the one whose picture is nearest to the click.
    let best = -1, nearest = Math.max(16, this.zoom * 0.9);
    for (let y = cy - 3; y <= cy + 3; y++) {
      for (let x = cx - 3; x <= cx + 3; x++) {
        if (x < 0 || y < 0 || x >= w.size || y >= w.size) continue;
        for (let j = w.cellHead[y * w.size + x]; j >= 0; j = w.nextInCell[j]) {
          this.critters.positionOf(w, j, this.shownAlpha < 0 ? 1 : this.shownAlpha, this.spot);
          this.spot.y += 0.35;
          this.spot.project(this.camera);
          const far = Math.hypot((this.spot.x * 0.5 + 0.5) * this.width - px, (-this.spot.y * 0.5 + 0.5) * this.height - py);
          if (far < nearest) { nearest = far; best = j; }
        }
      }
    }
    return best;
  }

  // Where a creature is on the page, in pixels from the canvas's top left corner. False if it is outside the canvas.
  // Moves the picture so that the creature in `slot` stands at x, y (pixels from the top left of the island).
  bringCreatureTo(slot: number, x: number, y: number): void {
    if (!this.world?.alive[slot]) return;
    const at = { x: 0, y: 0 };
    this.creatureOnScreen(slot, at);      // it fills `at` also for a creature that is out of the window
    this.moveBy(x - at.x, y - at.y);
  }

  creatureOnScreen(slot: number, out: { x: number; y: number }): boolean {
    const w = this.world;
    if (!w || !this.critters || !w.alive[slot]) return false;
    this.critters.positionOf(w, slot, this.shownAlpha < 0 ? 1 : this.shownAlpha, this.spot);
    this.spot.y += 1.0;
    return this.onScreen(out);
  }

  // The same for the middle of a cell.
  cellOnScreen(x: number, y: number, lift: number, out: { x: number; y: number }): boolean {
    if (!this.terrain) return false;
    const cell = Math.floor(y) * this.size + Math.floor(x);
    this.spot.set(x + 0.5 - this.size / 2, this.terrain.cellHeight[cell] + lift, y + 0.5 - this.size / 2);
    return this.onScreen(out);
  }

  private onScreen(out: { x: number; y: number }): boolean {
    this.spot.project(this.camera);
    out.x = (this.spot.x * 0.5 + 0.5) * this.width;
    out.y = (-this.spot.y * 0.5 + 0.5) * this.height;
    return out.x >= 0 && out.y >= 0 && out.x <= this.width && out.y <= this.height;
  }

  // Call when the canvas has a new size on the page.
  resize(): void {
    const w = this.canvas.clientWidth, h = this.canvas.clientHeight;
    if (w < 2 || h < 2) return;
    this.width = w; this.height = h;
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.setSize(w, h, false);
    this.aim();
  }

  // Zooms in (factor above 1) or out, and keeps the point under the pointer where it is.
  zoomBy(factor: number, clientX?: number, clientY?: number): void {
    const box = this.canvas.getBoundingClientRect();
    const px = clientX === undefined ? 0 : clientX - box.left - this.width / 2;
    const py = clientY === undefined ? 0 : clientY - box.top - this.height / 2;
    const to = Math.min(MAX_ZOOM, Math.max(this.leastZoom(), this.zoom * factor));
    zoomAt(this.target, this.zoom, to, px, py);
    this.zoom = to;
    this.aim();
  }

  // Two fingers moved: the picture grows or shrinks with their distance and goes with them.
  private pinchBy(gesture: Extract<Gesture, { kind: 'pinch' }>): void {
    const box = this.canvas.getBoundingClientRect();
    // the arithmetic counts from the middle of the picture
    const fromMiddle = (p: { x: number; y: number }) => ({ x: p.x - box.left - this.width / 2, y: p.y - box.top - this.height / 2 });
    this.zoom = pinch(
      this.target, this.zoom, fromMiddle(gesture.a0), fromMiddle(gesture.b0), fromMiddle(gesture.a1), fromMiddle(gesture.b1),
      this.leastZoom(), MAX_ZOOM,
    );
    this.aim();
  }

  // The smallest zoom: the whole island with some paper around it.
  private leastZoom(): number {
    return this.fitZoom * 0.6;
  }

  // Shows the whole island.
  fit(): void {
    const across = this.size * Math.SQRT2;                       // the island from its left corner to its right corner
    const deep = across * Math.sin(TILT) + 6 * Math.cos(TILT);   // from its far corner to the bottom of its near side
    this.fitZoom = Math.min(this.width * 0.94 / across, this.height * 0.86 / deep);
    this.zoom = this.fitZoom;
    this.target.set(0, 0, 0);
    this.aim();
  }

  dispose(): void {
    for (const off of this.stop) off();
    this.clear();
    this.renderer.dispose();
  }

  private clear(): void {
    if (this.terrain) { this.scene.remove(this.terrain.group); this.terrain.dispose(); this.terrain = null; }
    if (this.props) { this.scene.remove(this.props.group); this.props.dispose(); this.props = null; }
    if (this.critters) { this.scene.remove(this.critters.group); this.critters.dispose(); this.critters = null; }
    if (this.clouds) { this.scene.remove(this.clouds.mesh); this.clouds.dispose(); this.clouds = null; }
  }

  // Moves the picture by this many screen pixels.
  private moveBy(dx: number, dy: number): void {
    pan(this.target, this.zoom, dx, dy);
    this.aim();
  }

  // The point on the ground (height 0) that is drawn px, py screen pixels from the middle of the canvas.
  private groundAt(px: number, py: number): THREE.Vector3 {
    return groundAt(this.target, this.zoom, px, py);
  }

  // Puts the camera where target and zoom say.
  private aim(): void {
    const edge = this.size / 2;
    this.target.x = Math.min(edge, Math.max(-edge, this.target.x));
    this.target.z = Math.min(edge, Math.max(-edge, this.target.z));

    const flat = Math.cos(TILT) * FAR;
    this.camera.position.set(
      this.target.x + Math.sin(TURN) * flat,
      Math.sin(TILT) * FAR,
      this.target.z + Math.cos(TURN) * flat,
    );
    this.camera.lookAt(this.target);
    const halfW = this.width / (2 * this.zoom), halfH = this.height / (2 * this.zoom);
    this.camera.left = -halfW; this.camera.right = halfW; this.camera.top = halfH; this.camera.bottom = -halfH;
    this.camera.updateProjectionMatrix();
    setInk(Math.min(INK_WIDE, this.zoom * 0.04), this.width, this.height);
    this.showSky(0);
    this.needsRender = true;
  }
}
