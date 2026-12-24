import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { Reflector } from 'three/addons/objects/Reflector.js';
import { clamp, lerp, smooth, noise, fbm, rng, dress, addLamp, glowAt, bakeGlow, tile, Scatter, paint, plain, U, LAMPS } from './common.js';
import { F, N, LEN, HALF, LAKE, PEAK, START, TUNNEL, BRIDGE, SNOW, height, normalAt, trackInfo, onTrack, iceMat } from './land.js';
import { rules } from './curve.js';
import { nearCuts } from './path.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z), Y = V(0, 1, 0);
const WARM = [1.0, 0.50, 0.17], CYAN = [0.16, 0.72, 1.0], ROSE = [1.0, 0.22, 0.42];
const mat4 = (p, q, s) => new THREE.Matrix4().compose(p, q, s);
const place = (g, x, y, z, ry = 0, s = 1) => g.applyMatrix4(mat4(V(x, y, z), new THREE.Quaternion().setFromAxisAngle(Y, ry), typeof s === 'number' ? V(s, s, s) : s));
const tint = (g, c, j = 0, seed = 0) => paint(plain(g), (x, y, z) => { const k = 1 + noise(x * 3 + seed, y * 3 + z * 2) * j; return [c[0] * k, c[1] * k, c[2] * k]; });

/* Rounded box: every edge catches light, which keeps timber and roofs from looking like blocks. */
export function rbox(w, h, d, r = 0.08, seg = 2) {
  const g = new THREE.BoxGeometry(w, h, d, seg * 2, seg * 2, seg * 2), p = g.attributes.position, n = g.attributes.normal, a = V(0, 0, 0), b = V(0, 0, 0), hw = w / 2 - r, hh = h / 2 - r, hd = d / 2 - r;
  for (let i = 0; i < p.count; i++) {
    a.fromBufferAttribute(p, i); const e = (v, full, inner) => { const t = v / (full / 2), s = Math.sign(t), k = Math.abs(t); return s * (k > 0.99 ? full / 2 : k > 0.45 ? inner : k * 2 * inner); };
    a.set(e(a.x, w, hw), e(a.y, h, hh), e(a.z, d, hd)); b.set(clamp(a.x, -hw, hw), clamp(a.y, -hh, hh), clamp(a.z, -hd, hd)); a.sub(b); if (a.lengthSq() < 1e-9) a.fromBufferAttribute(n, i); a.normalize(); n.setXYZ(i, a.x, a.y, a.z); a.multiplyScalar(r).add(b); p.setXYZ(i, a.x, a.y, a.z);
  }
  return g;
}
export const tube = (pts, r, seg = 12, rs = 7) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), seg, r, rs, false);
const blob = (w, h, d, seed, amt = 0.12, det = 1) => { const g = new THREE.IcosahedronGeometry(1, det + 1), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), k = 1 + noise(x * 1.6 + seed, y * 1.6 + z * 1.3 + seed) * amt * 2; p.setXYZ(i, x * k * w, y * k * h, z * k * d); } const q = smoothNormals(g); return q; };
export function smoothNormals(g) { const p = g.attributes.position, m = new Map(), n = g.attributes.normal; g.computeVertexNormals(); const key = (i) => `${p.getX(i).toFixed(3)},${p.getY(i).toFixed(3)},${p.getZ(i).toFixed(3)}`; for (let i = 0; i < p.count; i++) { const k = key(i), a = m.get(k) || [0, 0, 0]; a[0] += n.getX(i); a[1] += n.getY(i); a[2] += n.getZ(i); m.set(k, a); } for (let i = 0; i < p.count; i++) { const a = m.get(key(i)), l = Math.hypot(...a) || 1; n.setXYZ(i, a[0] / l, a[1] / l, a[2] / l); } return g; }

function pine(seed, far) {
  const r = rng(seed), v = [], c = [], A = far ? 8 : 12, tiers = far ? 5 : 7, H = 9, bend = (y) => noise(seed, y * 0.18) * 0.5 * (y / H);
  const push = (p, q) => { v.push(p[0] + bend(p[1]), p[1], p[2]); c.push(...q); };
  for (let t = 0; t < tiers; t++) {
    const f = t / (tiers - 1), y0 = 1.0 + f * 6.4, R = lerp(2.75, 0.62, f ** 0.85), h = lerp(2.5, 1.7, f) * (far ? 1.12 : 1), ph = r() * 6.28, ring = [];
    for (let i = 0; i <= A; i++) { const a = (i / A) * 6.28318, k = i % A, w = 1 + 0.20 * Math.sin(k * 2.399 * 2 + ph) + (r() - 0.5) * 0.12; ring[k] ??= [R * w, y0 - 0.30 * w * R * 0.45 + (r() - 0.5) * 0.18]; ring[i] = ring[k]; ring[i] = [Math.cos(a + ph) * ring[k][0], ring[k][1], Math.sin(a + ph) * ring[k][0], a + ph]; }
    const top = [0, y0 + h, 0];
    for (let i = 0; i < A; i++) {
      const p = ring[i], q = ring[i + 1], M = (e, s) => [e[0] * s, lerp(top[1], e[1], s ** 0.72) , e[2] * s], sn = 0.86 + r() * 0.12, S = [0.80 * sn, 0.89 * sn, sn], G = [0.030, 0.115, 0.125], E = r() > 0.42 ? S : [0.10, 0.24, 0.27];
      const a = M(p, 0.45), b = M(q, 0.45);
      if (far) { push(top, S); push(q, E); push(p, E); } else { push(top, S); push(b, S); push(a, S); push(a, S); push(b, S); push(p, E); push(b, S); push(q, E); push(p, E); }
      if (far) { push(p, G); push(q, G); push([0, y0 + 0.2, 0], G); continue; }
      const u = [p[0] * 0.25, y0 + 0.1, p[2] * 0.25], w = [q[0] * 0.25, y0 + 0.1, q[2] * 0.25];
      push(p, G); push(q, G); push(u, G); push(q, G); push(w, G); push(u, G);
    }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(v.length, 3).copy(new THREE.Float32BufferAttribute(v, 3))); g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); g.computeVertexNormals();
  const n = g.attributes.normal, p = g.attributes.position; // round the shading so tiers read as soft boughs
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i), l = Math.hypot(x, z) + 0.2, up = n.getY(i); if (up > 0) { const X = n.getX(i) + (x / l) * 0.9, Z = n.getZ(i) + (z / l) * 0.9, Q = up + 0.45, m = Math.hypot(X, Q, Z); n.setXYZ(i, X / m, Q / m, Z / m); } }
  const tr = tint(new THREE.CylinderGeometry(0.16, 0.36, 3.8, 7).translate(0, 0.0, 0), [0.10, 0.065, 0.05]);
  return mergeGeometries([g, tr]);
}
function rock(seed) {
  let g = new THREE.IcosahedronGeometry(1, 2); const p = g.attributes.position, d = V(0, 0, 0);
  for (let i = 0; i < p.count; i++) { d.fromBufferAttribute(p, i); const k = 0.82 + Math.round(noise(d.x * 1.3 + seed, d.y * 1.5 + d.z * 1.1) * 3) / 7 + noise(d.x * 3 + seed, d.z * 3 + d.y) * 0.1; p.setXYZ(i, d.x * k, d.y * k * 0.8, d.z * k); }
  g.computeVertexNormals(); return tint(g, [0.13, 0.15, 0.22], 0.5, seed);
}
function shard(h, r, seed, foot = 0.55) {
  const R = rng(seed), s = 6, a = [], b = [], v = [], top = [(R() - 0.5) * r * 0.7, h, (R() - 0.5) * r * 0.7];
  for (let i = 0; i < s; i++) { const t = ((i + (R() - 0.5) * 0.5) / s) * 6.283, k = r * (0.78 + R() * 0.4); a.push([Math.cos(t) * k * 0.72, -foot * h, Math.sin(t) * k * 0.72]); b.push([Math.cos(t) * k, h * (0.56 + R() * 0.24), Math.sin(t) * k]); }
  for (let i = 0; i < s; i++) { const j = (i + 1) % s; v.push(...a[i], ...b[i], ...b[j], ...a[i], ...b[j], ...a[j], ...b[i], ...top, ...b[j]); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); g.computeVertexNormals(); return g;
}
function cluster(seed, n = 6, big = 1) { const R = rng(seed), L = []; for (let i = 0; i < n; i++) { const h = (i ? 0.45 + R() * 0.5 : 1) * 3 * big, a = R() * 6.28, d = i ? 0.35 + R() * 0.55 : 0, g = shard(h, h * 0.17 + 0.08, seed * 31 + i); g.rotateZ(i ? -(0.25 + R() * 0.5) : (R() - 0.5) * 0.2).rotateY(-a).translate(Math.cos(a) * d * big, 0, Math.sin(a) * d * big); L.push(g); } return mergeGeometries(L); }

