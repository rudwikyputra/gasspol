// The ground: rice terraces cut along contour lines, the river, the road, its verges and the two shortcuts.
import * as THREE from 'three';
import { wetPatches } from '../../street.js';
import { U, clamp, lerp, smooth, noise, fbm, ridge } from '../../common.js';
import { path, RIVER, WATER, SHORTCUTS, BRIDGE, START } from './path.js';
import { color, mix, light, bake, tint, merge, solidMat, bothMat } from './paint.js';

const { F, N, LEN, onTrack } = path;
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
export const STEP_H = 1.5; // one terrace

function toLine(x, z, ax, az, bx, bz) {
  const t = clamp(((x - ax) * (bx - ax) + (z - az) * (bz - az)) / ((bx - ax) ** 2 + (bz - az) ** 2 || 1));
  return [Math.hypot(x - ax - t * (bx - ax), z - az - t * (bz - az)), t];
}
export function riverDist(x, z) {
  let d = 1e9;
  for (let i = 0; i < RIVER.length - 1; i++) d = Math.min(d, toLine(x, z, ...RIVER[i], ...RIVER[i + 1])[0]);
  return d;
}
/* Distance to the nearest shortcut and its height there. */
export function cutDist(x, z) {
  let d = 1e9, y = 0;
  for (const c of SHORTCUTS) for (let i = 0; i < c.line.length - 1; i++) {
    const a = c.line[i], b = c.line[i + 1], [q, t] = toLine(x, z, a.x, a.z, b.x, b.z);
    if (q < d) { d = q; y = lerp(a.y, b.y, t); }
  }
  return [d, y];
}
/* Distance to the road, the road's height there (banking included) and a smooth height for further out. */
export function trackInfo(x, z) {
  let m = 1e9, j = 0, w = 0, h = 0;
  for (let i = 0; i < N; i += 3) { const p = F[i].p, d = (p.x - x) ** 2 + (p.z - z) ** 2; if (d < m) { m = d; j = i; } const q = 1 / (d * d + 30); w += q; h += q * p.y; }
  const f = F[j], side = clamp((x - f.p.x) * f.r.x + (z - f.p.z) * f.r.z, -10, 10);
  return [Math.sqrt(m), f.p.y + side * f.r.y, h / w];
}
/* The smooth shape of the hill, before it is cut into terraces. */
export function field(x, z) {
  const R = Math.hypot(x, z + 8);
  let h = lerp(2.4, 25, smooth(70, -105, z)) + fbm(x * 0.017 + 3, z * 0.017, 4) * 11;
  h += smooth(150, 290, R) * (8 + 34 * ridge(x * 0.008 + 5, z * 0.008 + 2, 4)); // the hills all round
  if (R < 210) {
    const [d, near, broad] = trackInfo(x, z);
    h = lerp(lerp(near - 1.4, broad - 2.6, smooth(11, 18, d)), h, smooth(12.5, 34, d));
    const [c, cy] = cutDist(x, z); if (c < 10) h = lerp(Math.min(h, cy - 1.1), h, smooth(3.5, 10, c));
  }
  const r = riverDist(x, z); if (r < 11) h = lerp(Math.min(h, WATER - 0.8), h, smooth(4, 11, r));
  return h;
}

/* The top of whatever a kart finds under it off the road: the grass shoulder, the bank below it, then the
   terraces (their walls softened into short ramps, so a kart climbs them instead of jumping). */
export function ground(x, z) {
  const t = field(x, z) / STEP_H, k = Math.floor(t);
  let h = (k + smooth(0.7, 1, t - k)) * STEP_H;
  if (riverDist(x, z) < 6) h = Math.max(h, WATER);
  if (Math.hypot(x, z + 8) > 210) return h;
  const [d, near] = trackInfo(x, z); if (riverDist(x, z) < 7) return d < 7 ? near : h;
  return lerp(near, h, smooth(9.4, 12, d));
}

