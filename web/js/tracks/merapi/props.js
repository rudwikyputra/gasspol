// Everything standing on the mountain: village, forest, lava rocks, the old temple, the stone arch, the bridge.
import * as THREE from 'three';
import { U, rng, noise, fbm } from '../../common.js';
import { path, VOLCANO, START, ARCH, BRIDGE } from './path.js';
import { height, riverInfo, trackInfo } from './land.js';
import { rules } from './path.js';
import { nearCuts } from '../../path.js';
import { tint, bake, merge, solidMat } from './paint.js';

const { F, N, LEN, onTrack } = path;
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), UP = V(0, 1, 0);
const box = (w, h, d, x = 0, y = 0, z = 0) => new THREE.BoxGeometry(w, h, d).translate(x, y, z);
const cyl = (a, b, h, n, x = 0, y = 0, z = 0) => new THREE.CylinderGeometry(a, b, h, n).translate(x, y, z);
const lump = (r, sy, seed, amt = 0.28) => {
  const g = new THREE.IcosahedronGeometry(r, 1), p = g.attributes.position;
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
        if (d > end || (d > 18 && (dx * dir.x + dy * dir.y + dz * dir.z) / d < cos - 0.12)) continue;
        m.instanceMatrix.array.set(mats[i], n++ * 16);
      }
      m.count = n; m.instanceMatrix.needsUpdate = true;
    },
  };
}

/* ---------- plants and rocks (lit once, then copied) ---------- */
const cemara = () => bake(merge([tint(cyl(0.22, 0.34, 2.2, 6, 0, 1.0), 0x6b4630), tint(new THREE.ConeGeometry(2.0, 3.2, 8).translate(0, 3.2, 0), 0x2f6b45), tint(new THREE.ConeGeometry(1.6, 2.8, 8).translate(0, 4.7, 0), 0x3a7c4a), tint(new THREE.ConeGeometry(1.1, 2.4, 8).translate(0, 6.1, 0), 0x4b8f4f)]));
const rindang = () => bake(merge([tint(cyl(0.28, 0.45, 2.8, 6, 0, 1.3), 0x77503a), tint(lump(1.9, 0.82, 3, 0.16).translate(0, 3.8, 0), 0x4f8a3a), tint(lump(1.35, 0.85, 8, 0.16).translate(1.3, 3.0, 0.4), 0x6aa23c), tint(lump(1.25, 0.85, 12, 0.16).translate(-1.2, 3.2, -0.5), 0x3f7a39)]));
function bamboo() {
  const R = rng(5), l = [];
  for (let i = 0; i < 7; i++) {
    const h = 4 + R() * 2.6, lx = (R() - 0.5) * 0.34, lz = (R() - 0.5) * 0.34, x = (R() - 0.5) * 1.6, z = (R() - 0.5) * 1.6;
    l.push(tint(cyl(0.06, 0.1, h, 5, 0, h / 2).rotateZ(-lx).rotateX(lz).translate(x, -0.2, z), 0x9bb04a), tint(lump(0.65, 0.5, i, 0.3).translate(x + Math.sin(lx) * h, h - 0.3, z + Math.sin(lz) * h), 0x7ea23c));
  }
  return bake(merge(l));
}
const stone = (seed) => bake(tint(lump(1, 0.7, seed, 0.32), 0x56454a, 0.2, seed));

