// A closed road built from a few points: evenly spaced frames, banking, and lookups along it.
// No DOM and no drawing, so the race rules can use it too. Every track is made with this.
import * as THREE from 'three';

const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const lerp = (a, b, t) => a + (b - a) * t;
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);

export function makePath(points, N = 840) {
  const curve = new THREE.CatmullRomCurve3(points.map((p) => V(...p)), true, 'centripetal');
  curve.arcLengthDivisions = 1200;
  const LEN = curve.getLength();

  /* Track frames, evenly spaced, with banking from smoothed curvature. */
  const F = [];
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

  /* Position on the track: s in metres, x metres to the right, y above the surface. */
  function onTrack(s, x = 0, y = 0, out = {}) {
    let f = ((s / LEN) % 1 + 1) % 1 * N; const i = Math.floor(f) % N, a = F[i], b = F[(i + 1) % N]; f -= Math.floor(f);
    out.t = (out.t || V()).lerpVectors(a.t, b.t, f).normalize(); out.r = (out.r || V()).lerpVectors(a.r, b.r, f).normalize(); out.u = (out.u || V()).lerpVectors(a.u, b.u, f).normalize();
    out.p = (out.p || V()).lerpVectors(a.p, b.p, f).addScaledVector(out.r, x).addScaledVector(out.u, y);
    out.k = lerp(a.k, b.k, f); out.line = lerp(a.line, b.line, f); return out;
  }
  const nearestS = (x, z) => { let m = 1e9, j = 0; F.forEach((f, i) => { const d = (f.p.x - x) ** 2 + (f.p.z - z) ** 2; if (d < m) { m = d; j = i; } }); return (j / N) * LEN; };

  /* What sim.js needs: pads = [[s, x]], boxes = distances after the start, each a row of four. */
  function rules({ start, pads, boxes }) {
    const at = (s) => ((s % LEN) + LEN) % LEN;
    return {
      len: LEN,
      start,
      sample(s) {
        const f = (at(s) / LEN) * N, i = Math.floor(f) % N, a = F[i], b = F[(i + 1) % N], t = f - Math.floor(f);
        return { k: lerp(a.k, b.k, t), line: lerp(a.line, b.line, t) };
      },
      pads: pads.map(([s, x]) => ({ s: at(s), x, len: 7.4, half: 1.9 })),
      boxes: boxes.flatMap((d) => [-3.3, -1.1, 1.1, 3.3].map((x) => ({ s: at(start + d), x }))),
    };
  }

  return { curve, N, LEN, F, onTrack, nearestS, rules };
}
