// Everything standing in the forest: the great trees, longhouses, the ironwood bridge and boats, the fallen giant
// over the road, lanterns, onlookers and the hornbills.
import * as THREE from 'three';
import { U, rng, noise } from '../../common.js';
import { nearCuts } from '../../path.js';
import { path, rules, START, GATE, BRIDGE, RIVER } from './path.js';
import { floor, ground, riverDist, trackInfo, WATER } from './land.js';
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

/* ---------- plants and rocks (lit once, then copied) ---------- */
/* A great meranti: a straight tall trunk on buttress roots, its crown far above the rest. */
function giant() {
  const l = [tint(cyl(0.5, 0.85, 13, 7, 0, 6.3), 0x9a7a5c)];
  for (let i = 0; i < 5; i++) {
    const s = new THREE.Shape([[0, 0], [2.2, 0], [0.5, 1.1], [0, 4.2]].map(([x, y]) => new THREE.Vector2(x, y)));
    l.push(tint(new THREE.ExtrudeGeometry(s, { depth: 0.18, bevelEnabled: false }).translate(0.45, -0.2, -0.09).rotateY((i / 5) * 6.283 + 0.3), 0x86684c));
  }
  l.push(tint(lump(3.6, 0.55, 2).translate(0, 14.2, 0), 0x3f7f38), tint(lump(2.6, 0.6, 7).translate(2.8, 13.0, 0.8), 0x5c9a3c), tint(lump(2.5, 0.6, 11).translate(-2.6, 12.7, -1.0), 0x2f6b34), tint(lump(2.0, 0.65, 15, 0).translate(0.3, 15.6, -0.4), 0x7cae42));
  for (const [x, z, h] of [[2.2, 1.6, 4], [-2.0, -2.1, 5.4], [-2.8, 0.6, 3]]) l.push(tint(cyl(0.05, 0.05, h, 4, x, 12.6 - h / 2, z), 0x4d6b2e)); // vines
  return bake(merge(l));
}
const tree = () => bake(merge([tint(cyl(0.24, 0.4, 4.6, 6, 0, 2.2), 0x8a664a), tint(lump(2.1, 0.8, 3).translate(0, 5.6, 0), 0x3a7a3a), tint(lump(1.5, 0.85, 8, 0).translate(1.4, 4.6, 0.5), 0x5f9c3e), tint(lump(1.4, 0.85, 12, 0).translate(-1.3, 4.9, -0.6), 0x2c6236)]));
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
const palm = () => bake(merge([tint(cyl(0.16, 0.3, 5.4, 6, 0, 2.6), 0x8f7656), ...fronds(9, 3.2, 5.3, 0.5, 0x4f9a3c, 0x6fb044)]));
const fern = () => bake(merge(fronds(8, 1.5, 0.15, 0.45, 0x3f8a38, 0x78ac3e)));
const bush = () => bake(merge([tint(lump(1.25, 0.75, 21, 0, 0.3).translate(0, 0.6, 0), 0x2f6a30), tint(lump(0.95, 0.85, 27, 0, 0.3).translate(1.1, 0.9, 0.3), 0x478636), tint(lump(0.8, 0.9, 33, 0, 0.3).translate(-0.9, 1.1, -0.4), 0x265a2e)]));
const stone = (seed) => bake(merge([tint(lump(1, 0.65, seed, 1, 0.3), 0x5f6458, 0.2, seed), tint(lump(0.7, 0.35, seed + 3, 0).translate(0, 0.5, 0), 0x5f8a34)]));