/* What grows on each terrace, by height: 0 flooded paddy, 1 young rice, 2 ripe rice, 3 grass and vegetables. */
const KIND = [0, 1, 0, 2, 1, 0, 3];
export const kindAt = (level) => KIND[((level % KIND.length) + KIND.length) % KIND.length];
const PEACH = [0.86, 0.55, 0.40], BLUE = [0.27, 0.50, 0.66], DEEP = [0.12, 0.27, 0.25];
const YOUNG = color(0x86c13c), YOUNG2 = color(0x5da434), RIPE = color(0xd9b341), RIPE2 = color(0xb59a35), GRASS = color(0x4f8f3a), GRASS2 = color(0x76a640);
const RIM = color(0x7cab3c), RIM2 = color(0x9a7a46), EARTH = color(0x8b5f3c), EARTH2 = color(0x5f7c33);
const UPLIT = light(0, 1, 0);
function flat(level, x, z) {
  const k = kindAt(level), n = noise(x * 0.09 + level * 7, z * 0.09), m = noise(x * 0.025 + level, z * 0.025 + 4);
  if (k === 0) { const c = mix(mix(BLUE, PEACH, clamp(m * 1.6 + 0.45)), DEEP, clamp(noise(x * 0.2, z * 0.2) * 0.8 + 0.1)); return c; } // water shows the sky
  const base = k === 1 ? mix(YOUNG, YOUNG2, clamp(n * 1.3 + 0.5)) : k === 2 ? mix(RIPE, RIPE2, clamp(n * 1.3 + 0.5)) : mix(GRASS, GRASS2, clamp(n * 1.3 + 0.5));
  return [base[0] * UPLIT[0], base[1] * UPLIT[1], base[2] * UPLIT[2]];
}
/* Denser toward the middle, where the track is. */
const squeeze = (u, half) => { const t = u * 2 - 1; return (t * 0.5 + Math.sign(t) * Math.abs(t) ** 2.6 * 0.5) * half; };