/* ---------- buildings and things ---------- */
/* A village house with a tall tiled roof in two slopes and a porch. */
function house(p, ry, wall, roof, lit) {
  const hip = (r0, r1, h, y) => cyl(r0, r1, h, 4, 0, y).rotateY(Math.PI / 4).scale(1.35, 1, 1);
  const list = [tint(box(6.4, 3.3, 4.6, 0, 1.65), wall), tint(box(6.8, 0.6, 5.0, 0, 0.2), 0x6d5a58), tint(hip(2.8, 4.3, 1.0, 3.7), roof), tint(hip(0.5, 2.8, 2.0, 5.2), roof), tint(box(2.0, 0.24, 0.3, 0, 6.25), 0x5a2f28), tint(box(1.2, 2.3, 0.12, 0, 1.15, 2.34), 0x7a4a30)];
  for (const x of [-3.0, -1.6, 1.6, 3.0]) list.push(tint(cyl(0.12, 0.14, 3.2, 6, x, 1.6, 2.9), 0x8a5a38));
  for (const x of [-2.2, 2.2]) lit.push(at(box(1.1, 1.1, 0.1, x, 1.9, 2.34), p, ry));
  return at(merge(list), p, ry);
}
/* Old temple: stacked dark stones with a bell on top, half fallen. */
function temple(p, ry) {
  const R = rng(31), l = [], tiers = [[9, 1.2], [7.2, 1.2], [5.6, 2.4], [6.2, 0.5], [4.2, 1.2], [3.0, 1.0]];
  let y = 0; tiers.forEach(([w, h], i) => { l.push(tint(box(w, h, w, 0, y + h / 2), i % 2 ? 0x76696a : 0x665a60, 0.2, i)); y += h; });
  l.push(tint(cyl(0.7, 1.25, 1.3, 10, 0, y + 0.65), 0x7d7072), tint(new THREE.ConeGeometry(0.5, 1.8, 8).translate(0, y + 2.2, 0), 0x6c6064));
  for (const [x, z] of [[-4.2, -4.2], [4.2, -4.2], [-4.2, 4.2], [4.2, 4.2]]) l.push(tint(box(1.2, 1.4 + R() * 1.4, 1.2, x, 2.6, z), 0x6f6265, 0.2));
  l.push(tint(box(1.8, 2.2, 0.3, 0, 3.5, 2.85), 0x241a20, 0));
  for (let i = 0; i < 16; i++) { const a = R() * 6.28, r = 6 + R() * 5; l.push(tint(box(0.6 + R(), 0.4 + R() * 0.5, 0.6 + R(), Math.cos(a) * r, 0.2, Math.sin(a) * r).rotateY(R()), 0x6a5e62, 0.2, i)); }
  return at(merge(l), p, ry);
}
/* A lava-tour jeep: open top, roll bar, spare wheel. */
function jeep(p, ry, paint) {
  const l = [tint(box(2.0, 0.7, 3.4, 0, 0.95), paint), tint(box(1.8, 0.45, 1.1, 0, 1.5, 1.05), paint), tint(box(1.9, 0.6, 0.1, 0, 1.9, 0.45), 0x2b3550), tint(box(2.2, 0.16, 3.5, 0, 0.58), 0x2a2228)];
  for (const x of [-0.85, 0.85]) l.push(tint(box(0.12, 1.3, 0.12, x, 1.9, -0.45), 0x2a2228), tint(box(0.12, 1.3, 0.12, x, 1.9, -1.55), 0x2a2228), tint(box(0.12, 0.12, 1.2, x, 2.55, -1.0), 0x2a2228));
  l.push(tint(box(1.8, 0.12, 0.12, 0, 2.55, -0.45), 0x2a2228));
  for (const x of [-1.05, 1.05]) for (const z of [-1.15, 1.15]) l.push(tint(cyl(0.55, 0.55, 0.42, 12).rotateZ(Math.PI / 2).translate(x, 0.55, z), 0x1d191d, 0), tint(cyl(0.22, 0.22, 0.46, 8).rotateZ(Math.PI / 2).translate(x, 0.55, z), 0xc9c2b8, 0));
  l.push(tint(cyl(0.5, 0.5, 0.3, 12).rotateX(Math.PI / 2).translate(0, 1.2, -1.85), 0x1d191d, 0));
  return at(merge(l), p, ry);
}
function banner(text) {
  const c = document.createElement('canvas'); c.width = 512; c.height = 96; const g = c.getContext('2d');
  g.fillStyle = '#b8342a'; g.fillRect(0, 0, 512, 96); g.strokeStyle = '#ffd98a'; g.lineWidth = 8; g.strokeRect(8, 8, 496, 80);
  g.fillStyle = '#fff3da'; g.font = '48px "Lilita One", "Arial Black", sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(text, 256, 52, 450);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

export function buildProps(scene, Q) {
  const R = rng(19), parts = [], lit = [], fire = [], groups = [];
  const facing = (d) => Math.atan2(d.x, d.z);
  const ground = (x, z) => V(x, height(x, z), z);
  const free = (x, z, d) => trackInfo(x, z)[0] > d && nearCuts(rules.cuts, x, z)[0] > 6 && riverInfo(x, z) > 9 && Math.hypot(x - VOLCANO.x, z - VOLCANO.z) > 112;

  /* Start gate with the banner. */
  {
    const o = onTrack(START + 4), ry = facing(o.t), l = [];
    for (const sd of [-1, 1]) {
      const p = o.p.clone().addScaledVector(o.r, sd * 7.7);
      l.push(at(merge([tint(box(1.8, 1.0, 1.8, 0, 0.5), 0x6d5f63), tint(box(1.3, 6.0, 1.3, 0, 3.4), 0xb5705a), tint(box(1.8, 0.4, 1.8, 0, 6.5), 0x7d6d6f), tint(new THREE.ConeGeometry(1.0, 1.5, 4).rotateY(Math.PI / 4).translate(0, 7.4, 0), 0x6d5f63)]), p, ry));
      fire.push(p.clone().addScaledVector(UP, 8.5));
    }
    parts.push(...l, at(tint(box(14.2, 0.3, 0.5, 0, 6.6), 0x8a5a38), o.p, ry));
    const sign = new THREE.Mesh(new THREE.PlaneGeometry(10.6, 2.0), new THREE.MeshBasicMaterial({ map: banner('GASSPOL · MERAPI') }));
    sign.position.copy(o.p).addScaledVector(UP, 5.4).addScaledVector(o.t, -0.3); sign.rotation.y = ry + Math.PI; scene.add(sign);
  }

  /* The village around the start, and two huts higher up. */
  {
    const walls = [0xf0e0c2, 0xe9c9a0, 0xd9e2d0], roofs = [0xb4482f, 0x9c3a2a, 0xc25a33];
    let n = 0;
    for (const [x, z, ry] of [[-44, 103, Math.PI], [-27, 105, Math.PI], [-8, 104, Math.PI], [12, 106, Math.PI], [31, 104, Math.PI], [50, 101, 2.7], [-32, 66, 0], [-10, 64, 0.1], [14, 66, -0.1], [36, 66, -0.3], [-64, 104, 2.6], [106, 40, -1.6], [-58, -8, 2.2]]) {
      if (!free(x, z, 11.5)) continue; const p = ground(x, z); p.y -= 0.15; parts.push(house(p, ry, walls[n % 3], roofs[(n * 2) % 3], lit)); n++;
    }
  }
  parts.push(temple(ground(30, -48), 0.5));
  { let i = 0; for (const [s, sd] of [[START - 16, 1], [START - 9, 1], [BRIDGE + 60, -1], [ARCH + 70, 1]]) { const o = onTrack(s, sd * 12); if (free(o.p.x, o.p.z, 10)) parts.push(jeep(ground(o.p.x, o.p.z), facing(o.t) + (i % 2 ? 0.5 : -0.3), [0x2f8f6a, 0xd4502f, 0xe8a52a, 0x3d6fb8][i % 4])); i++; } }

  /* Arrow boards on the outside of tight corners. */
  {
    let last = -99;
    F.forEach((f, i) => {
      const s = (i / N) * LEN; if (Math.abs(f.k) < 0.036 || s - last < 9 || Math.abs(s - ARCH) < 14 || Math.abs(s - BRIDGE) < 16) return; last = s;
      const right = f.k < 0, sd = right ? -1 : 1, o = onTrack(s, sd * 9.4), ry = Math.atan2(-f.t.x * 0.8 - o.r.x * sd * 0.6, -f.t.z * 0.8 - o.r.z * sd * 0.6);
      const l = [tint(box(2.5, 1.3, 0.16, 0, 1.9), 0xf2c233, 0), tint(cyl(0.09, 0.09, 2.6, 6, -0.8, 0.4, -0.1), 0x6b4630), tint(cyl(0.09, 0.09, 2.6, 6, 0.8, 0.4, -0.1), 0x6b4630)];
      for (const k of [-0.62, 0.12]) { const d = right ? 1 : -1, sh = new THREE.Shape([[0, 0], [0.34, 0], [0.78, 0.44], [0.34, 0.88], [0, 0.88], [0.44, 0.44]].map(([x, y]) => new THREE.Vector2((x + k - 0.25) * d, y - 0.44))); l.push(tint(new THREE.ShapeGeometry(sh).translate(0, 1.9, 0.1), 0x2a1c20, 0)); }
      parts.push(at(merge(l), o.p, ry));
    });
  }

  /* Bamboo torches along the road. */
  {
    const step = LEN / Math.round(LEN / 21);
    for (let i = 0; i * step < LEN - 1; i++) {
      const s = i * step + 9, sd = i % 2 ? -1 : 1; if (Math.abs(s - ARCH) < 9 || Math.abs(s - BRIDGE) < 14) continue;
      const o = onTrack(s, sd * 7.3), p = o.p.clone(); p.y += 0.8;
      parts.push(tint(cyl(0.09, 0.11, 2.2, 6, p.x, p.y + 1.1, p.z), 0x8a6a36), tint(cyl(0.2, 0.12, 0.3, 8, p.x, p.y + 2.3, p.z), 0x3a2a26));
      fire.push(V(p.x, p.y + 2.7, p.z));
    }
  }

  /* A rock arch over the road: rough blocks with glowing seams. */
  {
    const o = onTrack(ARCH), ry = facing(o.t), l = [], seams = [];
    for (let row = -2; row <= 2; row++) for (let j = 0; j <= 14; j++) {
      const a = (j / 14) * Math.PI, edge = Math.abs(row) === 2, r = 10.6 + (R() - 0.5) * 1.2, p = V(Math.cos(a) * r, Math.sin(a) * r * 0.82, row * 2.3 + (R() - 0.5));
      l.push(at(at(tint(lump(2.3 - (edge ? 0.5 : 0) + R() * 0.5, 0.9, row * 7 + j, 0.24), j % 3 ? 0x4e3d43 : 0x61494a, 0.2, j), p), o.p, ry));
      if (row === -2 && j % 3 === 1) seams.push(at(at(box(0.18, 1.6, 0.18).rotateZ(a + (R() - 0.5)), p.clone().multiply(V(0.84, 0.84, 1)).add(V(0, 0, -1.2))), o.p, ry));
    }
    parts.push(...l);
    scene.add(new THREE.Mesh(merge(seams), glow(3.0, 0.8, 0.1)));
  }

  /* The bridge over the lahar: railings and stone legs. */
  {
    for (let d = -15; d <= 15; d += 3) for (const sd of [-1, 1]) {
      const o = onTrack(BRIDGE + d, sd * 7.25), ry = facing(o.t);
      parts.push(at(tint(box(0.5, 1.7, 0.5, 0, 1.5), 0xc9b79a), o.p, ry), at(tint(box(0.22, 0.24, 3.1, 0, 2.2), 0xb4482f), o.p, ry), at(tint(box(0.16, 0.16, 3.1, 0, 1.5), 0x8a5a38), o.p, ry));
    }
    for (const d of [-11, 11]) { const o = onTrack(BRIDGE + d), h = 11; parts.push(at(tint(box(12.5, h, 2.4, 0, -h / 2 - 2.3), 0x7d6a6a, 0.2), o.p, facing(o.t))); }
    for (let d = -12; d <= 12; d += 3) { const o = onTrack(BRIDGE + d), lean = new THREE.Matrix4().makeBasis(o.r.clone().negate(), o.u, o.t).setPosition(o.p); parts.push(tint(box(13.6, 1.3, 3.2, 0, -1.0), 0x6a5752, 0.14, d).applyMatrix4(lean)); } // the deck, banked and bent like the road
  }

  /* Onlookers near the start, hopping. */
  const crowd = (() => {
    const person = bake(merge([tint(cyl(0.22, 0.34, 0.8, 8, 0, 0.75), 0xffffff, 0), tint(new THREE.SphereGeometry(0.27, 10, 8).translate(0, 1.4, 0), 0xc98a5e, 0), tint(new THREE.ConeGeometry(0.42, 0.22, 10).translate(0, 1.66, 0), 0xd9b56a, 0), tint(box(0.14, 0.4, 0.14, -0.13, 0.2), 0x2c2a3a, 0), tint(box(0.14, 0.4, 0.14, 0.13, 0.2), 0x2c2a3a, 0)]));
    const shirts = [0xd4502f, 0x2f8f8a, 0xe8a52a, 0x7a3f8a, 0x3d6fb8, 0xf0e0c2], list = [];
    for (let i = 0; i < Q.crowd * 2 && list.length < Q.crowd; i++) {
      const s = START - 30 + R() * 66, sd = R() > 0.4 ? 1 : -1, o = onTrack(s, sd * (9.2 + R() * 1.6)); if (list.some((q) => q.p.distanceTo(o.p) < 1)) continue;
      list.push({ p: ground(o.p.x, o.p.z), ry: Math.atan2(-o.r.x * sd, -o.r.z * sd), s: 0.9 + R() * 0.35, ph: R() * 6, c: new THREE.Color(shirts[(R() * 6) | 0]) });
    }
    const m = new THREE.InstancedMesh(person, solidMat, list.length), M = new THREE.Matrix4(), q = new THREE.Quaternion(), p = V(), white = new THREE.Color(1, 1, 1);
    list.forEach((o, i) => { m.setColorAt(i, o.c.clone().lerp(white, 0.25)); });
    const move = (t) => { list.forEach((o, i) => { p.copy(o.p); p.y += Math.max(0, Math.sin(t * 5 + o.ph)) * 0.22; m.setMatrixAt(i, M.compose(p, q.setFromAxisAngle(UP, o.ry), V(o.s, o.s, o.s))); }); m.instanceMatrix.needsUpdate = true; };
    move(0); m.computeBoundingSphere(); scene.add(m); return move;
  })();

  /* Forest and rocks. */
  {
    const lists = [[], [], []], want = Q.trees;
    for (let i = 0, n = 0; i < want * 16 && n < want; i++) {
      const a = R() * 6.283, r = 14 + R() ** 0.85 * 175, x = Math.cos(a) * r, z = Math.sin(a) * r;
      if (!free(x, z, 12.5) || (z > 56 && z < 112 && x > -70 && x < 58) || Math.hypot(x - 30, z + 48) < 13) continue;
      const ashy = z < -30; if (ashy && fbm(x * 0.03, z * 0.03, 3) < 0.04) continue;
      const kind = ashy ? 0 : z > 30 && R() < 0.35 ? 2 : R() < 0.55 ? 1 : 0, p = ground(x, z); p.y -= 0.2;
      lists[kind].push({ p, ry: R() * 0.5, s: (0.75 + R() * 0.7) * (ashy ? 0.8 : 1) }); n++;
    }
    [cemara(), rindang(), bamboo()].forEach((g, i) => { if (lists[i].length) groups.push(scatter(scene, g, lists[i], 250)); });
    const rocks = [[], []];
    for (let i = 0; i < 420; i++) {
      const f = F[(R() * N) | 0], sd = R() > 0.5 ? 1 : -1, p = f.p.clone().addScaledVector(f.r, sd * (10.5 + R() ** 2 * 26));
      const [d] = trackInfo(p.x, p.z); if (d < 10 || nearCuts(rules.cuts, p.x, p.z)[0] < 6 || riverInfo(p.x, p.z) < 4 || (p.z > 56 && p.x > -70 && p.x < 58)) continue;
      p.y = height(p.x, p.z); const s = 0.35 + R() ** 3 * (p.z < 0 ? 2.6 : 1.3); rocks[i % 2].push({ p, ry: R() * 6, s, sy: 0.7 + R() * 0.6 });
    }
    rocks.forEach((l, i) => groups.push(scatter(scene, stone(i * 9 + 2), l, 150)));
  }

  /* Speed strips. */
  {
    const v = [], uv = [], ix = [];
    for (const [s, x] of [[START + 48, 1.8], [ARCH + 26, -1.6], [BRIDGE + 34, 0]]) {
      const n = 12;
      for (let i = 0; i <= n; i++) for (const e of [-1, 1]) { const o = onTrack(s + i * 0.6, x + e * 1.6, 0.06); v.push(...o.p.toArray()); uv.push((e + 1) / 2, i / n); if (e > 0 && i < n) { const q = v.length / 3 - 2; ix.push(q, q + 1, q + 2, q + 1, q + 3, q + 2); } }
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(ix);
    const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms: { uTime: U.uTime }, transparent: true, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -4, vertexShader: 'varying vec2 q;void main(){q=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: `varying vec2 q;uniform float uTime;void main(){float x=abs(q.x-.5)*2.;float f=fract(q.y*3.+x*.55-uTime*1.6);float a=smoothstep(.0,.1,f)*smoothstep(.6,.45,f)*smoothstep(1.,.86,x);float e=smoothstep(.86,.92,x);float w=smoothstep(0.,.06,q.y)*smoothstep(1.,.94,q.y);gl_FragColor=vec4(mix(vec3(1.3,.34,.02),vec3(2.4,1.5,.2),a),max(max(a,e),.35)*w);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}` }));
    m.renderOrder = 2; scene.add(m);
  }

  scene.add(new THREE.Mesh(bake(merge(parts)), solidMat));
  scene.add(new THREE.Mesh(merge(lit), glow(2.6, 1.6, 0.6)));

  /* Flames on the gate and the torches, all in one draw. */
  {
    const cone = new THREE.ConeGeometry(0.2, 0.75, 7), m = new THREE.InstancedMesh(cone, glow(3.2, 1.25, 0.14), fire.length), M = new THREE.Matrix4(), q = new THREE.Quaternion();
    const move = (t) => { fire.forEach((p, i) => { const k = 0.85 + 0.2 * Math.sin(t * 11 + i * 2.3) + 0.1 * Math.sin(t * 17 + i); m.setMatrixAt(i, M.compose(p, q, V(1, k, 1))); }); m.instanceMatrix.needsUpdate = true; };
    move(0); m.computeBoundingSphere(); scene.add(m);
    return { groups, update: (t) => { crowd(t); move(t); } };
  }
}
