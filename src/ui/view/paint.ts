// How the picture gets its painted look: streaks of the brush in every colour, and a thin ink line around the things.

import * as THREE from 'three';

// ---------------------------------------------------------------------------------------------- brush strokes
// The colour is a little lighter and darker in long streaks, like gouache that was put on with a flat brush.
// The streaks lie in the shape's own space, so they stay on a creature while it walks.
const BRUSH = /* glsl */`
varying vec3 vBrush;
float brushDice(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float brushCloud(vec2 p) {
  vec2 cell = floor(p), part = fract(p);
  part = part * part * (3.0 - 2.0 * part);
  return mix(mix(brushDice(cell), brushDice(cell + vec2(1.0, 0.0)), part.x),
             mix(brushDice(cell + vec2(0.0, 1.0)), brushDice(cell + vec2(1.0, 1.0)), part.x), part.y);
}
float brush(vec3 at) {
  // a flat picture of the place. Height counts too, so that walls get streaks as well.
  vec2 flatAt = at.xz + at.y * vec2(0.4, 0.7);
  vec2 along = vec2(dot(flatAt, vec2(0.8, 0.6)), dot(flatAt, vec2(-0.6, 0.8)));
  float streak = brushCloud(along * vec2(0.7, 5.0));       // long in one direction, narrow across it
  float blot = brushCloud(flatAt * 0.23 + 7.0);           // large soft patches, where the paint is thicker
  // streaks that would be thinner than a pixel are left out: they would flicker
  float fine = 1.0 - smoothstep(0.25, 0.7, fwidth(along.y) * 5.0);
  return 0.93 + 0.1 * mix(0.5, streak, fine) + 0.06 * blot;
}
`;

function strokes(shader: THREE.WebGLProgramParametersWithUniforms): void {
  shader.vertexShader = shader.vertexShader
    .replace('#include <common>', '#include <common>\nvarying vec3 vBrush;')
    .replace('#include <begin_vertex>', '#include <begin_vertex>\nvBrush = position;');
  shader.fragmentShader = shader.fragmentShader
    .replace('#include <common>', '#include <common>\n' + BRUSH)
    .replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.rgb *= brush(vBrush);');
}

// Makes a material look as if it was painted with a brush.
export function painted<T extends THREE.Material>(material: T): T {
  material.onBeforeCompile = strokes;
  return material;
}

// ---------------------------------------------------------------------------------------------- ink lines
// The line around a thing is the thing itself, drawn a second time: a little larger, in a dark colour,
// and only its far side. The near side of the real thing covers all of it but a thin rim.

const line = new THREE.Vector2();       // the width of the line, as a share of the picture's width and of its height

const INK = new THREE.ShaderMaterial({
  uniforms: { uLine: { value: line } },
  vertexColors: true,
  side: THREE.BackSide,
  vertexShader: /* glsl */`
    attribute vec3 outward;
    uniform vec2 uLine;
    varying vec3 vInk;
    void main() {
      mat4 toView = modelViewMatrix;
      #ifdef USE_INSTANCING
        toView = toView * instanceMatrix;
      #endif
      vec4 at = projectionMatrix * toView * vec4(position, 1.0);
      // pushed out on the screen, so the line is as wide for a small thing as for a large one
      vec3 away = normalize(mat3(toView) * outward);
      at.xy += away.xy * uLine * at.w;
      gl_Position = at;
      vInk = color;
    }`,
  fragmentShader: /* glsl */`
    varying vec3 vInk;
    void main() {
      gl_FragColor = vec4(vInk * 0.2, 1.0);       // a dark version of the thing's own colour
      #include <colorspace_fragment>
    }`,
});

// Sets the width of the ink line in screen pixels, for a picture of this size. A line under a quarter of a pixel is left out.
export function setInk(pixels: number, width: number, height: number): void {
  INK.visible = pixels >= 0.25;
  line.set(2 * pixels / width, 2 * pixels / height);
}

// The direction in which each corner of a shape is pushed out to make the ink line.
// It is the average direction of all sides that meet at the corner's place. Corners at one place then move together,
// and the line stays closed also around a shape with sharp edges.
export function outward(shape: THREE.BufferGeometry): THREE.BufferAttribute {
  const position = shape.attributes.position, normal = shape.attributes.normal;
  const key = (i: number) =>
    Math.round(position.getX(i) * 1e4) + ',' + Math.round(position.getY(i) * 1e4) + ',' + Math.round(position.getZ(i) * 1e4);
  const sums = new Map<string, [number, number, number]>();
  const counted = new Set<string>();
  for (let i = 0; i < position.count; i++) {
    const k = key(i);
    // a flat side is made of triangles, and some of its corners belong to two of them: each side counts once
    const side = k + '|' + Math.round(normal.getX(i) * 1e3) + ',' + Math.round(normal.getY(i) * 1e3) + ',' + Math.round(normal.getZ(i) * 1e3);
    if (counted.has(side)) continue;
    counted.add(side);
    let sum = sums.get(k);
    if (!sum) sums.set(k, sum = [0, 0, 0]);
    sum[0] += normal.getX(i); sum[1] += normal.getY(i); sum[2] += normal.getZ(i);
  }
  const out = new Float32Array(position.count * 3);
  for (let i = 0; i < position.count; i++) {
    const [x, y, z] = sums.get(key(i))!;
    const length = Math.hypot(x, y, z) || 1;
    out[i * 3] = x / length; out[i * 3 + 1] = y / length; out[i * 3 + 2] = z / length;
  }
  return new THREE.BufferAttribute(out, 3);
}

// A second mesh that draws `shape` at every copy of `mesh`: the same places and the same number of them.
export function follower(mesh: THREE.InstancedMesh, shape: THREE.BufferGeometry, material: THREE.Material): THREE.InstancedMesh {
  const twin = new THREE.InstancedMesh(shape, material, 1);
  twin.instanceMatrix = mesh.instanceMatrix;
  twin.frustumCulled = false;
  twin.onBeforeRender = () => { twin.count = mesh.count; };
  mesh.add(twin);
  return twin;
}

// Gives a mesh its ink line.
export function inked(mesh: THREE.InstancedMesh): THREE.InstancedMesh {
  mesh.geometry.setAttribute('outward', outward(mesh.geometry));
  return follower(mesh, mesh.geometry, INK);
}