/* ---------- buildings and things ---------- */
/* A longhouse on ironwood stilts, with a steep shingle roof and crossed beams at both ends. */
function longhouse(p, ry, wide, lit) {
  const l = [], roof = new THREE.Shape([[-3.9, 0], [3.9, 0], [0, 3.6]].map(([x, y]) => new THREE.Vector2(x, y)));
  for (let x = -wide / 2 + 0.4; x <= wide / 2; x += 2.6) for (const z of [-2.3, 2.3, 3.4]) l.push(tint(cyl(0.14, 0.18, 2.6, 6, x, 1.0, z), 0x5a3a26));
  l.push(tint(box(wide, 0.28, 7.2, 0, 2.35, 0.55), 0x8a5a34), tint(box(wide, 2.4, 4.8, 0, 3.6, 0), 0xb4814e), tint(new THREE.ExtrudeGeometry(roof, { depth: wide + 1.4, bevelEnabled: false }).translate(0, 4.7, -(wide + 1.4) / 2).rotateY(Math.PI / 2), 0x6f3f2c), tint(box(wide + 1.8, 0.22, 0.34, 0, 8.3, 0), 0xe0a838));
  for (const e of [-1, 1]) for (const k of [-1, 1]) l.push(tint(box(0.14, 2.1, 0.22).rotateX(k * 0.72).translate(e * (wide / 2 + 0.72), 8.7, 0), 0xe0a838));
  for (let x = -wide / 2; x <= wide / 2 + 0.01; x += 1.3) l.push(tint(box(0.1, 0.9, 0.1, x, 2.9, 4.05), 0x6c4428));
  l.push(tint(box(wide, 0.12, 0.14, 0, 3.35, 4.05), 0xd4482f), tint(box(1.6, 0.18, 2.6).rotateX(0.62).translate(0, 1.4, 5.1), 0x6c4428));
  for (let x = -wide / 2 + 1.4; x < wide / 2 - 0.6; x += 2.6) { l.push(tint(box(1.2, 0.2, 0.12, x, 4.55, 2.43), 0xd4482f)); lit.push(at(box(0.8, 1.0, 0.08, x, 3.55, 2.43), p, ry)); }
  return at(merge(l), p, ry);
}
/* A river boat with a little roofed cabin. */
function boat(p, ry, paint) {
  const hull = new THREE.Shape([[-3.2, 0], [-1.9, -1.1], [2.0, -1.1], [3.6, 0], [2.0, 1.1], [-1.9, 1.1]].map(([x, y]) => new THREE.Vector2(x, y)));
  const l = [tint(new THREE.ExtrudeGeometry(hull, { depth: 0.6, bevelEnabled: false }).rotateX(-Math.PI / 2), paint), tint(box(4.2, 0.12, 1.9, -0.3, 0.62, 0), 0x9a6a3e), tint(box(2.6, 0.16, 2.2, -0.6, 1.9, 0), 0xf2e2c0)];
  for (const x of [-1.8, 0.6]) for (const z of [-0.9, 0.9]) l.push(tint(box(0.12, 1.3, 0.12, x, 1.25, z), 0x6c4428));
  return at(merge(l), p, ry);
}
function banner(text) {
  const c = document.createElement('canvas'); c.width = 512; c.height = 96; const g = c.getContext('2d');
  g.fillStyle = '#1f5a3c'; g.fillRect(0, 0, 512, 96); g.strokeStyle = '#ffd23f'; g.lineWidth = 8; g.strokeRect(8, 8, 496, 80);
  g.fillStyle = '#fff3da'; g.font = '46px "Lilita One", "Arial Black", sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(text, 256, 52, 450);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

/* Hornbills circling over the canopy: black, white tail, big gold beak. */
function hornbills(scene, count) {
  const body = merge([tint(new THREE.SphereGeometry(0.55, 8, 6).scale(0.8, 0.8, 1.7), 0x17161a, 0), tint(new THREE.SphereGeometry(0.34, 8, 6).translate(0, 0.35, 1.0), 0x17161a, 0), tint(new THREE.ConeGeometry(0.2, 1.0, 6).rotateX(Math.PI / 2 + 0.25).translate(0, 0.28, 1.72), 0xffb02e, 0), tint(box(0.16, 0.22, 0.5, 0, 0.66, 1.3), 0xff7a1f, 0), tint(box(0.6, 0.06, 1.2, 0, 0, -1.4), 0xf4efe0, 0)]);
  const wingShape = () => { const v = [], p = [[0, 0, 0.5], [0, 0, -0.6], [2.4, 0, -0.5], [2.1, 0, 0.3]]; for (const k of [0, 1, 2, 0, 2, 3, 0, 2, 1, 0, 3, 2]) v.push(...p[k]); const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); g.computeVertexNormals(); return tint(g, 0x221f26, 0); };
  const bodies = new THREE.InstancedMesh(body, solidMat, count), wings = new THREE.InstancedMesh(wingShape(), solidMat, count * 2);
  bodies.frustumCulled = wings.frustumCulled = false; scene.add(bodies, wings);
  const R = rng(63), birds = Array.from({ length: count }, () => ({ cx: (R() - 0.5) * 130, cz: (R() - 0.5) * 120, r: 22 + R() * 45, y: 32 + R() * 16, v: (0.12 + R() * 0.1) * (R() > 0.5 ? 1 : -1), ph: R() * 6 }));
  const M = new THREE.Matrix4(), W = new THREE.Matrix4(), q = new THREE.Quaternion(), p = V(), one = V(1, 1, 1);
  return (t) => {
    birds.forEach((b, i) => {
      const a = b.ph + t * b.v; p.set(b.cx + Math.cos(a) * b.r, b.y + Math.sin(t * 0.7 + b.ph) * 1.5, b.cz + Math.sin(a) * b.r);
      M.compose(p, q.setFromAxisAngle(UP, Math.atan2(-Math.sin(a) * b.v, Math.cos(a) * b.v)), one); bodies.setMatrixAt(i, M);
      const flap = Math.sin(t * 5 + b.ph * 3) * 0.5;
      wings.setMatrixAt(i * 2, W.makeRotationZ(flap).premultiply(M));
      wings.setMatrixAt(i * 2 + 1, W.makeRotationZ(Math.PI - flap).premultiply(M));
    });
    bodies.instanceMatrix.needsUpdate = wings.instanceMatrix.needsUpdate = true;
  };
}

