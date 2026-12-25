// A closed road built from a few points: evenly spaced frames, banking, and lookups along it.
// No DOM and no drawing, so the race rules can use it too. Every track is made with this.
import * as THREE from 'three';

const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const lerp = (a, b, t) => a + (b - a) * t;
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);

/** Position and nearest spot on a finished road: F = its evenly spaced frames, LEN = its length. */
export function roadOf(F, LEN) {
  const N = F.length;
  /* Position on the track: s in metres, x metres to the right, y above the surface. */
  function onTrack(s, x = 0, y = 0, out = {}) {
    let f = ((s / LEN) % 1 + 1) % 1 * N; const i = Math.floor(f) % N, a = F[i], b = F[(i + 1) % N]; f -= Math.floor(f);
    out.t = (out.t || V()).lerpVectors(a.t, b.t, f).normalize(); out.r = (out.r || V()).lerpVectors(a.r, b.r, f).normalize(); out.u = (out.u || V()).lerpVectors(a.u, b.u, f).normalize();
    out.p = (out.p || V()).lerpVectors(a.p, b.p, f).addScaledVector(out.r, x).addScaledVector(out.u, y);
    out.k = lerp(a.k, b.k, f); out.line = lerp(a.line, b.line, f); return out;
  }
  const nearestS = (x, z) => { let m = 1e9, j = 0; F.forEach((f, i) => { const d = (f.p.x - x) ** 2 + (f.p.z - z) ** 2; if (d < m) { m = d; j = i; } }); return (j / N) * LEN; };
  return { onTrack, nearestS, LEN };
}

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

  const { onTrack, nearestS } = roadOf(F, LEN);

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

const angle = (a) => Math.atan2(Math.sin(a), Math.cos(a));
const heading = (t) => Math.atan2(t.x, t.z);

/**
 * A shortcut: an open lane from one spot on the road to a later one. points = [x, y, z], the first and
 * last on the road. Karts on it are placed with (d metres along it, x right of its middle).
 */
export function makeCut(points, F_road, roadLen, flush = false) {
  const road = roadOf(F_road, roadLen);
  const curve = new THREE.CatmullRomCurve3(points.map((p) => V(...p)), false, 'centripetal');
  curve.arcLengthDivisions = 400;
  const len = curve.getLength(), n = Math.max(8, Math.round(len)), F = [];
  for (let i = 0; i <= n; i++) {
    const p = curve.getPointAt(i / n), t = curve.getTangentAt(i / n), r = V(-t.z, 0, t.x).normalize();
    F.push({ p, t, r, u: V().crossVectors(r, t).normalize() });
  }
  // where the lane still runs beside the road it lies flush with it, so neither dips under the other
  // (only for lanes the engine draws: a track that draws its own lane already set its height)
  const ys = F.map((f) => {
    if (!flush) return f.p.y;
    let best = 1e9, near = null;
    for (const g of F_road) { const d = (g.p.x - f.p.x) ** 2 + (g.p.z - f.p.z) ** 2; if (d < best && Math.abs(g.p.y - f.p.y) < 7) { best = d; near = g; } }
    if (!near) return f.p.y;
    const lat = clamp((f.p.x - near.p.x) * near.r.x + (f.p.z - near.p.z) * near.r.z, -6.5, 6.5), t = clamp((Math.sqrt(best) - 7) / 9, 0, 1);
    return lerp(near.p.y + lat * near.r.y, f.p.y, t * t * (3 - 2 * t));
  });
  for (let pass = 0; flush && pass < 6; pass++) for (let i = 1; i < n; i++) ys[i] = (ys[i - 1] + 2 * ys[i] + ys[i + 1]) / 4;
  F.forEach((f, i) => { f.p.y = ys[i]; });
  F.forEach((f, i) => { f.t.subVectors(F[Math.min(n, i + 1)].p, F[Math.max(0, i - 1)].p).normalize(); f.u.crossVectors(f.r, f.t).normalize(); });
  F.forEach((f, i) => { const a = F[Math.max(0, i - 3)], b = F[Math.min(n, i + 3)]; f.k = angle(heading(b.t) - heading(a.t)) / Math.max(1, ((Math.min(n, i + 3) - Math.max(0, i - 3)) * len) / n); });
  const at = (d) => { const f = clamp(d / len, 0, 1) * n, i = Math.min(n - 1, Math.floor(f)); return [F[i], F[i + 1], f - i]; };
  function onTrack(d, x = 0, y = 0, out = {}) {
    const [a, b, f] = at(d);
    out.t = (out.t || V()).lerpVectors(a.t, b.t, f).normalize(); out.r = (out.r || V()).lerpVectors(a.r, b.r, f).normalize(); out.u = (out.u || V()).lerpVectors(a.u, b.u, f).normalize();
    out.p = (out.p || V()).lerpVectors(a.p, b.p, f).addScaledVector(out.r, x).addScaledVector(out.u, y);
    out.k = lerp(a.k, b.k, f); out.line = 0; return out;
  }
  const LEN = road.LEN, wrap = (s) => ((s % LEN) + LEN) % LEN;
  const from = road.nearestS(points[0][0], points[0][2]), last = points[points.length - 1], to = road.nearestS(last[0], last[2]);
  // which half of the road you steer onto to get in
  const probe = Math.min(len, 10), side = Math.sign(onTrack(probe).p.sub(road.onTrack(from + probe).p).dot(road.onTrack(from + probe).r)) || 1;
  return {
    from, to, span: wrap(to - from), len, side, F, onTrack,
    sample: (d) => { const [a, b, f] = at(d); return { k: lerp(a.k, b.k, f), line: 0 }; },
    /** from the road (s, x) onto the lane: where along it, how far off its middle, how the heading changes */
    enter(s, x) {
      const here = road.onTrack(s, x), flat = (p) => (p.x - here.p.x) ** 2 + (p.z - here.p.z) ** 2;
      let d = 0; for (let q = 0; q <= Math.min(len, 16); q += 0.5) if (flat(onTrack(q).p) < flat(onTrack(d).p)) d = q;
      const lane = onTrack(d);
      return { d, x: here.p.sub(lane.p).dot(lane.r), turn: angle(heading(lane.t) - heading(here.t)) };
    },
    /** and back onto the road at the far end */
    leave(x) {
      const end = onTrack(len, x), there = road.onTrack(to);
      return { x: end.p.sub(there.p).dot(there.r), turn: angle(heading(there.t) - heading(end.t)) };
    },
  };
}