/* Cuts a grid over the smooth hill into flat terraces with upright walls and a raised rim along every edge. */
function terraces(nx, nz) {
  const pts = [];
  for (let j = 0; j <= nz; j++) for (let i = 0; i <= nx; i++) { const x = squeeze(i / nx, 340), z = squeeze(j / nz, 340) - 8; pts.push({ x, z, h: field(x, z), gx: 0, gz: 0 }); }
  for (let j = 0; j <= nz; j++) for (let i = 0; i <= nx; i++) { // uphill direction at every grid point, so neighbouring rims meet
    const p = pts[j * (nx + 1) + i], l = pts[j * (nx + 1) + Math.max(0, i - 1)], r = pts[j * (nx + 1) + Math.min(nx, i + 1)], u = pts[Math.max(0, j - 1) * (nx + 1) + i], d = pts[Math.min(nz, j + 1) * (nx + 1) + i];
    const gx = (r.h - l.h) / (r.x - l.x || 1), gz = (d.h - u.h) / (d.z - u.z || 1), g = Math.hypot(gx, gz) || 1; p.gx = gx / g; p.gz = gz / g;
  }
  const pos = [], col = [];
  const put = (x, y, z, c) => { pos.push(x, y, z); col.push(c[0], c[1], c[2]); };
  const cross = (a, b, at) => { const t = (at - a.h) / (b.h - a.h); return { x: lerp(a.x, b.x, t), z: lerp(a.z, b.z, t), h: at, gx: lerp(a.gx, b.gx, t), gz: lerp(a.gz, b.gz, t) }; };
  const clip = (poly, at, above) => {
    const out = [];
    poly.forEach((a, i) => { const b = poly[(i + 1) % poly.length], ia = above ? a.h >= at : a.h <= at, ib = above ? b.h >= at : b.h <= at; if (ia) out.push(a); if (ia !== ib) out.push(cross(a, b, at)); });
    return out;
  };
  const shade = (c, n) => [c[0] * n[0], c[1] * n[1], c[2] * n[2]];
  const wild = color(0x3f7a3a), wild2 = color(0x74983f);
  const smoothHill = (a, b, c) => { // too far to see single fields: a soft wooded hill instead
    const ux = b.x - a.x, uy = b.h - a.h, uz = b.z - a.z, vx = c.x - a.x, vy = c.h - a.h, vz = c.z - a.z, nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx, l = (ny < 0 ? -1 : 1) * (Math.hypot(nx, ny, nz) || 1), L = light(nx / l, ny / l, nz / l);
    for (const p of [a, b, c]) { const w = mix(wild, wild2, clamp(noise(p.x * 0.03, p.z * 0.03) * 1.5 + 0.4)); put(p.x, p.h - STEP_H, p.z, [w[0] * L[0], w[1] * L[1], w[2] * L[2]]); }
  };
  const triangle = (a, b, c) => {
    const far = Math.hypot((a.x + b.x + c.x) / 3, (a.z + b.z + c.z) / 3 + 8);
    const edge = 156 + noise((a.x + b.x) * 0.012, (a.z + b.z) * 0.012) * 34; // a ragged border, not a circle
    if (far > edge) smoothHill(a, b, c);
    if (far > edge + 14) return;
    const lo = Math.floor(Math.min(a.h, b.h, c.h) / STEP_H), hi = Math.floor(Math.max(a.h, b.h, c.h) / STEP_H);
    const mx = (a.x + b.x + c.x) / 3, mz = (a.z + b.z + c.z) / 3;
    for (let k = lo; k <= hi; k++) {
      const at = k * STEP_H, y = at;
      const poly = clip(clip([a, b, c], at, true), at + STEP_H, false);
      for (let i = 1; i < poly.length - 1; i++) for (const p of [poly[0], poly[i], poly[i + 1]]) put(p.x, y, p.z, flat(k, p.x, p.z));
      if (k === lo) continue;
      // the line where this terrace begins: a wall down to the one below and a rim on top
      const tri = [a, b, c], ends = [];
      tri.forEach((p, i) => { const q = tri[(i + 1) % 3]; if ((p.h >= at) !== (q.h >= at)) ends.push(cross(p, q, at)); });
      if (ends.length !== 2) continue;
      let [p, q] = ends;
      if ((q.x - p.x) * p.gz - (q.z - p.z) * p.gx < 0) [p, q] = [q, p]; // face outwards, downhill
      const top = y + 0.16, n = light(-(p.gx + q.gx) / 2, 0.15, -(p.gz + q.gz) / 2), rim = shade(mix(RIM, RIM2, clamp(noise(mx * 0.12, mz * 0.12) * 1.5 + 0.35)), UPLIT);
      // grassy at the top and bare at the foot, changing slowly along the wall so it never looks like bricks
      const moss = (v) => clamp(noise(v.x * 0.07, v.z * 0.07) * 1.2 + 0.5), wall = (v) => shade(mix(EARTH, EARTH2, moss(v)), n), foot = (v) => shade(mix(EARTH, EARTH2, moss(v) * 0.3), n.map((k) => k * 0.62));
      const below = y - STEP_H;
      for (const [v, h, cc] of [[p, below, foot], [q, below, foot], [q, top, wall], [p, below, foot], [q, top, wall], [p, top, wall]]) put(v.x, h, v.z, cc(v));
      const w = 0.55, pi = { x: p.x + p.gx * w, z: p.z + p.gz * w }, qi = { x: q.x + q.gx * w, z: q.z + q.gz * w };
      for (const v of [p, q, qi, p, qi, pi]) put(v.x, top, v.z, rim);
    }
  };
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
    const q = j * (nx + 1) + i, a = pts[q], b = pts[q + 1], c = pts[q + nx + 1], d = pts[q + nx + 2];
    triangle(a, c, b); triangle(b, c, d);
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); return g;
}
/* The terraces in square tiles, so the ones behind the camera are not drawn. */
function tiles(geo, size = 110) {
  const P = geo.attributes.position, C = geo.attributes.color, bins = new Map();
  for (let i = 0; i < P.count; i += 3) { const k = Math.floor((P.getX(i) + 400) / size) * 64 + Math.floor((P.getZ(i) + 400) / size); if (!bins.has(k)) bins.set(k, []); bins.get(k).push(i); }
  return [...bins.values()].map((tris) => {
    const p = new Float32Array(tris.length * 9), c = new Float32Array(tris.length * 9);
    tris.forEach((i, n) => { p.set(P.array.subarray(i * 3, i * 3 + 9), n * 9); c.set(C.array.subarray(i * 3, i * 3 + 9), n * 9); });
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('color', new THREE.BufferAttribute(c, 3)); g.computeBoundingSphere(); return new THREE.Mesh(g, bothMat);
  });
}