export function buildProps(scene, Q) {
  const R = rng(27), parts = [], lit = [], lamps = [], groups = [];
  const facing = (d) => Math.atan2(d.x, d.z);
  const base = (x, z) => V(x, floor(x, z), z);
  const free = (x, z, d) => trackInfo(x, z)[0] > d && nearCuts(rules.cuts, x, z)[0] > 6.5 && riverDist(x, z) > 10;
  const nearStreet = (p) => { const o = onTrack(START + 6); return Math.hypot(p.x - o.p.x, p.z - o.p.z) < 70 && trackInfo(p.x, p.z)[0] < 17; };

  /* Start gate: two carved ironwood posts and the banner. */
  {
    const o = onTrack(START + 4), ry = facing(o.t), l = [];
    for (const sd of [-1, 1]) {
      const p = o.p.clone().addScaledVector(o.r, sd * 7.7), post = [tint(cyl(0.55, 0.7, 7.2, 8, 0, 3.5), 0x6c4428)];
      for (let i = 0; i < 4; i++) post.push(tint(cyl(0.74, 0.74, 0.34, 8, 0, 1.2 + i * 1.4), [0xd4482f, 0xffd23f, 0x1f8a6a, 0xfff3da][i]));
      post.push(tint(new THREE.ConeGeometry(0.75, 1.3, 8).translate(0, 7.7, 0), 0xffd23f));
      l.push(at(merge(post), p, ry)); lamps.push(p.clone().addScaledVector(UP, 8.7));
    }
    parts.push(...l, at(tint(box(14.2, 0.34, 0.5, 0, 6.6), 0x6c4428), o.p, ry));
    const sign = new THREE.Mesh(new THREE.PlaneGeometry(10.6, 2.0), new THREE.MeshBasicMaterial({ map: banner('GASSPOL · KALIMANTAN') }));
    sign.position.copy(o.p).addScaledVector(UP, 5.4).addScaledVector(o.t, -0.3); sign.rotation.y = ry + Math.PI; scene.add(sign);
  }

  /* Longhouses by the start and one deeper in. */
  for (const [x, z, ry, wide] of [[-24, 108, Math.PI, 15], [6, 110, Math.PI, 13], [38, 107, Math.PI - 0.2, 11], [-8, 66, 0, 13], [24, 66, -0.15, 10], [-58, 30, 1.9, 10]]) {
    if (!free(x, z, 13)) continue; const p = base(x, z); p.y -= 0.2; parts.push(longhouse(p, ry, wide, lit));
  }

  /* The fallen giant: a whole trunk lying across two stumps over the road. */
  {
    const o = onTrack(GATE), ry = facing(o.t), l = [];
    for (const sd of [-1, 1]) {
      const stump = [tint(cyl(1.3, 2.0, 7.0, 9, 0, 2.6), 0x84624a, 0.2)];
      for (let i = 0; i < 5; i++) stump.push(tint(box(0.3, 1.1, 1.5, 0, 0.3, 1.9).rotateY(i * 1.257), 0x74563f));
      stump.push(tint(lump(1.5, 0.5, sd + 4).translate(0, 6.2, 0), 0x5f8a34));
      l.push(at(merge(stump), V(sd * 10.6, 0, 0), 0));
    }
    l.push(tint(cyl(1.25, 1.55, 25, 10).rotateZ(Math.PI / 2 + 0.045).translate(0, 7.1, 0), 0x8f6c50, 0.22));
    for (const e of [-1, 1]) l.push(tint(cyl(1.0, 1.0, 0.12, 10).rotateZ(Math.PI / 2).translate(e * 12.55, 7.1 - e * 0.55, 0), 0xe0b878, 0.2));
    for (let i = 0; i < 9; i++) { const x = -9 + i * 2.25 + R(), h = 0.8 + R() * 1.4; l.push(tint(lump(0.9 + R() * 0.7, 0.45, i, 0).translate(x, 8.35, (R() - 0.5) * 1.2), i % 2 ? 0x5f8a34 : 0x7aa23c), tint(cyl(0.05, 0.05, h, 4, x, 6.0 - h / 2, (R() - 0.5) * 1.6), 0x4d6b2e), tint(lump(0.22, 1, i + 9, 0).translate(x, 6.0 - h, 0), 0x6fa03a)); }
    parts.push(at(merge(l), o.p, ry));
  }

  /* The ironwood bridge: railings, piles in the water, and two boats moored beside it. */
  {
    for (let d = -15; d <= 15; d += 3) for (const sd of [-1, 1]) {
      const o = onTrack(BRIDGE + d, sd * 7.3), ry = facing(o.t);
      parts.push(at(tint(box(0.42, 1.8, 0.42, 0, 0.9), 0x6c4428), o.p, ry), at(tint(box(0.22, 0.2, 3.1, 0, 1.7), 0xd4482f), o.p, ry), at(tint(box(0.16, 0.14, 3.1, 0, 1.0), 0x8a5a34), o.p, ry));
      if (d % 6 === 0) lamps.push(o.p.clone().addScaledVector(UP, 2.15));
    }
    for (let d = -12; d <= 12; d += 3) {
      const o = onTrack(BRIDGE + d), lean = new THREE.Matrix4().makeBasis(o.r.clone().negate(), o.u, o.t).setPosition(o.p); parts.push(tint(box(13.8, 1.0, 3.2, 0, -0.85), 0x5a3a26, 0.14, d).applyMatrix4(lean));
      if (d % 6 === 0) for (const sd of [-5.6, 0, 5.6]) { const q = onTrack(BRIDGE + d, sd), h = q.p.y - (WATER - 2); parts.push(tint(cyl(0.3, 0.36, h, 7, q.p.x, q.p.y - 1.2 - h / 2, q.p.z), 0x4c3222)); }
    }
    const c = new THREE.CatmullRomCurve3(RIVER.map(([x, z]) => V(x, WATER, z)));
    [[0.16, 0x1f8a8a], [0.34, 0xd4482f], [0.82, 0xe8a52a]].forEach(([u, paint], i) => {
      const p = c.getPointAt(u), t = c.getTangentAt(u); p.y = WATER - 0.2; p.x += -t.z * (i % 2 ? 3 : -3); p.z += t.x * (i % 2 ? 3 : -3);
      if (trackInfo(p.x, p.z)[0] > 12) parts.push(boat(p, Math.atan2(-t.z, t.x), paint));
    });
  }

  /* Lantern posts along the road. */
  {
    const step = LEN / Math.round(LEN / 24);
    for (let i = 0; i * step < LEN - 1; i++) {
      const s = i * step + 11, sd = i % 2 ? -1 : 1; if (Math.abs(s - GATE) < 12 || Math.abs(s - BRIDGE) < 18) continue;
      const o = onTrack(s, sd * 7.9), p = o.p.clone(); if (nearCuts(rules.cuts, p.x, p.z)[0] < 5) continue;
      parts.push(tint(cyl(0.1, 0.14, 2.6, 6, p.x, p.y + 1.3, p.z), 0x6c4428), tint(new THREE.ConeGeometry(0.46, 0.34, 6).translate(p.x, p.y + 3.25, p.z), 0x2f5a44));
      lamps.push(V(p.x, p.y + 2.82, p.z));
    }
  }

  /* Arrow boards on the outside of tight corners. */
  {
    let last = -99;
    F.forEach((f, i) => {
      const s = (i / N) * LEN; if (Math.abs(f.k) < 0.036 || s - last < 9 || Math.abs(s - GATE) < 14 || Math.abs(s - BRIDGE) < 17) return; last = s;
      const right = f.k < 0, sd = right ? -1 : 1, o = onTrack(s, sd * 9.6), ry = Math.atan2(-f.t.x * 0.8 - o.r.x * sd * 0.6, -f.t.z * 0.8 - o.r.z * sd * 0.6);
      if (nearCuts(rules.cuts, o.p.x, o.p.z)[0] < 5) return;
      const l = [tint(box(2.5, 1.3, 0.16, 0, 1.9), 0xf2c233, 0), tint(cyl(0.09, 0.09, 2.6, 6, -0.8, 0.4, -0.1), 0x6b4630), tint(cyl(0.09, 0.09, 2.6, 6, 0.8, 0.4, -0.1), 0x6b4630)];
      for (const k of [-0.62, 0.12]) { const d = right ? 1 : -1, sh = new THREE.Shape([[0, 0], [0.34, 0], [0.78, 0.44], [0.34, 0.88], [0, 0.88], [0.44, 0.44]].map(([x, y]) => new THREE.Vector2((x + k - 0.25) * d, y - 0.44))); l.push(tint(new THREE.ShapeGeometry(sh).translate(0, 1.9, 0.1), 0x1c241c, 0)); }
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

  /* The forest: great trees standing over it, ordinary ones and palms below, ferns and mossy stones by the road. */
  {
    const lists = [[], [], []], want = Q.trees;
    // most of them crowd along the road, so it reads as a path cut through the forest; the rest fill in behind
    const beside = (near, depth) => { const f = F[(R() * N) | 0], d = (R() > 0.5 ? 1 : -1) * (near + R() ** 1.6 * depth); return V(f.p.x + f.r.x * d, 0, f.p.z + f.r.z * d); };
    for (let i = 0, n = 0; i < want * 14 && n < want; i++) {
      const a = R() * 6.283, r = 6 + R() ** 0.75 * 185, { x, z } = i % 3 ? beside(13, 34) : V(Math.cos(a) * r, 0, Math.sin(a) * r);
      const kind = R() < 0.22 ? 0 : R() < 0.74 ? 1 : 2, keep = kind === 0 ? 15 : 12.5;
      if (!free(x, z, keep) || nearStreet(V(x, 0, z)) || (z > 56 && z < 118 && x > -52 && x < 56)) continue;
      const p = base(x, z); p.y -= 0.3;
      lists[kind].push({ p, ry: R() * 6, s: (0.75 + R() * 0.55) * (kind === 0 ? 1.1 : 1) }); n++;
    }
    [giant(), tree(), palm()].forEach((g, i) => { if (lists[i].length) groups.push(scatter(scene, g, lists[i], 260)); });
    const bushes = [];
    for (let i = 0; i < want * 6 && bushes.length < want; i++) {
      const q = beside(12, 16); if (!free(q.x, q.z, 11.4) || nearStreet(q) || (q.z > 56 && q.z < 118 && q.x > -52 && q.x < 56)) continue;
      q.y = floor(q.x, q.z) - 0.2; bushes.push({ p: q, ry: R() * 6, s: 0.6 + R() * 0.9 });
    }
    groups.push(scatter(scene, bush(), bushes, 170));
    const small = [[], [], []];
    for (let i = 0; i < 900; i++) {
      const f = F[(R() * N) | 0], sd = R() > 0.5 ? 1 : -1, p = f.p.clone().addScaledVector(f.r, sd * (10.2 + R() ** 2 * 22));
      const [d] = trackInfo(p.x, p.z); if (d < 10 || nearCuts(rules.cuts, p.x, p.z)[0] < 5.5 || riverDist(p.x, p.z) < 7 || nearStreet(p)) continue;
      p.y = floor(p.x, p.z); const kind = i % 7 === 0 ? 1 + (i % 2) : 0;
      small[kind].push({ p, ry: R() * 6, s: kind ? 0.35 + R() ** 3 * 1.5 : 0.7 + R() * 0.8 });
    }
    groups.push(scatter(scene, fern(), small[0], 120), scatter(scene, stone(2), small[1], 150), scatter(scene, stone(14), small[2], 150));
  }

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
  scene.add(new THREE.Mesh(merge(lit), glow(2.6, 1.7, 0.6)));

  /* Every lantern flame in one draw. */
  const m = new THREE.InstancedMesh(new THREE.SphereGeometry(0.3, 8, 6), glow(3.2, 1.9, 0.45), lamps.length), M = new THREE.Matrix4(), q = new THREE.Quaternion();
  const flicker = (t) => { lamps.forEach((p, i) => { const k = 0.92 + 0.08 * Math.sin(t * 9 + i * 2.3); m.setMatrixAt(i, M.compose(p, q, V(k, k, k))); }); m.instanceMatrix.needsUpdate = true; };
  flicker(0); m.computeBoundingSphere(); scene.add(m);
  const fly = hornbills(scene, 6); fly(0);
  return { groups, update: (t) => { crowd(t); flicker(t); fly(t); } };
}