/** Points for a lane that cuts from the road at s = from to the road at s = to, leaving and joining gently. */
export function across(F, len, from, to) {
  const road = roadOf(F, len), a = road.onTrack(from), b = road.onTrack(to), run = a.p.distanceTo(b.p), lead = Math.min(10, run * 0.25);
  const along = (q) => a.p.clone().lerp(b.p, q), mix = (p, q) => p.lerp(q, 0.5);
  const pts = [a.p, mix(a.p.clone().addScaledVector(a.t, lead), along(lead / run)), mix(b.p.clone().addScaledVector(b.t, -lead), along(1 - lead / run)), b.p];
  return pts.map((p) => [+p.x.toFixed(1), +p.y.toFixed(2), +p.z.toFixed(1)]);
}

/** The stretch of road from `from` to `to` metres around s, as a range for rules.walls. */
export const around = (len, s, from, to) => [(((s + from) % len) + len) % len, (((s + to) % len) + len) % len];

/**
 * Spreads `count` things over a lap, on alternating sides of the road, clear of the start, the speed pads,
 * the crates, walled stretches, shortcut mouths and sharp bends. Returns [{s, x, sway, rate}].
 */
export function scatterHazards(rules, { count, sway = 0, rate = 0 }) {
  const { len, start } = rules, wrap = (s) => ((s % len) + len) % len, gap = (a, b) => Math.min(wrap(a - b), wrap(b - a));
  const walled = (s) => (rules.walls || []).some(([a, b]) => wrap(s - a) <= wrap(b - a));
  const clear = (s) => gap(s, start) > 40 && !walled(s) && Math.abs(rules.sample(s).k) < 0.03
    && rules.pads.every((p) => gap(s, p.s) > 16) && rules.boxes.every((b) => gap(s, b.s) > 14)
    && (rules.cuts || []).every((c) => gap(s, c.from) > 28 && gap(s, c.to) > 14);
  const out = [];
  for (let i = 0; i < count; i++) {
    for (let d = 0; d < len / count; d += 3) { // the nearest free spot after an even share of the lap
      const s = wrap(start + ((i + 0.5) * len) / count + d);
      if (!clear(s) || out.some((h) => gap(h.s, s) < 24)) continue;
      out.push({ s, x: sway ? 0 : (out.length % 2 ? 1 : -1) * 2.2, sway, rate }); break;
    }
  }
  return out;
}

/** Distance from a spot on the ground to the nearest shortcut, and how high the lane is there. */
export function nearCuts(cuts, x, z, out = [1e9, 0]) {
  let m = 1e18, y = 0;
  for (const c of cuts || []) for (const f of c.F) { const d = (f.p.x - x) ** 2 + (f.p.z - z) ** 2; if (d < m) { m = d; y = f.p.y; } }
  out[0] = Math.sqrt(m); out[1] = y; return out;
}