const WOOD = [0.155, 0.088, 0.060], DARK = [0.055, 0.045, 0.060], SNOWC = [0.84, 0.91, 1];
function lantern() {
  const L = [];
  L.push(tint(tube([V(0, -1.2, 0), V(0.02, 1.4, 0), V(-0.03, 3.0, 0), V(0.18, 3.75, 0), V(0.62, 3.98, 0), V(0.98, 3.78, 0)], 0.085, 12, 5), WOOD, 0.4));
  L.push(tint(tube([V(0, 2.75, 0), V(0.28, 3.0, 0), V(0.42, 3.86, 0)], 0.04, 8, 5), DARK));
  L.push(tint(new THREE.CylinderGeometry(0.02, 0.02, 0.24, 5).translate(0.98, 3.66, 0), DARK));
  L.push(tint(new THREE.LatheGeometry([[0, 0.16], [0.10, 0.14], [0.30, 0.0], [0.33, -0.05], [0, -0.05]].map((p) => new THREE.Vector2(...p)).reverse(), 10).translate(0.98, 3.46, 0), DARK));
  L.push(tint(new THREE.CylinderGeometry(0.21, 0.17, 0.07, 10).translate(0.98, 2.86, 0), DARK));
  for (let i = 0; i < 5; i++) { const a = (i / 5) * 6.283; L.push(tint(new THREE.CylinderGeometry(0.014, 0.014, 0.56, 4).translate(0.98 + Math.cos(a) * 0.225, 3.13, Math.sin(a) * 0.225), DARK)); }
  L.push(paint(plain(blob(0.33, 0.13, 0.33, 3).translate(0.98, 3.60, 0)), () => SNOWC)); L.push(paint(plain(blob(0.34, 0.11, 0.17, 5).translate(0.42, 3.99, 0)), () => SNOWC)); L.push(paint(plain(blob(0.55, 0.3, 0.55, 8).translate(0, 0, 0)), () => SNOWC));
  return mergeGeometries(L);
}
const lampGlass = () => new THREE.LatheGeometry([[0, -0.24], [0.15, -0.24], [0.21, -0.08], [0.19, 0.16], [0.10, 0.27], [0, 0.27]].map((p) => new THREE.Vector2(...p)), 10).translate(0.98, 3.13, 0);

function snowSlab(w, d, th, seed) { // thick settled snow with a soft, uneven lip
  const g = rbox(w, th, d, th * 0.48, 4), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i); p.setY(i, y + noise(x * 0.7 + seed, z * 0.7) * th * 0.45 - Math.max(0, Math.abs(z) / (d / 2) - 0.8) * th * 0.9); p.setZ(i, z * (1 + noise(x * 0.9 + seed, 5) * 0.05)); }
  g.computeVertexNormals(); return paint(plain(g), () => SNOWC);
}
function cabin(seed) {
  const R = rng(seed), w = 5.2 + R() * 1.6, d = 4.6 + R(), h = 2.7, L = [], G = [], pitch = 0.80, rl = (d / 2 + 0.9) / Math.cos(pitch), up = Math.tan(pitch) * d / 2;
  for (let i = 0; i < 7; i++) { const y = 0.2 + i * 0.39, k = 0.21; for (const s of [-1, 1]) { L.push(tint(new THREE.CylinderGeometry(k, k, w + 0.7, 7).rotateZ(Math.PI / 2).translate(0, y, (s * d) / 2), WOOD, 0.5, i + s)); L.push(tint(new THREE.CylinderGeometry(k, k, d + 0.7, 7).rotateX(Math.PI / 2).translate((s * w) / 2, y + 0.19, 0), WOOD, 0.5, i + s + 9)); } }
  const tri = new THREE.Shape([new THREE.Vector2(-d / 2, 0), new THREE.Vector2(d / 2, 0), new THREE.Vector2(0, up)]);
  for (const s of [-1, 1]) L.push(tint(new THREE.ExtrudeGeometry(tri, { depth: 0.2, bevelEnabled: false }).rotateY(Math.PI / 2).translate((s * w) / 2 - 0.1, h, 0), [0.12, 0.07, 0.05], 0.3));
  for (const s of [-1, 1]) {
    const m = (g, off) => g.translate(0, off, rl / 2 - 0.05).rotateX(pitch).rotateY(s > 0 ? 0 : Math.PI).translate(0, h + up + 0.05, 0);
    L.push(tint(m(rbox(w + 1.5, 0.16, rl, 0.05), 0.08), DARK)); L.push(m(snowSlab(w + 1.7, rl + 0.25, 0.62, seed + s), 0.40));
  }
  L.push(paint(plain(blob(w / 2 + 0.7, 0.36, 0.55, seed).translate(0, h + up + 0.42, 0)), () => SNOWC));
  const cx = w * 0.25, cz = d * 0.16, cy = h + up; L.push(tint(rbox(0.85, 2.2, 0.85, 0.1).translate(cx, cy, cz), [0.20, 0.19, 0.24], 0.7)); L.push(paint(plain(blob(0.6, 0.26, 0.6, 2).translate(cx, cy + 1.15, cz)), () => SNOWC));
  const win = (x, y, z, ry, ww = 0.95, hh = 0.95) => { const t = (g) => g.rotateY(ry).translate(x, y, z); G.push(plain(t(new THREE.PlaneGeometry(ww, hh).translate(0, 0, 0.27)))); for (const [a, b, c, e] of [[0, 0, 0.07, hh], [0, 0, ww, 0.07], [0, hh / 2, ww + 0.25, 0.13], [0, -hh / 2, ww + 0.3, 0.15], [-ww / 2, 0, 0.12, hh], [ww / 2, 0, 0.12, hh]]) L.push(tint(t(rbox(c, e, 0.14, 0.03, 1).translate(a, b, 0.30)), [0.23, 0.12, 0.07])); L.push(paint(plain(t(blob(ww * 0.62, 0.12, 0.17, seed, 0.12, 0).translate(0, -hh / 2 + 0.12, 0.38))), () => SNOWC)); };
  win(-w * 0.27, 1.65, d / 2, 0); win(w * 0.29, 1.65, d / 2, 0); win(w / 2, 1.65, 0, Math.PI / 2, 1.2); win(-w / 2, 1.65, 0, -Math.PI / 2, 1.2); win(w / 2 - 0.12, h + 0.95, 0, Math.PI / 2, 0.75, 0.75); win(0, 1.65, -d / 2, Math.PI, 1.3);
  L.push(tint(rbox(1.05, 2.0, 0.18, 0.06).translate(0.02, 1.05, d / 2 + 0.22), [0.36, 0.07, 0.08], 0.3)); G.push(plain(new THREE.PlaneGeometry(0.42, 0.42).translate(0.02, 1.55, d / 2 + 0.33)));
  for (const s of [-1, 1]) L.push(tint(rbox(0.13, 2.2, 0.24, 0.04).translate(s * 0.6, 1.1, d / 2 + 0.24), [0.23, 0.12, 0.07]));
  const ic = rng(seed + 5); for (const s of [-1, 1]) for (let i = 0; i < 13; i++) { const l = 0.25 + ic() ** 2 * 0.9; L.push(tint(new THREE.ConeGeometry(0.055 + l * 0.05, l, 5).rotateX(Math.PI).translate((i / 12 - 0.5) * (w + 1.2), h - 0.72 - l / 2, s * (d / 2 + 0.82)), [0.42, 0.72, 0.92])); }
  return { solid: mergeGeometries(L), glass: mergeGeometries(G), smoke: V(cx, cy + 1.4, cz) };
}

