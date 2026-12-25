// Everything standing on the hills: tall-roofed houses, lontar palms and flat-crowned trees, grass, limestone,
// the white rock arch, torches, onlookers, galloping horses and sails out at sea.
import * as THREE from 'three';
import { U, rng, noise } from '../../common.js';
import { nearCuts } from '../../path.js';
import { path, rules, START, ARCH, SEA } from './path.js';
import { floor, ground, shore, trackInfo } from './land.js';
import { tint, bake, merge, solidMat } from './paint.js';

const { F, N, LEN, onTrack } = path;
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), UP = V(0, 1, 0);
const box = (w, h, d, x = 0, y = 0, z = 0) => new THREE.BoxGeometry(w, h, d).translate(x, y, z);
const cyl = (a, b, h, n, x = 0, y = 0, z = 0) => new THREE.CylinderGeometry(a, b, h, n).translate(x, y, z);
const lump = (r, sy, seed, detail = 1, amt = 0.2) => {
  const g = new THREE.IcosahedronGeometry(r, detail), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), k = 1 + noise(x * 1.9 / r + seed, (y + z) * 1.9 / r) * amt * 2; p.setXYZ(i, x * k, y * k * sy, z * k); }
  g.computeVertexNormals(); return g;
};
/* Places a shape: turned by ry, then moved to p. */
const at = (g, p, ry = 0) => g.rotateY(ry).translate(p.x, p.y, p.z);
const glow = (r, g, b) => new THREE.MeshBasicMaterial({ color: new THREE.Color(r, g, b) });

/* Many copies of one shape; only the ones in front of the camera are drawn. */
function scatter(scene, geo, list, far) {
  const m = new THREE.InstancedMesh(geo, solidMat, list.length), M = new THREE.Matrix4(), q = new THREE.Quaternion();
  const mats = list.map((o) => M.compose(o.p, q.setFromAxisAngle(UP, o.ry), V(o.s, o.s * (o.sy || 1), o.s)).toArray());
  m.frustumCulled = false; scene.add(m);
  const all = () => { mats.forEach((a, i) => m.instanceMatrix.array.set(a, i * 16)); m.count = list.length; m.instanceMatrix.needsUpdate = true; };
  all();
  return {
    mesh: m,
    cull(pos, dir, cos, keep, reach) {
      let n = 0; const end = far * reach, take = Math.ceil(list.length * keep);
      for (let i = 0; i < take; i++) {
        const p = list[i].p, dx = p.x - pos.x, dy = p.y - pos.y, dz = p.z - pos.z, d = Math.hypot(dx, dy, dz);
        if (d > end || (d > 22 && (dx * dir.x + dy * dir.y + dz * dir.z) / d < cos - 0.12)) continue;
        m.instanceMatrix.array.set(mats[i], n++ * 16);
      }
      m.count = n; m.instanceMatrix.needsUpdate = true;
    },
  };
}

/* Flat leaves fanned round one point: palms (up a trunk) and ferns (from the ground). */
function fronds(n, len, y, droop, hex, hex2) {
  const l = [];
  for (let i = 0; i < n; i++) {
    const a = (i / n) * 6.283 + (i % 2) * 0.3, lift = 0.55 - (i % 3) * 0.2;
    const v = [], p = [[0, 0, 0], [len * 0.45, len * lift * 0.5, -len * 0.14], [len * 0.45, len * lift * 0.5, len * 0.14], [len, len * (lift * 0.5 - droop), 0]];
    for (const k of [0, 2, 1, 1, 2, 3, 0, 1, 2, 1, 3, 2]) v.push(...p[k]); // both faces
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); g.computeVertexNormals();
    l.push(tint(g.rotateY(a).translate(0, y, 0), i % 2 ? hex : hex2));
  }
  return l;
}
/* ---------- plants and rocks (lit once, then copied) ---------- */
/* A lontar palm: a slender trunk and a round head of stiff fan leaves. */
const lontar = () => bake(merge([tint(cyl(0.2, 0.34, 8.4, 6, 0, 4.1), 0x7a6450), tint(lump(0.9, 0.9, 5).translate(0, 8.4, 0), 0x6f8a3a), ...fronds(10, 2.6, 8.6, 0.25, 0x728f34, 0x93a844), ...fronds(7, 2.2, 8.1, 0.7, 0x5f7c2e, 0xb59a48)]));
/* A savanna tree: crooked trunk, a wide flat crown. */
const flat = () => bake(merge([tint(cyl(0.22, 0.42, 3.4, 6).rotateZ(0.14).translate(-0.24, 1.6, 0), 0x6e5038), tint(cyl(0.14, 0.2, 2.2, 5).rotateZ(-0.7).translate(0.7, 3.5, 0), 0x6e5038), tint(lump(2.8, 0.32, 3).translate(-0.6, 4.2, 0), 0x6c7c30), tint(lump(1.9, 0.36, 8).translate(1.8, 4.7, 0.5), 0x879238), tint(lump(1.6, 0.34, 12, 0).translate(-1.6, 4.8, -0.9), 0x5a6a2c)]));
const tuft = () => bake(merge(fronds(7, 0.95, 0.05, 0.05, 0xa08a32, 0xd4b456)));
const stone = (seed) => bake(tint(lump(1, 0.62, seed, 1, 0.34), 0xc4b39a, 0.2, seed));

