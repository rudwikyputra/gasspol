// The road's centre line and everything measured along it. No DOM and no drawing: the race rules use this too.
import * as THREE from 'three';

const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const lerp = (a, b, t) => a + (b - a) * t;
const V = (x, y, z) => new THREE.Vector3(x, y, z);
const P = [[-30, 6, 80], [28, 6, 82], [76, 8, 64], [93, 12, 20], [68, 17, -14], [86, 22, -52], [50, 26, -92], [-8, 26, -100], [-62, 23, -84], [-74, 19, -40], [-40, 15, -10], [-46, 11, 24], [-86, 8.5, 42], [-78, 6.5, 74]].map((p) => V(...p));
export const curve = new THREE.CatmullRomCurve3(P, true, 'centripetal');
curve.arcLengthDivisions = 1200;
export const N = 840, LEN = curve.getLength(), HALF = 6;
export const LAKE = { x: 18, z: 28, y: 3.1, r: 37 }, PEAK = { x: 4, z: -46 };

/* Track frames, evenly spaced, with banking from smoothed curvature. */
export const F = [];
{
  const pos = [], tan = [];
  for (let i = 0; i < N; i++) { pos.push(curve.getPointAt(i / N)); tan.push(curve.getTangentAt(i / N)); }
  let k = tan.map((t, i) => { const a = tan[(i + N - 3) % N], b = tan[(i + 3) % N]; return (Math.atan2(b.x, b.z) - Math.atan2(a.x, a.z) + 9.42478) % 6.28319 - 3.14159; }).map((d) => d / ((6 * LEN) / N));
  for (let r = 0; r < 12; r++) k = k.map((_, i) => (k[(i + N - 2) % N] + 2 * k[i] + k[(i + 2) % N]) / 4);
  let wide = k; for (let r = 0; r < 60; r++) wide = wide.map((_, i) => (wide[(i + N - 3) % N] + wide[i] + wide[(i + 3) % N]) / 3);
  for (let i = 0; i < N; i++) {
    const t = tan[i], right = V(-t.z, 0, t.x).normalize(), roll = clamp(k[i] * 4.2, -0.2, 0.2);
    right.applyAxisAngle(t, -roll); const up = V().crossVectors(right, t).normalize();
    F.push({ p: pos[i], t, r: right, u: up, k: k[i], line: clamp(-wide[i] * 95, -3.3, 3.3) });
  }
}
function V0() { return new THREE.Vector3(); }
/* Position on the track: s in metres, x metres to the right, y above the surface. */
export function onTrack(s, x = 0, y = 0, out = {}) {
  let f = ((s / LEN) % 1 + 1) % 1 * N; const i = Math.floor(f) % N, a = F[i], b = F[(i + 1) % N]; f -= Math.floor(f);
  out.t = (out.t || V0()).lerpVectors(a.t, b.t, f).normalize(); out.r = (out.r || V0()).lerpVectors(a.r, b.r, f).normalize(); out.u = (out.u || V0()).lerpVectors(a.u, b.u, f).normalize();
  out.p = (out.p || V0()).lerpVectors(a.p, b.p, f).addScaledVector(out.r, x).addScaledVector(out.u, y);
  out.k = lerp(a.k, b.k, f); out.line = lerp(a.line, b.line, f); return out;
}
export const nearestS = (x, z) => { let m = 1e9, j = 0; F.forEach((f, i) => { const d = (f.p.x - x) ** 2 + (f.p.z - z) ** 2; if (d < m) { m = d; j = i; } }); return (j / N) * LEN; };
export const TUNNEL = [nearestS(40, -96), nearestS(-34, -96)];
export const BRIDGE = nearestS(-71, -58);

export const START = nearestS(-2, 82);
