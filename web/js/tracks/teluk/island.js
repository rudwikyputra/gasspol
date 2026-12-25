// The island's ground, grown out of the road: beach, cliffs, the terraced hill and the lagoon.
import * as THREE from 'three';
import { rng } from '../../common.js';
import track_, { path, LAGOON, START, TOWN } from './track.js';
import { nearCuts } from '../../path.js';

export { rng };
export const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const lerp = (a, b, t) => a + (b - a) * t;
const hash = (x, y) => { const n = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return n - Math.floor(n); };
export const noise = (x, y) => { const i = Math.floor(x), j = Math.floor(y); let a = x - i, b = y - j; a = a * a * (3 - 2 * a); b = b * b * (3 - 2 * b); return lerp(lerp(hash(i, j), hash(i + 1, j), a), lerp(hash(i, j + 1), hash(i + 1, j + 1), a), b); };

/* The road as this island's builders see it: samples with a flat "right", the height it gains per metre
   to the side (bank), and which of them cross the lagoon on planks. Same road as the rules drive on. */
export function buildRoad() {
  const { N, LEN: L } = path;
  const S = path.F.map((f) => { const flat = Math.hypot(f.r.x, f.r.z); return { p: f.p, t: f.t, k: f.k, r: new THREE.Vector3(f.r.x / flat, 0, f.r.z / flat), bank: f.r.y / flat, bridge: Math.hypot(f.p.x - LAGOON.x, f.p.z - LAGOON.z) < LAGOON.r - 3 }; });
  const at = (dist, out = {}) => {
    const f = ((dist / L * N) % N + N) % N, i = Math.floor(f), a = f - i, A = S[i], B = S[(i + 1) % N];
    out.p = (out.p || new THREE.Vector3()).lerpVectors(A.p, B.p, a); out.t = (out.t || new THREE.Vector3()).lerpVectors(A.t, B.t, a).normalize();
    out.r = (out.r || new THREE.Vector3()).lerpVectors(A.r, B.r, a).normalize(); out.k = lerp(A.k, B.k, a); out.bank = lerp(A.bank, B.bank, a); out.bridge = A.bridge; return out;
  };
  const point = (dist, lat, up, v = new THREE.Vector3()) => { const f = at(dist); return v.copy(f.p).addScaledVector(f.r, lat).setY(f.p.y + lat * f.bank + up); };
  return { S, N, L, at, point };
}

export const HILL = { x: 2, z: 6, st: 3 };
export const hillRaw = (x, z) => { const r = Math.hypot(x - 2, (z - 6) * 1.12); return 3 + 33 * Math.exp(-r * r / 1050) + 5 * (noise(x * .06 + 7, z * .06) - .5); };
export function buildGround(track) {
  const SIZE = 300, G = 300, c = SIZE / 2, step = SIZE / G, W = G + 1, H = new Float32Array(W * W), D = new Float32Array(W * W), IN = new Uint8Array(W * W), T = new Float32Array(W * W);
  const { S, N } = track;
  // coarse nearest search first, then refine
  const inside = (x, z) => { let r = false; for (let i = 0, j = N - 8; i < N; j = i, i += 8) { const a = S[i].p, b = S[Math.min(j, N - 1)].p; if ((a.z > z) !== (b.z > z) && x < (b.x - a.x) * (z - a.z) / (b.z - a.z) + a.x) r = !r; } return r; };
  for (let j = 0; j < W; j++) for (let i = 0; i < W; i++) {
    const x = i * step - c, z = j * step - c; let bi = 0, bd = 1e9;
    for (let q = 0; q < N; q += 8) { const p = S[q].p, d = (p.x - x) ** 2 + (p.z - z) ** 2; if (d < bd) { bd = d; bi = q; } }
    for (let q = bi - 8; q <= bi + 8; q++) { const p = S[(q + N) % N].p, d = (p.x - x) ** 2 + (p.z - z) ** 2; if (d < bd) { bd = d; bi = (q + N) % N; } }
    const s = S[bi], d = Math.sqrt(bd), lat = (x - s.p.x) * s.r.x + (z - s.p.z) * s.r.z, inn = inside(x, z);
    const yr = s.p.y + THREE.MathUtils.clamp(lat, -7.7, 7.7) * s.bank - .16; let h, tq = 0;
    const n1 = noise(x * .06 + 7, z * .06), n2 = noise(x * .19, z * .19 + 4);
    // where the beach street runs the ground stays level for the houses and the wall
    const along = ((bi / N * track.L - START + track.L * 1.5) % track.L) - track.L / 2, town = smooth(TOWN[0] - 10, TOWN[0], along) * (1 - smooth(TOWN[1], TOWN[1] + 10, along));
    if (inn) {
      const raw = hillRaw(x, z);
      const st = 3.0, q = raw / st, fl = Math.floor(q), fr = q - fl, terr = (fl + smooth(.58, .94, fr)) * st + .25; tq = raw > 5 ? smooth(21.5, 25, d) : 0;
      const hill = raw > 5 ? terr : raw;
      h = lerp(yr + (n2 - .4) * 1.0 * smooth(6.7, 11.7, d) * (1 - town), hill, smooth(lerp(9.7, 18, town), lerp(24, 33, town), d)); tq *= 1 - town * (1 - smooth(20, 30, d));
    } else {
      const cliff = smooth(4, 9, s.p.y), wd = lerp(17 + 14 * n1, 6 + 5 * n1, cliff), e = smooth(lerp(8.3, 10.2, town), lerp(8.3, 10.2, town) + wd, d - 2.5 * n2 * (1 - town));
      h = lerp(yr + (n2 - .3) * .8 * smooth(6.7, 10.7, d), -5.5, e);
    }
    const ld = Math.hypot(x - LAGOON.x, z - LAGOON.z); h = lerp(h, -3.4 + n2 * .8, smooth(LAGOON.r, LAGOON.r - 9, ld + 5 * (n2 - .5)));
    if (d < 8.2 && ld > LAGOON.r - 1) h = lerp(yr, h, smooth(6.9, 8.2, d));
    // a shortcut is cut into the hill, and keeps trees and rocks off like the road does
    const [cd, cy] = nearCuts(track_.rules.cuts, x, z); if (cd < 9 && d > 6.9) { h = lerp(cy - .16, h, smooth(4, 9, cd)); tq *= smooth(4, 9, cd); }
    H[j * W + i] = h; D[j * W + i] = Math.min(d, cd + 1.5); IN[j * W + i] = inn ? 1 : 0; T[j * W + i] = tq;
  }
  const samp = A => (x, z) => { const u = Math.min(G - .001, Math.max(0, (x + c) / step)), v = Math.min(G - .001, Math.max(0, (z + c) / step)), i = Math.floor(u), j = Math.floor(v), a = u - i, b = v - j; return lerp(lerp(A[j * W + i], A[j * W + i + 1], a), lerp(A[(j + 1) * W + i], A[(j + 1) * W + i + 1], a), b); };
  return { SIZE, G, W, step, H, D, IN, T, height: samp(H), road: samp(D), inside: (x, z) => IN[Math.round((z + c) / step) * W + Math.round((x + c) / step)] === 1 };
}