/* Little onlookers wrapped up against the cold, each with their own coat. */
function onlooker(k) { // two builds: tall with a scarf, short with a lantern
  const L = [], coat = [1, 1, 1], fur = [1.5, 1.35, 1.2], w = k ? 1.12 : 0.92, h = k ? 0.86 : 1.06, skin = k ? [0.50, 0.30, 0.22] : [0.80, 0.54, 0.42], hat = k ? [1.5, 1.2, 0.5] : [0.35, 0.5, 0.9];
  L.push(tint(new THREE.LatheGeometry([[0, 0.20], [0.36, 0.20], [0.39, 0.30], [0.34, 0.62], [0.30, 0.84], [0.17, 1.0], [0, 1.02]].map((p) => new THREE.Vector2(p[0] * w, p[1] * h)), 16), coat)); L.push(tint(new THREE.TorusGeometry(0.375 * w, 0.055, 5, 12).rotateX(Math.PI / 2).translate(0, 0.23 * h, 0), fur));
  L.push(tint(new THREE.SphereGeometry(0.195, 10, 8).translate(0, 1.14 * h, 0.02), skin)); L.push(tint(blob(0.225, 0.17, 0.22, 4, 0.02).translate(0, 1.255 * h, -0.02), hat)); L.push(tint(new THREE.TorusGeometry(0.192, 0.045, 5, 11).rotateX(Math.PI / 2 - 0.12).translate(0, 1.20 * h, 0), fur)); L.push(tint(blob(0.075, 0.075, 0.075, 6, 0.2, 0).translate(0, 1.255 * h + 0.19, -0.02), fur)); L.push(tint(new THREE.TorusGeometry(0.16, 0.065, 5, 11).rotateX(Math.PI / 2).translate(0, 1.0 * h, 0.01), hat)); L.push(tint(rbox(0.11, 0.34, 0.05, 0.02, 1).rotateZ(0.12).translate(0.07, 0.82 * h, 0.30 * w), hat));
  const arm = (a, b, c) => { L.push(tint(tube([a, b, c], 0.082, 4, 6), coat)); L.push(tint(new THREE.SphereGeometry(0.092, 7, 5).translate(c.x, c.y, c.z), hat)); };
  if (k) { arm(V(0.26, 0.76, 0), V(0.40, 0.62, 0.14), V(0.24, 0.55, 0.34)); arm(V(-0.26, 0.76, 0), V(-0.44, 0.86, 0.08), V(-0.46, 1.16, 0.14)); } else { arm(V(0.22, 0.90, 0), V(0.38, 1.04, 0.06), V(0.34, 1.38, 0.12)); arm(V(-0.22, 0.90, 0), V(-0.38, 0.72, 0.10), V(-0.26, 0.60, 0.30)); L.push(tint(new THREE.CylinderGeometry(0.014, 0.014, 0.62, 5).translate(0.34, 1.62, 0.12), DARK), tint(rbox(0.36, 0.22, 0.02, 0.008, 1).translate(0.53, 1.80, 0.12), [1.6, 0.35, 0.3])); }
  for (const s of [-1, 1]) { L.push(tint(blob(0.12, 0.13, 0.17, s + 2, 0.02, 0).translate(s * 0.15, 0.10, 0.04), DARK)); L.push(tint(new THREE.SphereGeometry(0.021, 6, 5).translate(s * 0.065, 1.145 * h, 0.205), [0.02, 0.02, 0.04])); }
  return mergeGeometries(L);
}

export function buildProps(scene, Q, land) {
  const R = rng(11), glows = [], mists = [], smokes = [], movers = [], bake = [], shadowy = (m, c = true) => { m.castShadow = c; m.receiveShadow = true; scene.add(m); return m; };
  const solid = (extra = {}) => dress(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.78, envMapIntensity: 0.6 }), { glow: 1, ...extra });
  const wood = solid({ fpars: SNOW, color: `vec4 t=texture2D(uNoise,vWP.xz*.2+vWP.y*.23);float sn=step(.6,diffuseColor.b)*step(.55,diffuseColor.r);diffuseColor.rgb*=.75+.5*t.g;rough_=mix(.62+.3*t.r,.85,sn);add_=sn*snowBody(N_,V_)+pow(1.-max(dot(N_,V_),0.),3.)*vec3(.03,.06,.11);` });
  const glassWarm = new THREE.MeshBasicMaterial({ color: new THREE.Color(5.2, 2.55, 0.85) });
  const queue = []; // built after all lamps exist
  const scatters = [], heavy = [], spread = (geo, far, mat, list, o) => { if (!list.length) return; const s = new Scatter(list, geo, far, mat, o); scatters.push(s); s.meshes.forEach((m) => scene.add(m)); heavy.push(...(o.reflect ? [s.a] : s.meshes)); return s; };

  /* Lanterns line the road, always on the ploughed bank. */
  const posts = [], step = LEN / Math.round(LEN / 17);
  for (let i = 0; i * step < LEN - 1; i++) for (const sd of i % 2 ? [-1] : [1]) {
    const s = i * step + 4, o = onTrack(s), inT = s > TUNNEL[0] - 6 && s < TUNNEL[1] + 6, nearB = Math.abs(s - BRIDGE) < 17;
    if (inT) continue; const x = sd * (nearB ? 7.0 : 8.0), p = o.p.clone().addScaledVector(o.r, x); p.y += nearB ? 0.5 : 0.55;
    const ry = Math.atan2(o.r.z * sd, -o.r.x * sd), lp = p.clone().addScaledVector(o.r, -sd * 0.98); lp.y += 3.13;
    posts.push({ p, ry, s: 1, gk: 0.4 }); addLamp(lp, WARM, 1.25, 8.5); glows.push({ p: lp, size: 5.2, c: [1.15, 0.56, 0.20] });
  }
  queue.push(() => { spread(lantern(), paint(plain(new THREE.CylinderGeometry(0.07, 0.10, 4.6, 4).translate(0, 1.5, 0)), () => WOOD), wood, posts, { swap: 48, end: 190, far: false }); spread(lampGlass(), plain(new THREE.OctahedronGeometry(0.26).translate(0.98, 3.13, 0)), glassWarm, posts.map((p) => ({ ...p, c: null })), { swap: 40, end: 260, near: false, far: false, glow: false }); });

  /* Village by the start. */
  const cabs = []; [[-44, 100, 0.25], [-24, 104, -0.1], [22, 105, 0.05], [44, 103, -0.3], [2, 112, 0], [-62, 106, 0.5], [68, 96, -0.7], [-10, 61, 3.3], [120, 44, -1.4], [-104, 34, 1.4]].forEach(([x, z, ry], i) => { const y = height(x, z) - 0.1, c = cabin(i + 2), g = new THREE.Group(); const face = z < 70 && i === 7 ? ry : Math.PI + ry;
    const M = mat4(V(x, y, z), new THREE.Quaternion().setFromAxisAngle(Y, face), V(1.12, 1.12, 1.12)); c.solid.applyMatrix4(M); c.glass.applyMatrix4(M); cabs.push(c); smokes.push(c.smoke.clone().applyMatrix4(M));
    for (const q of [V(-1.4, 1.5, 4.0), V(1.5, 1.5, 4.0)]) addLamp(q.applyMatrix4(M), [1, 0.46, 0.15], 0.9, 6.5); for (const q of [V(3.9, 1.5, 0), V(-3.9, 1.5, 0)]) addLamp(q.applyMatrix4(M), [1, 0.46, 0.15], 0.6, 5); glows.push({ p: V(0, 1.7, 3.2).applyMatrix4(M), size: 8, c: [0.42, 0.19, 0.06] }); });
  queue.push(() => { cabs.forEach((c) => shadowy(new THREE.Mesh(bakeGlow(c.solid), wood))); scene.add(new THREE.Mesh(mergeGeometries(cabs.map((c) => c.glass)), glassWarm)); });

  /* Start arch: two ice pillars, a timber beam, a lit name board. */
  {
    const o = onTrack(START + 1.5), L = [], I = [], ry = Math.atan2(o.t.x, o.t.z), M = mat4(o.p, new THREE.Quaternion().setFromAxisAngle(Y, ry), V(1, 1, 1));
    for (const s of [-1, 1]) {
      for (let i = 0; i < 6; i++) { const a = i * 1.1 + s, h = i ? 3.4 + ((i * 37) % 10) * 0.42 : 9.2, d = i ? 1.15 : 0; I.push(shard(h, i ? 0.62 : 1.05, i + s * 7).rotateZ(i ? -Math.cos(a) * 0.14 : 0).rotateX(i ? Math.sin(a) * 0.14 : 0).translate(s * 9 + Math.cos(a) * d, -0.4, Math.sin(a) * d)); }
      L.push(tint(rbox(0.5, 8.4, 0.5, 0.1).translate(s * 7.6, 3.8, 0), WOOD, 0.5, s)); L.push(tint(rbox(0.32, 3.1, 0.32, 0.07).rotateZ(s * 0.72).translate(s * 6.8, 6.6, 0), WOOD, 0.5)); addLamp(V(s * 8.2, 3, 1.4).applyMatrix4(M), CYAN, 0.45, 7);
    }
    L.push(tint(rbox(17.4, 0.62, 0.62, 0.12, 4).translate(0, 8.0, 0), WOOD, 0.5)); L.push(tint(rbox(15, 0.36, 0.42, 0.09, 4).translate(0, 5.35, 0), WOOD, 0.5)); L.push(paint(plain(blob(8.8, 0.34, 0.52, 4, 0.16, 3).translate(0, 8.42, 0)), () => SNOWC));
    for (const s of [-1, 1]) L.push(tint(rbox(12.9, 0.12, 0.2, 0.05).translate(0, 6.65 + s * 1.02, 0), [0.5, 0.33, 0.16]), tint(rbox(0.2, 2.1, 0.2, 0.05).translate(s * 6.45, 6.65, 0), [0.5, 0.33, 0.16]));
    const c = document.createElement('canvas'); c.width = 1024; c.height = 160; const x = c.getContext('2d'); const gr = x.createLinearGradient(0, 0, 0, 160); gr.addColorStop(0, '#0d3a63'); gr.addColorStop(1, '#0a1f45'); x.fillStyle = gr; x.fillRect(0, 0, 1024, 160);
    x.fillStyle = '#c9203a'; for (const s of [0, 1]) for (let i = 0; i < 4; i++) { x.beginPath(); const a = s ? 1024 - i * 46 : i * 46, k = s ? -1 : 1; x.moveTo(a, 0); x.lineTo(a + k * 24, 0); x.lineTo(a + k * 64, 80); x.lineTo(a + k * 24, 160); x.lineTo(a, 160); x.lineTo(a + k * 40, 80); x.fill(); }
    x.font = '800 104px "Lilita One", "Baloo 2", sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.lineJoin = 'round'; x.strokeStyle = '#071634'; x.lineWidth = 16; x.strokeText('PUNCAK BEKU', 512, 86); x.fillStyle = '#fff3dc'; x.fillText('PUNCAK BEKU', 512, 86);
    const tx = new THREE.CanvasTexture(c); tx.colorSpace = THREE.SRGBColorSpace; tx.anisotropy = 8; const bm = new THREE.MeshBasicMaterial({ map: tx, color: new THREE.Color(1.15, 1.15, 1.15) });
    for (const s of [0, 1]) { const b = new THREE.Mesh(new THREE.PlaneGeometry(12.8, 2), bm); b.applyMatrix4(M.clone().multiply(new THREE.Matrix4().makeRotationY(s * Math.PI)).multiply(new THREE.Matrix4().makeTranslation(0, 6.65, 0.09))); scene.add(b); }
    for (let i = -3; i <= 3; i++) { addLamp(V(i * 2, 5.0, 0).applyMatrix4(M), i % 2 ? WARM : [1, .62, .3], 0.55, 6); glows.push({ p: V(i * 2, 5.0, 0).applyMatrix4(M), size: 2.6, c: [1.1, 0.55, 0.22] }); }
    const bulbs = new THREE.InstancedMesh(new THREE.SphereGeometry(0.17, 10, 8), glassWarm, 7); for (let i = -3; i <= 3; i++) bulbs.setMatrixAt(i + 3, M.clone().multiply(new THREE.Matrix4().makeTranslation(i * 2, 5.0, 0))); scene.add(bulbs);
    queue.push(() => { shadowy(new THREE.Mesh(bakeGlow(mergeGeometries(L).applyMatrix4(M)), wood)); shadowy(new THREE.Mesh(bakeGlow(mergeGeometries(I).applyMatrix4(M)), iceMat({ snow: 0.9 }))); });
  }

  /* Strings of bulbs across the start straight. */
  {
    const cols = [[4.6, 1.5, 0.5], [0.7, 3.0, 4.4], [4.6, 0.9, 1.5], [4.4, 3.2, 1.0]], pos = [], wires = [], poles = [];
    for (let k = -3; k <= 3; k++) { if (!k) continue; const o = onTrack(START + k * 13 + 1), a = o.p.clone().addScaledVector(o.r, -9.4), b = o.p.clone().addScaledVector(o.r, 9.4); a.y += 7.4; b.y += 7.4;
      for (const e of [a, b]) poles.push(tint(tube([V(e.x, e.y - 8.4, e.z), V(e.x + 0.05, e.y - 4, e.z), V(e.x, e.y + 0.15, e.z)], 0.13, 4, 7), WOOD, 0.4), paint(plain(blob(0.26, 0.15, 0.26, k).translate(e.x, e.y + 0.2, e.z)), () => SNOWC));
      const pts = []; for (let i = 0; i <= 18; i++) { const t = i / 18, p = a.clone().lerp(b, t); p.y -= Math.sin(t * Math.PI) * 1.5; pts.push(p); if (i && i < 18) { pos.push([p.clone().add(V(0, -0.2, 0)), cols[(i + k + 9) % 4]]); if (i % 3 === 0) { const c = cols[(i + k + 9) % 4]; addLamp(p, c.map((v) => v / 4.6), 0.30, 7); } } }
      wires.push(tint(tube(pts, 0.022, 24, 4), DARK)); }
    const m = new THREE.InstancedMesh(new THREE.SphereGeometry(0.125, 8, 6).scale(1, 1.25, 1), new THREE.MeshBasicMaterial(), pos.length); pos.forEach(([p, c], i) => { m.setMatrixAt(i, new THREE.Matrix4().makeTranslation(p.x, p.y, p.z)); m.setColorAt(i, new THREE.Color(...c)); glows.push({ p, size: 1.5, c: c.map((v) => v * 0.17) }); }); m.computeBoundingSphere(); scene.add(m);
    queue.push(() => shadowy(new THREE.Mesh(bakeGlow(mergeGeometries([...poles, ...wires])), wood), false));
  }

  /* Ice crystals: in the tunnel, at the waterfall, along the hairpins. */
  const cry = [], big = [];
  for (let i = 0; i < 15; i++) { const s = lerp(TUNNEL[0] + 4, TUNNEL[1] - 4, i / 14), sd = i % 2 ? 1 : -1, o = onTrack(s, sd * 8.3, 0.1), c = i % 3 === 1 ? [0.42, 0.30, 1.0] : CYAN; cry.push({ p: o.p.clone(), ry: i * 2, s: 0.8 + (i % 3) * 0.24, c, gk: 0.5, q: new THREE.Quaternion().setFromAxisAngle(o.t, -sd * 0.35) }); const l = o.p.clone().addScaledVector(o.r, -sd * 1.3); l.y += 1.7; addLamp(l, c, 0.75, 8); glows.push({ p: l, size: 6, c: c.map((v) => v * 0.33) }); }
  F.forEach((f, i) => { if (i % 9 || Math.abs(f.k) < 0.028) return; const s = (i / N) * LEN; if (s > TUNNEL[0] - 8 && s < TUNNEL[1] + 8) return; if (Math.abs(s - BRIDGE) < 20) return; const sd = f.k < 0 ? -1 : 1, x = sd * (10.8 + R() * 1.2), p = f.p.clone().addScaledVector(f.r, x), c = R() > 0.65 ? [0.42, 0.30, 1] : CYAN; p.y = Math.min(p.y, height(p.x, p.z) + 1.2) - 0.3; cry.push({ p, ry: R() * 6, s: 0.8 + R() * 0.7, c, gk: 0.4 }); const l = p.clone().addScaledVector(f.r, -sd * 1.2); l.y += 2; addLamp(l, c, 0.55, 7); glows.push({ p: l, size: 5.5, c: c.map((v) => v * 0.26) }); });
  const crystalMat = dress(new THREE.MeshStandardMaterial({ roughness: 0.08, envMapIntensity: 1.5 }), { kind: 'crystal', glow: 1, color: `float fr=pow(1.-max(dot(N_,V_),0.),2.);vec3 tc=diffuseColor.rgb;float t=texture2D(uNoise,vWP.xy*.22+vWP.z*.17).r;
    add_=tc*(.30+1.9*pow(t,2.2)+.35*sin(uTime*1.3+vWP.x)*t)+mix(tc,vec3(1.),.5)*fr*.9;diffuseColor.rgb=mix(tc*.35,vec3(.8,.95,1.),.25);` });
  queue.push(() => { cry.forEach((c) => { c.c = c.c; }); [0, 1].forEach((k) => spread(cluster(k ? 5 : 9, 6), cluster(3, 3), crystalMat, cry.filter((_, i) => i % 2 === k), { swap: 60, end: 170, near: false, far: false })); });

  /* Giant shards leaning out of the central peak and around the tunnel. */
  { const G = []; const put = (x, z, h, r, lean, dir, sd) => { const n = normalAt(x, z, 2.5).multiplyScalar(1.1).add(V(0, 0.42 - lean * 0.3, 0)).normalize(); G.push(shard(h, r, sd).applyQuaternion(new THREE.Quaternion().setFromUnitVectors(Y, n)).translate(x, height(x, z), z)); };
    for (let i = 0; i < 26; i++) { const a = 0.35 + (i / 25) * 2.5 + (R() - 0.5) * 0.12, d = 20 + R() * 13, x = PEAK.x + Math.cos(a) * d, z = PEAK.z + Math.sin(a) * d; if (Math.abs(x - 12) < 6 && z > -20) continue; put(x, z, 7 + R() ** 2 * 17, 1.3 + R() * 1.7, 0.22 + R() * 0.45, a + (R() - 0.5) * 0.6, i + 50); }
    for (let i = 0; i < 16; i++) { const e = i < 8 ? 0 : 1, s = TUNNEL[e] + (e ? 1 : -1) * (-2 + (i % 4) * 1.6), sd = i % 2 ? 1 : -1, o = onTrack(s, sd * (15 + R() * 6)); const h = 8 + R() * 12; G.push(shard(h, 1.4 + R(), i + 90).rotateZ(-(0.15 + R() * 0.3)).rotateY(-Math.atan2(o.r.z * sd, o.r.x * sd)).translate(o.p.x, height(o.p.x, o.p.z) - 1.5, o.p.z)); }
    queue.push(() => shadowy(new THREE.Mesh(bakeGlow(mergeGeometries(G)), iceMat({ snow: 0.85 })))); }

  /* Frozen waterfall from the peak toward the lake. */
  { const v = [], ix = [], nx = 36, ny = 56, x0 = 12;
    for (let j = 0; j <= ny; j++) for (let i = 0; i <= nx; i++) { const t = j / ny, u = i / nx - 0.5, z = lerp(-27, 4, t ** 0.95), w = lerp(6, 19, t ** 1.4), x = x0 + u * w + noise(t * 3, 2) * 1.5, h = Math.max(height(x0 + noise(t * 3, 2) * 1.5, z), height(x, z)), fold = Math.abs(noise(u * 9, t * 1.1)) * 2.0 + Math.abs(noise(u * 22, t * 2)) * 0.7; v.push(x, lerp(height(x, z + fold * 0.6), h, 0.25) + 0.9 + fold * 0.5 - Math.abs(u) ** 3 * lerp(13, 7, t) - smooth(0.80, 1, t) * 1.6, z + fold); }
    for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const q = j * (nx + 1) + i; ix.push(q, q + nx + 1, q + 1, q + 1, q + nx + 1, q + nx + 2); }
    let g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); g.setIndex(ix); g.computeVertexNormals(); g = plain(g);
    for (const t of [0.35, 0.7, 1]) { const z = lerp(-27, -5.5, t), l = V(x0, height(x0, z) + 4, z + 3); addLamp(l, CYAN, 1.5, 13); glows.push({ p: l, size: 15, c: [0.02, 0.09, 0.13] }); }
    for (const e of [-5, 0, 5]) mists.push({ p: V(x0 + e, height(x0 + e, -5) + 2.5, -3), size: 17, c: [0.030, 0.085, 0.115] });
    queue.push(() => { shadowy(new THREE.Mesh(bakeGlow(g), iceMat({ snow: 0.35, deep: 2.6, side: THREE.DoubleSide }))); }); }

  /* Ice bridge ribs under the road across the ravine. */
  { const I = []; for (let k = -2; k <= 2; k++) { const o = onTrack(BRIDGE + k * 6.5), a = Math.atan2(o.r.x, o.r.z); for (const s of [-1, 1]) { const h = 20 - Math.abs(k) * 4; I.push(shard(h, 1.5, k * 3 + s + 200, 0.03).rotateX(Math.PI).rotateX(s * -0.16).rotateY(a).translate(o.p.x + o.r.x * s * 4.6, o.p.y - 1.2, o.p.z + o.r.z * s * 4.6)); } I.push(plain(rbox(1.6, 1.5, 15.2, 0.35, 3).rotateY(a).translate(o.p.x, o.p.y - 2.3, o.p.z))); }
    for (const x of [-26, -13, 0, 13, 26]) { const o = onTrack(BRIDGE), p = o.p.clone().addScaledVector(o.r, x); p.y -= 19; addLamp(p, CYAN, 2.4, 15); mists.push({ p: p.clone(), size: 34, c: [0.020, 0.085, 0.13] }); glows.push({ p, size: 26, c: [0.03, 0.15, 0.22] }); }
    queue.push(() => shadowy(new THREE.Mesh(bakeGlow(mergeGeometries(I.map(plain))), iceMat({ snow: 0.8 })))); }

  /* Arrow boards on the outside of tight corners. */
  { const G = [], A = []; let last = -99; F.forEach((f, i) => { const s = (i / N) * LEN; if (Math.abs(f.k) < 0.034 || s - last < 8.5 || (s > TUNNEL[0] - 10 && s < TUNNEL[1] + 10) || Math.abs(s - BRIDGE) < 18) return; last = s; const right = f.k < 0, sd = right ? -1 : 1, o = onTrack(s, sd * 8.9), ry = Math.atan2(-f.t.x * 0.8 - o.r.x * sd * 0.6, -f.t.z * 0.8 - o.r.z * sd * 0.6), at = (g) => g.rotateY(ry).translate(o.p.x, o.p.y + 1.1, o.p.z);
      G.push(tint(at(rbox(2.5, 1.35, 0.18, 0.12, 3).translate(0, 0.75, 0)), [0.06, 0.10, 0.22]), tint(at(new THREE.CylinderGeometry(0.09, 0.09, 1.6, 6).translate(-0.8, -0.4, -0.1)), WOOD), tint(at(new THREE.CylinderGeometry(0.09, 0.09, 1.6, 6).translate(0.8, -0.4, -0.1)), WOOD), paint(plain(at(blob(1.25, 0.15, 0.2, i).translate(0, 1.46, 0))), () => SNOWC));
      for (const k of [-0.62, 0.12]) { const d = right ? 1 : -1, sh = new THREE.Shape([[0, 0], [0.34, 0], [0.78, 0.44], [0.34, 0.88], [0, 0.88], [0.44, 0.44]].map(([x, y]) => new THREE.Vector2((x + k - 0.25) * d, y - 0.44))); A.push(plain(at(new THREE.ShapeGeometry(sh).translate(0, 0.75, 0.10)))); } });
    if (G.length) { queue.push(() => shadowy(new THREE.Mesh(bakeGlow(mergeGeometries(G)), wood))); scene.add(new THREE.Mesh(mergeGeometries(A), new THREE.MeshBasicMaterial({ color: new THREE.Color(2.2, 0.26, 0.36), side: THREE.DoubleSide }))); } }

  /* Speed strips set into the ice. */
  { const s0 = [START + 46, TUNNEL[1] + 24, BRIDGE + 44], v = [], uv = [], ix = []; s0.forEach((s, k) => { const n = 12, lat = [1.8, -1.6, 0][k]; for (let i = 0; i <= n; i++) for (const e of [-1, 1]) { const o = onTrack(s + i * 0.6, lat + e * 1.5, 0.045); v.push(...o.p.toArray()); uv.push((e + 1) / 2, i / n); if (e > 0 && i < n) { const q = v.length / 3 - 2; ix.push(q, q + 1, q + 2, q + 1, q + 3, q + 2); } } addLamp(onTrack(s + 3.5, lat, 0.9).p, CYAN, 0.8, 6); });
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(ix);
    const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms: { uTime: U.uTime }, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, blending: THREE.AdditiveBlending, vertexShader: 'varying vec2 q;void main(){q=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: `varying vec2 q;uniform float uTime;void main(){float x=abs(q.x-.5)*2.;float f=fract(q.y*4.+x*.55-uTime*1.6);float a=smoothstep(.0,.12,f)*smoothstep(.62,.42,f)*smoothstep(1.,.9,x);float e=smoothstep(.90,.96,x)*smoothstep(1.,.97,x);float w=smoothstep(0.,.06,q.y)*smoothstep(1.,.94,q.y);gl_FragColor=vec4((vec3(.03,.55,.85)*a+vec3(.05,.70,1.0)*e+vec3(.004,.03,.06))*w,1.);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}` })); m.renderOrder = 2; scene.add(m); }

  /* Forest and rocks. */
  { const lists = [[], [], []], rocks = [[], []], want = Q.trees; let g = 0, tries = 0;
    while (g < want && tries++ < want * 14) { const a = R() * 6.283, r = 20 + R() ** 0.8 * 165, x = Math.cos(a) * r, z = Math.sin(a) * r; const [d] = trackInfo(x, z); if (d < 14.5 || d > 95 || nearCuts(rules.cuts, x, z)[0] < 9) continue; if (fbm(x * 0.022 + 5, z * 0.022, 3) < -0.10 + (d > 45 ? 0.05 : -0.08)) continue; if (Math.hypot(x - LAKE.x, (z - LAKE.z) * 1.12) < LAKE.r + 7) continue; if (cabs.length && z > 90 && z < 120 && Math.abs(x) < 74) { if (z < 111) continue; } if (Math.hypot(x + 10, z - 61) < 9 || Math.hypot(x - 120, z - 44) < 9 || Math.hypot(x + 104, z - 34) < 9) continue;
      const n = normalAt(x, z); if (n.y < 0.80) continue; const s = (0.62 + R() ** 1.6 * 1.0) * (d < 20 ? 0.8 : 1); lists[g % 3].push({ p: V(x, height(x, z) - 0.25, z), ry: R() * 6.28, s: V(s * (0.9 + R() * 0.25), s, s * (0.9 + R() * 0.25)), gy: 2.4, gk: 0.9 }); g++; }
    for (let i = 0; i < 150; i++) { const f = F[(R() * N) | 0], sd = R() > 0.5 ? 1 : -1, p = f.p.clone().addScaledVector(f.r, sd * (13 + R() ** 2 * 26)); if (Math.hypot(p.x - LAKE.x, (p.z - LAKE.z) * 1.12) < LAKE.r - 2 || trackInfo(p.x, p.z)[0] < 12.5 || nearCuts(rules.cuts, p.x, p.z)[0] < 8 || (p.z > 92 && Math.abs(p.x) < 74)) continue; p.y = height(p.x, p.z); const s = 0.5 + R() ** 3 * 2.8; rocks[i % 2].push({ p, ry: R() * 6, s: V(s, s * (0.7 + R() * 0.5), s), gy: 0.6 }); }
    const pm = solid({ fpars: SNOW, vert: '#ifdef USE_INSTANCING\n float sw=sin(uTime*1.1+instanceMatrix[3].x*.35+instanceMatrix[3].z*.2);transformed.x+=sw*.0022*position.y*position.y;\n#endif', color: 'float sn=smoothstep(.45,.7,diffuseColor.r);vec4 t=texture2D(uNoise,vWP.xz*.25+vWP.y*.31);diffuseColor.rgb*=.8+.35*t.g;rough_=.85;add_=sn*snowBody(N_,V_)*1.3+vec3(.02,.05,.09)*pow(1.-max(dot(N_,V_),0.),2.);' });
    const rm = solid({ bump: 1, fpars: SNOW, color: 'vec4 t=texture2D(uNoise,vWP.xz*.12+vWP.y*.17);float sn=smoothstep(.38,.62,N_.y+(t.r-.5)*.5);diffuseColor.rgb=mix(diffuseColor.rgb*(.6+t.g),vec3(.84,.91,1.),sn);rough_=mix(.55,.85,sn);N_=normalize(N_+(t.rga-.5)*.5);add_=sn*snowBody(N_,V_)+(1.-sn)*pow(1.-max(dot(N_,V_),0.),3.)*vec3(.05,.10,.16);' });
    queue.push(() => { [3, 14, 27].forEach((s, i) => spread(pine(s), pine(s, 1), pm, lists[i], { swap: 48, end: 260, reflect: 1 })); rocks.forEach((l, i) => spread(rock(i * 9 + 2), null, rm, l, { end: 90 })); }); }

  /* Onlookers near the start. */
  { const l = [], cs = [[0.42, 0.045, 0.06], [0.50, 0.22, 0.04], [0.04, 0.17, 0.30], [0.16, 0.08, 0.20], [0.05, 0.19, 0.17], [0.34, 0.27, 0.20]]; for (let i = 0; i < Q.crowd; i++) { const s = START - 34 + R() * 70, sd = R() > 0.24 ? 1 : -1, o = onTrack(s, sd * (9.7 + R() * 1.8)); if (l.some((q) => q.p.distanceTo(o.p) < 0.85)) continue; o.p.y += 0.55 - (Math.abs(o.p.z) > 0 ? 0 : 0); l.push({ p: o.p.clone(), ry: Math.atan2(-o.r.x * sd, -o.r.z * sd) + (R() - 0.5) * 0.7, s: 0.85 + R() * 0.45, c: cs[(R() * 6) | 0], gy: 1, gk: 1.5 }); }
    const m = solid({ vert: '#ifdef USE_INSTANCING\n float ph=instanceMatrix[3].x*2.7+instanceMatrix[3].z;float hop=abs(sin(uTime*3.4+ph));transformed.y+=hop*.13*step(.3,fract(ph));transformed.x+=sin(uTime*3.4+ph)*.07*position.y;transformed.y*=1.+.05*hop;\n#endif', color: 'add_=pow(1.-max(dot(N_,V_),0.),2.5)*vec3(.07,.12,.19);' });
    queue.push(() => [0, 1].forEach((k) => spread(onlooker(k), null, m, l.filter((_, i) => i % 2 === k), { end: 85, r: 3, near: false }))); }

  /* Cable cars climb from the village to the peak. */
  { const a = V(-26, height(-26, 98) + 13, 98), b = V(-8, height(-8, -30) + 7, -30), path = (t) => { const p = a.clone().lerp(b, t); p.y -= Math.sin(t * Math.PI) * 7; return p; }, L = [], pts = [];
    for (let i = 0; i <= 30; i++) pts.push(path(i / 30)); L.push(tint(tube(pts, 0.05, 60, 5), DARK)); L.push(tint(new THREE.CylinderGeometry(0.3, 0.55, 15, 8).translate(a.x, a.y - 7, a.z), WOOD, 0.4), tint(rbox(3.4, 0.4, 0.5, 0.1).translate(a.x, a.y + 0.3, a.z), WOOD));
    queue.push(() => shadowy(new THREE.Mesh(bakeGlow(mergeGeometries(L)), wood)));
    const body = mergeGeometries([tint(rbox(1.9, 0.75, 2.5, 0.3, 4).translate(0, -3.15, 0), [0.55, 0.06, 0.09]), tint(rbox(1.95, 0.35, 2.55, 0.16, 3).translate(0, -1.75, 0), [0.55, 0.06, 0.09]), paint(plain(blob(1.0, 0.24, 1.3, 2).translate(0, -1.5, 0)), () => SNOWC), tint(tube([V(0, 0, 0), V(0.5, -0.4, 0), V(0.4, -1.2, 0), V(0, -1.6, 0)], 0.07, 10, 6), DARK), ...[[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([x, z]) => tint(rbox(0.12, 1.2, 0.12, 0.04).translate(x * 0.86, -2.35, z * 1.15), [0.4, 0.05, 0.07]))]);
    const nC = 4, bm = dress(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.4 }), { color: 'add_=diffuseColor.rgb*vec3(.5,.28,.12)*smoothstep(.4,-.6,N_.y)+pow(1.-max(dot(N_,V_),0.),3.)*vec3(.08,.13,.2);' }), im = new THREE.InstancedMesh(body, bm, nC), gm = new THREE.InstancedMesh(rbox(1.66, 1.1, 2.26, 0.1, 2).translate(0, -2.35, 0), new THREE.MeshBasicMaterial({ color: new THREE.Color(3.2, 1.6, 0.55) }), nC); im.frustumCulled = gm.frustumCulled = false; scene.add(im, gm);
    movers.push((time) => { for (let i = 0; i < nC; i++) { const t = (time * 0.010 + i / nC) % 1, p = path(t), q = new THREE.Quaternion().setFromEuler(new THREE.Euler(Math.sin(time * 0.8 + i) * 0.03, 3.0, Math.sin(time * 0.6 + i * 2) * 0.05)), M = mat4(p, q, V(1, 1, 1)); im.setMatrixAt(i, M); gm.setMatrixAt(i, M); } im.instanceMatrix.needsUpdate = gm.instanceMatrix.needsUpdate = true; }); }

  for (let i = 0; i < 26; i++) { const a = R() * 6.28, r = 40 + R() * 100, x = Math.cos(a) * r, z = Math.sin(a) * r; mists.push({ p: V(x, height(x, z) + 3 + R() * 4, z), size: 50 + R() * 50, c: [0.016, 0.034, 0.060] }); }
  for (let i = 0; i < 6; i++) mists.push({ p: V(LAKE.x + (R() - 0.5) * 50, LAKE.y + 2.2, LAKE.z + (R() - 0.5) * 46), size: 36, c: [0.014, 0.040, 0.062] });

  /* Bake once every lamp is known. */
  land.bake.forEach((m) => bakeGlow(m.geometry)); tile(land.terrain, (x, z) => Math.floor((x + 190) / 48) * 100 + Math.floor((z + 190) / 48)); tile(land.road, (x, z) => Math.floor((x + 190) / 45) * 100 + Math.floor((z + 190) / 45)); tile(land.far, (x, z) => Math.floor((Math.atan2(z, x) / 6.2832 + 0.5) * 9.999)); queue.forEach((f) => f());

  /* The lake mirrors the peak and the aurora. */
  const g = new THREE.CircleGeometry(LAKE.r + 6, 64), lakeShader = {
    uniforms: { color: { value: null }, tDiffuse: { value: null }, textureMatrix: { value: null }, fogColor: { value: new THREE.Color() }, fogDensity: { value: scene.fog.density }, ...U },
    vertexShader: `uniform mat4 textureMatrix;varying vec4 vUv;varying vec3 vWP;
    #include <fog_pars_vertex>
    void main(){vUv=textureMatrix*vec4(position,1.);vWP=(modelMatrix*vec4(position,1.)).xyz;vec4 mvPosition=modelViewMatrix*vec4(position,1.);gl_Position=projectionMatrix*mvPosition;
    #include <fog_vertex>
    }`,
    fragmentShader: `uniform sampler2D tDiffuse,uNoise;uniform vec3 uMoon;varying vec4 vUv;varying vec3 vWP;
    #include <fog_pars_fragment>
    ${LAMPS}
    void main(){vec3 V=normalize(cameraPosition-vWP);vec2 q=vWP.xz;vec4 a=texture2D(uNoise,q*.018),b=texture2D(uNoise,q*.10);
     vec2 pq=q-V.xz/max(V.y,.12)*.5;float cr=smoothstep(.075,.0,texture2D(uNoise,q*.021+b.rg*.012).b),deepc=smoothstep(.14,.0,texture2D(uNoise,pq*.021+b.rg*.012).b),fine=smoothstep(.06,.0,texture2D(uNoise,q*.07).b);
     float edge=length((q-vec2(${LAKE.x}.,${LAKE.z}.))*vec2(1.,1.12));
     float snow=smoothstep(.50,.66,a.r*.75+b.g*.25+smoothstep(26.,40.,edge)*.35);
     vec2 uv=vUv.xy/vUv.w+(vec2(b.r,b.a)-.5)*.020;float s=.0045+b.r*.004;
     vec3 r=texture2D(tDiffuse,uv).rgb*.34;r+=texture2D(tDiffuse,uv+vec2(s,s*1.6)).rgb*.165;r+=texture2D(tDiffuse,uv+vec2(-s,s*2.2)).rgb*.165;r+=texture2D(tDiffuse,uv+vec2(s*.6,-s*1.9)).rgb*.165;r+=texture2D(tDiffuse,uv+vec2(-s*.7,-s*1.3)).rgb*.165;
     float f=.16+.80*pow(1.-max(V.y,0.),2.6);
     vec3 ice=mix(vec3(.004,.022,.050),vec3(.012,.075,.115),a.a)+vec3(.03,.13,.18)*deepc*.55+vec3(.16,.30,.38)*(cr*.55+fine*.18);
     vec3 c=mix(ice,r,f*(1.-cr*.4));c+=lampStreak(vWP,normalize(vec3(b.r-.5,9.,b.a-.5)),V,80.)*.35;
     vec3 sn=vec3(.105,.165,.265)*(.75+.5*b.r)+r*.10;c=mix(c,sn,snow*.86);
     gl_FragColor=vec4(c,1.);
     #include <tonemapping_fragment>
     #include <colorspace_fragment>
    }`,
  };
  let lake = null, plainLake; const mirror = { rate: 1, n: 0, on: !!Q.mirror, hide: heavy };
  if (Q.mirror) { lake = new Reflector(g, { textureWidth: Q.mirror, textureHeight: Q.mirror, clipBias: 0.02, shader: lakeShader, multisample: 0 }); lake.material.fog = true;
    const render = lake.onBeforeRender; lake.onBeforeRender = (r, s, c) => { if (mirror.n++ % mirror.rate || c.position.distanceTo(lake.position) > 150) return; const was = mirror.hide.map((m) => m.visible); mirror.hide.forEach((m) => { m.visible = false; }); render.call(lake, r, s, c); mirror.hide.forEach((m, i) => { m.visible = was[i]; }); };
    lake.rotateX(-Math.PI / 2); lake.position.set(LAKE.x, LAKE.y, LAKE.z); scene.add(lake); }
  plainLake = new THREE.Mesh(g, dress(new THREE.MeshStandardMaterial({ roughness: 0.09, envMapIntensity: 1.6 }), { kind: 'lake', color: `vec2 q=vWP.xz;vec4 a=texture2D(uNoise,q*.018),b=texture2D(uNoise,q*.10);float cr=smoothstep(.075,.0,texture2D(uNoise,q*.021+b.rg*.012).b);float snow=smoothstep(.50,.66,a.r*.75+b.g*.25);diffuseColor.rgb=mix(mix(vec3(.01,.05,.09),vec3(.03,.13,.19),a.a)+cr*vec3(.2,.36,.45),vec3(.75,.85,.97),snow*.8);rough_=mix(.09,.8,snow);add_=lampStreak(vWP,N_,V_,80.)*.5;` }));
  plainLake.rotateX(-Math.PI / 2); plainLake.position.set(LAKE.x, LAKE.y, LAKE.z); scene.add(plainLake); mirror.set = (rate) => { mirror.rate = rate || 1; mirror.n = 0; if (lake) lake.visible = rate > 0; plainLake.visible = !lake || !rate; }; mirror.set(Q.mirror ? 1 : 0);

  return { glows, mists, smokes, mirror, heavy, cull: (cam, dir, cos, keep, reach) => scatters.forEach((s) => s.update(cam, dir, cos, keep, reach)), update: (t) => movers.forEach((f) => f(t)) };
}