/* The road as a picture: an old village road, patched, with pale edges and a broken centre line. */
function roadPicture() {
  const W = 256, H = 256, c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d'), px = (x) => ((x + 6) / 12) * W;
  g.fillStyle = '#8a7f72'; g.fillRect(0, 0, W, H);
  let seed = 23; const r = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  for (const x of [-3.4, -1.5, 1.5, 3.4]) { g.fillStyle = 'rgba(52,44,38,.13)'; g.fillRect(px(x - 0.45), 0, px(x + 0.45) - px(x - 0.45), H); }
  for (let i = 0; i < 1500; i++) { g.fillStyle = r() > 0.5 ? 'rgba(196,182,160,.20)' : 'rgba(50,42,36,.18)'; g.beginPath(); g.ellipse(r() * W, r() * H, 0.6 + r() * 1.4, 0.5 + r() * 0.9, 0, 0, 7); g.fill(); }
  g.fillStyle = 'rgba(70,62,55,.18)'; for (let i = 0; i < 5; i++) g.fillRect(r() * W * 0.8, r() * H * 0.85, 16 + r() * 34, 12 + r() * 24);
  g.fillStyle = '#f2e6c4'; for (const x of [-5.4, 5.18]) g.fillRect(px(x), 0, px(x + 0.22) - px(x), H);
  wetPatches(g, W, H, 57, 'rgba(30,38,52,.30)', 'rgba(220,235,255,.24)');
  g.fillStyle = '#ffc52e'; for (const x of [-0.22, 0.08]) g.fillRect(px(x), 0, px(x + 0.14) - px(x), H);
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; tex.wrapT = THREE.RepeatWrapping; tex.anisotropy = 8; return tex;
}
/* A ribbon along the whole road; section(s) gives [across, up] points for that spot. */
function ribbon(section, paintAt) {
  const v = [], uv = [], col = [], ix = [], p = V(), m = section(0).length;
  for (let i = 0; i <= N; i++) {
    const f = F[i % N], s = (i / N) * LEN;
    section(s % LEN).forEach(([x, y], j) => {
      p.copy(f.p).addScaledVector(f.r, x).addScaledVector(f.u, y); v.push(p.x, p.y, p.z); uv.push((x + 6) / 12, s / 12); col.push(...paintAt(s, x, j, f, p));
      if (i < N && j < m - 1) { const q = i * m + j; ix.push(q, q + 1, q + m, q + 1, q + m + 1, q + m); }
    });
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(ix); g.computeVertexNormals(); return g;
}
export const onBridge = (s) => Math.abs(((s - BRIDGE + LEN * 1.5) % LEN) - LEN / 2) < 10;
/* Kerbs on the bends, a flat grass shoulder a kart can use, then a bank down into the paddies. No wall. */
const RED = color(0xd4482f), CREAM = color(0xf6ead0), SHOULDER = color(0x6f9c3a), SHOULDER2 = color(0x9aa24a), PATH = color(0xa9814f), SOIL = color(0x7a5334), BAMBOO = color(0xc9a45a);
const OPEN = [[6, 0.02], [6.5, 0.09], [6.56, 0.07], [7.6, 0.03], [9.4, 0.0], [10.4, -0.75], [11.4, -3.9]];
const DECK = [[6, 0.02], [6.5, 0.09], [6.56, 0.07], [6.8, 0.07], [7.0, 0.07], [7.05, -0.4], [6.6, -1.3]];
function verge(side) {
  const g = ribbon((s) => { const sec = onBridge(s) ? DECK : OPEN; return side > 0 ? sec : sec.map(([x, y]) => [-x, y]).reverse(); }, (at, x, j, f, p) => {
    const a = Math.abs(x);
    if (onBridge(at % LEN)) return Math.floor(at / 0.9) % 2 ? BAMBOO : SOIL;
    if (a < 6.53) return Math.abs(f.k) > 0.022 ? (Math.floor(at / 2.6) % 2 ? RED : CREAM) : PATH;
    if (a < 7) return PATH;
    if (a < 10) return mix(SHOULDER, SHOULDER2, clamp(noise(p.x * 0.12, p.z * 0.12) * 1.2 + 0.3));
    return SOIL;
  });
  const P = g.attributes.position;
  for (let i = 0; i < P.count; i++) { const [c, cy] = cutDist(P.getX(i), P.getZ(i)); if (c < 4.6) P.setY(i, Math.min(P.getY(i), cy - 0.04)); }
  return bake(g);
}
function startLine() {
  const list = [], o = {};
  for (let c = 0; c < 10; c++) for (let r = 0; r < 3; r++) {
    const g = new THREE.BufferGeometry(), v = [];
    for (const [ds, dx] of [[0, 0], [0, 1], [1, 0], [0, 1], [1, 1], [1, 0]]) { onTrack(START + r + ds, -5 + c + dx, 0.04, o); v.push(o.p.x, o.p.y, o.p.z); }
    g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); g.computeVertexNormals(); list.push(tint(g, (c + r) % 2 ? 0x2a2420 : 0xfff6dd, 0));
  }
  return new THREE.Mesh(merge(list), solidMat);
}

/* The points of a shortcut, every metre or so, outside the road. */
export function cutLine(c) {
  return c.line.map((p, i) => ({ p, t: c.line[Math.min(c.line.length - 1, i + 1)].clone().sub(c.line[Math.max(0, i - 1)]).normalize() })).filter(({ p }) => trackInfo(p.x, p.z)[0] > 6.4);
}
/* An embankment across the paddies: earth for the dike, wet stone and shallow water for the chute. */
function shortcutMesh(c) {
  const stone = c.id === 'saluran', line = cutLine(c), v = [], col = [], ix = [];
  const sec = [[-4.3, -3.6], [-3.5, stone ? 0.35 : 0.0], [-3.1, stone ? 0.3 : 0.07], [-1.6, 0.07], [0, 0.06], [1.6, 0.07], [3.1, stone ? 0.3 : 0.07], [3.5, stone ? 0.35 : 0.0], [4.3, -3.6]];
  const colours = stone ? [0x5d6b4a, 0x9a958a, 0xb8b2a4, 0x3f8f9a, 0x58adb4, 0x3f8f9a, 0xb8b2a4, 0x9a958a, 0x5d6b4a] : [0x6b4a30, 0x6f9c3a, 0xa9764a, 0x8a5c38, 0xb98a58, 0x8a5c38, 0xa9764a, 0x6f9c3a, 0x6b4a30];
  line.forEach(({ p, t }, i) => {
    const rx = -t.z, rz = t.x, l = Math.hypot(rx, rz) || 1;
    sec.forEach(([x, y], j) => {
      v.push(p.x + (rx / l) * x, p.y + y + 0.05, p.z + (rz / l) * x);
      const c0 = color(colours[j]), k = 1 + noise(p.x * 0.5 + j, p.z * 0.5) * 0.22, L = light(0, 1, 0); col.push(c0[0] * k * L[0], c0[1] * k * L[1], c0[2] * k * L[2]);
      if (i < line.length - 1 && j < sec.length - 1) { const q = i * sec.length + j; ix.push(q, q + 1, q + sec.length, q + 1, q + sec.length + 1, q + sec.length); }
    });
  });
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(ix);
  return new THREE.Mesh(g, bothMat);
}

/* River and spring water: flat, with slow streaks of light. */
function waterMat() {
  return new THREE.ShaderMaterial({
    uniforms: { ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog), uTime: U.uTime, uNoise: U.uNoise }, fog: true, side: THREE.DoubleSide,
    vertexShader: `varying vec2 q;
    #include <fog_pars_vertex>
    void main(){q=uv;vec4 mvPosition=modelViewMatrix*vec4(position,1.);gl_Position=projectionMatrix*mvPosition;
    #include <fog_vertex>
    }`,
    fragmentShader: `varying vec2 q;uniform float uTime;uniform sampler2D uNoise;
    #include <fog_pars_fragment>
    void main(){float a=texture2D(uNoise,vec2(q.x*.6,q.y*.8-uTime*.06)).r;float b=texture2D(uNoise,vec2(q.x*1.9+.4,q.y*2.1-uTime*.11)).a;
     vec3 c=mix(vec3(.05,.19,.20),vec3(.24,.47,.55),smoothstep(.35,.7,a));c=mix(c,vec3(1.0,.78,.60),smoothstep(.72,.86,b)*.5);
     c=mix(vec3(.55,.66,.55),c,smoothstep(0.,.14,q.x)*smoothstep(1.,.86,q.x));gl_FragColor=vec4(c,1.);
     #include <tonemapping_fragment>
     #include <colorspace_fragment>
     #include <fog_fragment>
    }`,
  });
}
function river() {
  const c = new THREE.CatmullRomCurve3(RIVER.map(([x, z]) => V(x, WATER, z))), n = Math.ceil(c.getLength() / 3), v = [], uv = [], ix = [];
  for (let i = 0; i <= n; i++) {
    const p = c.getPointAt(i / n), t = c.getTangentAt(i / n), w = i < 2 ? 2.5 + i * 1.5 : 5.6;
    for (const [e, u] of [[-1, 0], [0, 0.5], [1, 1]]) { v.push(p.x - t.z * e * w, WATER, p.z + t.x * e * w); uv.push(u, (i * 3) / 14); }
    if (i < n) for (let k = 0; k < 2; k++) { const q = i * 3 + k; ix.push(q, q + 3, q + 1, q + 1, q + 3, q + 4); }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(ix);
  return new THREE.Mesh(g, waterMat());
}

export function buildLand(scene) {
  const add = (m) => { scene.add(m); return m; };
  for (const m of tiles(terraces(180, 180))) add(m);
  const roadGeo = bake(ribbon(() => [[-6, 0.02], [-3, 0], [0, 0], [3, 0], [6, 0.02]], () => [1, 1, 1]));
  add(new THREE.Mesh(roadGeo, new THREE.MeshBasicMaterial({ map: roadPicture(), vertexColors: true })));
  add(new THREE.Mesh(verge(1), solidMat)); add(new THREE.Mesh(verge(-1), solidMat)); add(startLine());
  for (const c of SHORTCUTS) add(shortcutMesh(c));
  add(river());
  // in the full look the karts throw shadows onto the road
  const shade = add(new THREE.Mesh(roadGeo, new THREE.ShadowMaterial({ opacity: 0.34, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 })));
  shade.receiveShadow = true;
  return { shade };
}