/* ---------- buildings and things ---------- */
/* A house on low posts with a wide thatch skirt and a very tall peaked middle. */
function house(p, ry, k, lit) {
  const hip = (r0, r1, h, y) => cyl(r0, r1, h, 4, 0, y).rotateY(Math.PI / 4).scale(1.2 * k, 1, k);
  const l = [];
  for (const x of [-2.7, 0, 2.7]) for (const z of [-2.2, 0, 2.2]) l.push(tint(cyl(0.16, 0.2, 1.4, 6, x * k, 0.5, z * k), 0x5a3a26));
  l.push(tint(box(7 * k, 0.26, 5.8 * k, 0, 1.25), 0x8a5a34), tint(box(5.2 * k, 1.7, 4.0 * k, 0, 2.2), 0xa9784a), tint(hip(2.3, 5.2, 1.5, 3.75), 0xa8864a), tint(hip(1.5, 2.3, 2.6, 5.8), 0x8f7040), tint(hip(1.25, 1.5, 2.0, 8.1), 0x7c6036), tint(box(2.4 * k, 0.34, 0.3, 0, 9.25), 0x5a2f28));
  for (const x of [-0.95, 0.95]) l.push(tint(new THREE.ConeGeometry(0.16, 1.1, 5).translate(x * k, 9.9, 0), 0xe8dcc0));
  l.push(tint(box(1.1, 1.3, 0.12, 0, 2.0, 2.0 * k + 0.02), 0x4a2a1c));
  for (const x of [-1.7, 1.7]) lit.push(at(box(0.6, 0.6, 0.08, x * k, 2.35, 2.0 * k + 0.04), p, ry));
  return at(merge(l), p, ry);
}
/* A sailing boat far out. */
function sail(p, ry, paint) {
  const s = new THREE.Shape([[0, 0], [3.4, 0.4], [0, 6.4]].map(([x, y]) => new THREE.Vector2(x, y)));
  const l = [tint(box(5.4, 0.9, 1.6, 0, 0.4), 0x4a2a22), tint(cyl(0.12, 0.14, 7.2, 6, 0, 4.2), 0x4a2a22), tint(new THREE.ExtrudeGeometry(s, { depth: 0.08, bevelEnabled: false }).translate(0.25, 1.3, 0), paint), tint(new THREE.ExtrudeGeometry(s, { depth: 0.08, bevelEnabled: false }).scale(-0.65, 0.75, 1).translate(-0.25, 1.3, 0), paint)];
  return at(merge(l), p, ry);
}
function banner(text) {
  const c = document.createElement('canvas'); c.width = 512; c.height = 96; const g = c.getContext('2d');
  g.fillStyle = '#8c2f34'; g.fillRect(0, 0, 512, 96); g.strokeStyle = '#ffd98a'; g.lineWidth = 8; g.strokeRect(8, 8, 496, 80);
  g.fillStyle = '#fff3da'; g.font = '46px "Lilita One", "Arial Black", sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(text, 256, 52, 450);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

/* Horses at a gallop: bodies in one draw, legs in another, each herd running a ring clear of the road. */
function horses(scene, want) {
  const R = rng(51), rings = [];
  const clear = (cx, cz, r) => { for (let a = 0; a < 6.28; a += 0.25) { const x = cx + Math.cos(a) * r, z = cz + Math.sin(a) * r; if (trackInfo(x, z)[0] < 20 || nearCuts(rules.cuts, x, z)[0] < 9 || x - shore(z) < 12 || (z > 58 && z < 126 && x > -70 && x < 60)) return false; } return true; };
  for (let i = 0; i < 4000 && rings.length < 4; i++) { const cx = (R() - 0.5) * 250, cz = (R() - 0.5) * 250, r = 8 + R() * 10; if (clear(cx, cz, r) && rings.every((o) => Math.hypot(o.cx - cx, o.cz - cz) > 45)) rings.push({ cx, cz, r, v: (7 + R() * 2.5) / r * (R() > 0.5 ? 1 : -1) }); }
  const herd = [];
  rings.forEach((o) => { for (let i = 0; i < want; i++) herd.push({ o, a: i * 0.42 + R() * 0.2, out: (R() - 0.5) * 3.4, s: 0.85 + R() * 0.3, ph: R() * 6, c: new THREE.Color([0x8a5230, 0x5a3220, 0xd9b98a, 0x3a2a26, 0xf0e4d0][(R() * 5) | 0]) }); });
  const body = bake(merge([tint(box(0.62, 0.72, 1.7, 0, 1.35), 0xffffff, 0), tint(box(0.34, 0.95, 0.42).rotateX(0.6).translate(0, 1.95, 0.92), 0xffffff, 0), tint(box(0.3, 0.34, 0.74).rotateX(0.35).translate(0, 2.3, 1.38), 0xffffff, 0), tint(box(0.1, 0.72, 0.5).rotateX(0.6).translate(0, 2.12, 0.66), 0x4a3430, 0), tint(box(0.22, 0.9, 0.22).rotateX(0.75).translate(0, 1.25, -1.08), 0x4a3430, 0), tint(box(0.08, 0.2, 0.1, -0.1, 2.58, 1.14), 0xffffff, 0), tint(box(0.08, 0.2, 0.1, 0.1, 2.58, 1.14), 0xffffff, 0)]));
  const leg = bake(tint(box(0.17, 1.15, 0.2, 0, -0.55), 0xffffff, 0));
  const B = new THREE.InstancedMesh(body, solidMat, herd.length), L = new THREE.InstancedMesh(leg, solidMat, herd.length * 4);
  B.frustumCulled = L.frustumCulled = false; scene.add(B, L);
  herd.forEach((h, i) => { B.setColorAt(i, h.c); for (let k = 0; k < 4; k++) L.setColorAt(i * 4 + k, h.c); });
  const M = new THREE.Matrix4(), G = new THREE.Matrix4(), q = new THREE.Quaternion(), p = V(), size = V();
  const hips = [[-0.22, 0.68, 0], [0.22, 0.68, 0.7], [-0.22, -0.68, 3.1], [0.22, -0.68, 3.8]];
  return (t) => {
    herd.forEach((h, i) => {
      const a = h.a + t * h.o.v, r = h.o.r + h.out, x = h.o.cx + Math.cos(a) * r, z = h.o.cz + Math.sin(a) * r, gait = t * 11 + h.ph, dir = Math.sign(h.o.v);
      p.set(x, floor(x, z) + Math.abs(Math.sin(gait / 2)) * 0.22, z);
      M.compose(p, q.setFromAxisAngle(UP, Math.atan2(-Math.sin(a) * dir, Math.cos(a) * dir)), size.setScalar(h.s)); B.setMatrixAt(i, M);
      hips.forEach(([hx, hz, off], k) => L.setMatrixAt(i * 4 + k, G.makeRotationX(Math.sin(gait + off) * 0.75).setPosition(hx, 1.12, hz).premultiply(M)));
    });
    B.instanceMatrix.needsUpdate = L.instanceMatrix.needsUpdate = true;
  };
}

export function buildProps(scene, Q) {
  const R = rng(33), parts = [], lit = [], fire = [], groups = [];
  const facing = (d) => Math.atan2(d.x, d.z);
  const base = (x, z) => V(x, floor(x, z), z);
  const free = (x, z, d) => trackInfo(x, z)[0] > d && nearCuts(rules.cuts, x, z)[0] > 6.5 && x - shore(z) > 6;
  const nearStreet = (p) => { const o = onTrack(START + 6); return Math.hypot(p.x - o.p.x, p.z - o.p.z) < 70 && trackInfo(p.x, p.z)[0] < 17; };
  /* Start gate: two carved ironwood posts and the banner. */
  {
    const o = onTrack(START + 4), ry = facing(o.t), l = [];
    for (const sd of [-1, 1]) {
      const p = o.p.clone().addScaledVector(o.r, sd * 7.7), post = [tint(cyl(0.55, 0.7, 7.2, 8, 0, 3.5), 0x6c4428)];
      for (let i = 0; i < 4; i++) post.push(tint(cyl(0.74, 0.74, 0.34, 8, 0, 1.2 + i * 1.4), [0x8c2f34, 0xfff3da, 0x2f4a8a, 0xffc02e][i]));
      post.push(tint(new THREE.ConeGeometry(0.75, 1.3, 8).translate(0, 7.7, 0), 0xffd23f));
      l.push(at(merge(post), p, ry)); fire.push(p.clone().addScaledVector(UP, 8.7));
    }
    parts.push(...l, at(tint(box(14.2, 0.34, 0.5, 0, 6.6), 0x6c4428), o.p, ry));
    const sign = new THREE.Mesh(new THREE.PlaneGeometry(10.6, 2.0), new THREE.MeshBasicMaterial({ map: banner('GASSPOL · SUMBA') }));
    sign.position.copy(o.p).addScaledVector(UP, 5.4).addScaledVector(o.t, -0.3); sign.rotation.y = ry + Math.PI; scene.add(sign);
  }

  /* The village by the start, and a few houses out on the hills. */
  for (const [x, z, ry, k] of [[-30, 114, Math.PI, 1.05], [-4, 118, Math.PI, 1.2], [24, 115, Math.PI - 0.15, 1], [-14, 66, 0, 1], [14, 64, -0.2, 0.9], [-66, 108, 2.5, 0.9], [112, 34, -1.6, 1], [30, -44, 0.6, 1.1], [44, -36, -0.4, 0.85]]) {
    if (!free(x, z, 13)) continue; const p = base(x, z); p.y -= 0.2; parts.push(house(p, ry, k, lit));
  }

  /* A white limestone arch at the top of the climb. */
  {
    const o = onTrack(ARCH), ry = facing(o.t), l = [];
    for (let row = -2; row <= 2; row++) for (let j = 0; j <= 14; j++) {
      const a = (j / 14) * Math.PI, edge = Math.abs(row) === 2, r = 10.8 + (R() - 0.5) * 1.2, p = V(Math.cos(a) * r, Math.sin(a) * r * 0.8, row * 2.2 + (R() - 0.5));
      l.push(at(tint(lump(2.3 - (edge ? 0.5 : 0) + R() * 0.5, 0.9, row * 7 + j, 1, 0.26), j % 3 ? 0xd9c8a8 : 0xb89c7a, 0.2, j), p));
    }
    for (let i = 0; i < 26; i++) l.push(tint(lump(0.5 + R() * 0.5, 0.5, i, 0).translate((R() - 0.5) * 14, 7.9 + R() * 1.6, (R() - 0.5) * 8), i % 2 ? 0xc99c3c : 0x8c9440));
    parts.push(at(merge(l), o.p, ry));
  }

  /* Bamboo torches along the road. */
  {
    const step = LEN / Math.round(LEN / 22);
    for (let i = 0; i * step < LEN - 1; i++) {
      const s = i * step + 9, sd = i % 2 ? -1 : 1; if (Math.abs(s - ARCH) < 11) continue;
      const o = onTrack(s, sd * 7.6), p = o.p.clone(); if (nearCuts(rules.cuts, p.x, p.z)[0] < 5) continue;
      parts.push(tint(cyl(0.09, 0.11, 2.4, 6, p.x, p.y + 1.2, p.z), 0x8a6a36), tint(cyl(0.2, 0.12, 0.3, 8, p.x, p.y + 2.5, p.z), 0x3a2a26));
      fire.push(V(p.x, p.y + 2.9, p.z));
    }
  }

  /* Arrow boards on the outside of tight corners. */
  {
    let last = -99;
    F.forEach((f, i) => {
      const s = (i / N) * LEN; if (Math.abs(f.k) < 0.036 || s - last < 9 || Math.abs(s - ARCH) < 14) return; last = s;
      const right = f.k < 0, sd = right ? -1 : 1, o = onTrack(s, sd * 9.6), ry = Math.atan2(-f.t.x * 0.8 - o.r.x * sd * 0.6, -f.t.z * 0.8 - o.r.z * sd * 0.6);
      if (nearCuts(rules.cuts, o.p.x, o.p.z)[0] < 5) return;
      const l = [tint(box(2.5, 1.3, 0.16, 0, 1.9), 0xf2c233, 0), tint(cyl(0.09, 0.09, 2.6, 6, -0.8, 0.4, -0.1), 0x6b4630), tint(cyl(0.09, 0.09, 2.6, 6, 0.8, 0.4, -0.1), 0x6b4630)];
      for (const k of [-0.62, 0.12]) { const d = right ? 1 : -1, sh = new THREE.Shape([[0, 0], [0.34, 0], [0.78, 0.44], [0.34, 0.88], [0, 0.88], [0.44, 0.44]].map(([x, y]) => new THREE.Vector2((x + k - 0.25) * d, y - 0.44))); l.push(tint(new THREE.ShapeGeometry(sh).translate(0, 1.9, 0.1), 0x2a1c20, 0)); }
      parts.push(at(merge(l), o.p, ry));
    });
  }

  /* Onlookers near the start, hopping. */
  const crowd = (() => {
    const person = bake(merge([tint(cyl(0.22, 0.34, 0.8, 8, 0, 0.75), 0xffffff, 0), tint(new THREE.SphereGeometry(0.27, 10, 8).translate(0, 1.4, 0), 0xc98a5e, 0), tint(new THREE.ConeGeometry(0.42, 0.22, 10).translate(0, 1.66, 0), 0xd9b56a, 0), tint(box(0.14, 0.4, 0.14, -0.13, 0.2), 0x2c2a3a, 0), tint(box(0.14, 0.4, 0.14, 0.13, 0.2), 0x2c2a3a, 0)]));
    const shirts = [0xd4502f, 0x2f8f8a, 0xe8a52a, 0x7a3f8a, 0x3d6fb8, 0xf0e0c2], list = [];
    for (let i = 0; i < Q.crowd * 2 && list.length < Q.crowd; i++) {
      const s = START - 30 + R() * 66, sd = R() > 0.4 ? 1 : -1, o = onTrack(s, sd * (9.2 + R() * 1.6)); if (list.some((q) => q.p.distanceTo(o.p) < 1)) continue;
      list.push({ p: V(o.p.x, ground(o.p.x, o.p.z), o.p.z), ry: Math.atan2(-o.r.x * sd, -o.r.z * sd), s: 0.9 + R() * 0.35, ph: R() * 6, c: new THREE.Color(shirts[(R() * 6) | 0]) });
    }
    const m = new THREE.InstancedMesh(person, solidMat, list.length), M = new THREE.Matrix4(), q = new THREE.Quaternion(), p = V(), white = new THREE.Color(1, 1, 1);
    list.forEach((o, i) => { m.setColorAt(i, o.c.clone().lerp(white, 0.25)); });
    const move = (t) => { list.forEach((o, i) => { p.copy(o.p); p.y += Math.max(0, Math.sin(t * 5 + o.ph)) * 0.22; m.setMatrixAt(i, M.compose(p, q.setFromAxisAngle(UP, o.ry), V(o.s, o.s, o.s))); }); m.instanceMatrix.needsUpdate = true; };
    move(0); m.computeBoundingSphere(); scene.add(m); return move;
  })();

  /* Lontar palms and flat-crowned trees, scattered thin so the sea and the hills stay in view. */
  {
    const lists = [[], []], want = Math.round(Q.trees * 0.45);
    for (let i = 0, n = 0; i < want * 14 && n < want; i++) {
      const a = R() * 6.283, r = 12 + R() ** 0.8 * 180, x = Math.cos(a) * r, z = Math.sin(a) * r;
      if (!free(x, z, 13.5) || nearStreet(V(x, 0, z)) || (z > 56 && z < 124 && x > -52 && x < 48) || noise(x * 0.03, z * 0.03) < -0.08) continue;
      const p = base(x, z); p.y -= 0.25; lists[R() < 0.55 ? 0 : 1].push({ p, ry: R() * 6, s: 0.75 + R() * 0.55 }); n++;
    }
    [lontar(), flat()].forEach((g, i) => { if (lists[i].length) groups.push(scatter(scene, g, lists[i], 320)); });
    const small = [[], []];
    for (let i = 0; i < Q.trees * 6; i++) {
      const f = F[(R() * N) | 0], sd = R() > 0.5 ? 1 : -1, p = f.p.clone().addScaledVector(f.r, sd * (10.2 + R() ** 1.5 * 24));
      if (trackInfo(p.x, p.z)[0] < 10 || nearCuts(rules.cuts, p.x, p.z)[0] < 5 || p.x - shore(p.z) < 7 || nearStreet(p)) continue;
      p.y = floor(p.x, p.z); const rock = i % 22 === 0;
      small[rock ? 1 : 0].push({ p, ry: R() * 6, s: rock ? 0.3 + R() ** 3 * 1.8 : 0.6 + R() * 0.9 });
    }
    groups.push(scatter(scene, tuft(), small[0], 120), scatter(scene, stone(4), small[1], 160));
  }

  /* Sails out on the water. */
  for (const [dx, z, ry, paint] of [[60, -40, 0.3, 0xf4e8d0], [130, 60, -0.5, 0xc8413a], [250, -150, 1.0, 0xf4e8d0], [190, 170, 0.1, 0xe0a838]]) parts.push(sail(V(shore(z) - dx, SEA - 0.2, z), ry, paint));

  /* Speed strips. */
  {
    const v = [], uv = [], ix = [];
    for (const pad of rules.pads) {
      const n = 12;
      for (let i = 0; i <= n; i++) for (const e of [-1, 1]) { const o = onTrack(pad.s + i * 0.6, pad.x + e * 1.6, 0.06); v.push(...o.p.toArray()); uv.push((e + 1) / 2, i / n); if (e > 0 && i < n) { const q = v.length / 3 - 2; ix.push(q, q + 1, q + 2, q + 1, q + 3, q + 2); } }
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(ix);
    const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms: { uTime: U.uTime }, transparent: true, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -4, vertexShader: 'varying vec2 q;void main(){q=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: `varying vec2 q;uniform float uTime;void main(){float x=abs(q.x-.5)*2.;float f=fract(q.y*3.+x*.55-uTime*1.6);float a=smoothstep(.0,.1,f)*smoothstep(.6,.45,f)*smoothstep(1.,.86,x);float e=smoothstep(.86,.92,x);float w=smoothstep(0.,.06,q.y)*smoothstep(1.,.94,q.y);gl_FragColor=vec4(mix(vec3(.9,.55,.02),vec3(2.2,1.8,.3),a),max(max(a,e),.35)*w);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}` }));
    m.renderOrder = 2; scene.add(m);
  }

  scene.add(new THREE.Mesh(bake(merge(parts)), solidMat));
  scene.add(new THREE.Mesh(merge(lit), glow(2.6, 1.6, 0.6)));

  /* Flames on the gate and the torches, all in one draw. */
  const m = new THREE.InstancedMesh(new THREE.ConeGeometry(0.2, 0.75, 7), glow(3.2, 1.3, 0.16), fire.length), M = new THREE.Matrix4(), q = new THREE.Quaternion();
  const flicker = (t) => { fire.forEach((p, i) => { const k = 0.85 + 0.2 * Math.sin(t * 11 + i * 2.3) + 0.1 * Math.sin(t * 17 + i); m.setMatrixAt(i, M.compose(p, q, V(1, k, 1))); }); m.instanceMatrix.needsUpdate = true; };
  flicker(0); m.computeBoundingSphere(); scene.add(m);
  const run = horses(scene, Math.max(4, Math.round(Q.crowd / 4))); run(0);
  return { groups, update: (t) => { crowd(t); flicker(t); run(t); } };
}
