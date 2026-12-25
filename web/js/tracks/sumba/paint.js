// The savanna's light: a sun sinking into the sea and violet shade painted straight into the vertex colours, so scenery needs no lights at all.
import * as THREE from 'three';
import { noise } from '../../common.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

export const SUN = new THREE.Vector3(-0.82, 0.36, 0.44).normalize();
const SUNLIGHT = [1.34, 0.90, 0.46], SKYLIGHT = [0.50, 0.50, 0.66], BOUNCE = [0.34, 0.22, 0.14];

export const color = (hex) => { const c = new THREE.Color(hex); return [c.r, c.g, c.b]; };
export const mix = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
export function light(nx, ny, nz) {
  const m = Math.max(0, nx * SUN.x + ny * SUN.y + nz * SUN.z), h = ny * 0.5 + 0.5, a = mix(BOUNCE, SKYLIGHT, h);
  return [a[0] + SUNLIGHT[0] * m, a[1] + SUNLIGHT[1] * m, a[2] + SUNLIGHT[2] * m];
}
/* A shape in one colour (with a little grain), ready to merge. */
export function tint(geo, hex, grain = 0.08, seed = 0) {
  const g = geo.index ? geo.toNonIndexed() : geo, P = g.attributes.position, a = new Float32Array(P.count * 3), c = color(hex);
  for (const n of Object.keys(g.attributes)) if (n !== 'position' && n !== 'normal') g.deleteAttribute(n);
  for (let i = 0; i < P.count; i++) { const k = 1 + noise(P.getX(i) * 1.7 + seed, P.getY(i) * 1.7 + P.getZ(i)) * grain * 2; a.set([c[0] * k, c[1] * k, c[2] * k], i * 3); }
  g.setAttribute('color', new THREE.BufferAttribute(a, 3)); return g;
}
/* Multiplies the light into the colours. Call once, after the shape is where it belongs. */
export function bake(geo) {
  const N = geo.attributes.normal, C = geo.attributes.color;
  for (let i = 0; i < C.count; i++) { const L = light(N.getX(i), N.getY(i), N.getZ(i)); C.setXYZ(i, C.getX(i) * L[0], C.getY(i) * L[1], C.getZ(i) * L[2]); }
  return geo;
}
export const merge = (list) => mergeGeometries(list);
export const solidMat = new THREE.MeshBasicMaterial({ vertexColors: true });
export const bothMat = new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide });
