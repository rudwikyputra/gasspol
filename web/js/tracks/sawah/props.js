// Everything living on the terraces: village, huts, palms, bamboo poles, pinwheels, scarecrows, ducks, egrets.
import * as THREE from 'three';
import { U, rng, noise } from '../../common.js';
import { path, START, BRIDGE, WATER, SHORTCUTS } from './path.js';
import { STEP_H, field, kindAt, trackInfo, riverDist, cutDist, cutLine, onBridge } from './land.js';
import { tint, bake, merge, solidMat, bothMat } from './paint.js';

const { F, N, LEN, onTrack } = path;
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), UP = V(0, 1, 0);
const box = (w, h, d, x = 0, y = 0, z = 0) => new THREE.BoxGeometry(w, h, d).translate(x, y, z);
const cyl = (a, b, h, n, x = 0, y = 0, z = 0) => new THREE.CylinderGeometry(a, b, h, n).translate(x, y, z);
const cone = (r, h, n, x = 0, y = 0, z = 0) => new THREE.ConeGeometry(r, h, n).translate(x, y, z);
const ball = (r, x, y, z, sy = 1) => new THREE.SphereGeometry(r, 8, 6).scale(1, sy, 1).translate(x, y, z);
const lump = (r, sy, seed, amt = 0.22) => {
  const g = new THREE.IcosahedronGeometry(r, 1), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), k = 1 + noise(x * 1.9 / r + seed, (y + z) * 1.9 / r) * amt * 2; p.setXYZ(i, x * k, y * k * sy, z * k); }
  g.computeVertexNormals(); return g;
};
/* A round bamboo pole through a list of points, thinner toward the end. */
function pole(pts, r0, r1, seg = 6) {
  const c = new THREE.CatmullRomCurve3(pts), n = pts.length * 4, g = new THREE.TubeGeometry(c, n, 1, seg), P = g.attributes.position, p = V();
  for (let i = 0; i <= n; i++) { const t = i / n, at = c.getPointAt(t), r = r0 + (r1 - r0) * t; for (let j = 0; j <= seg; j++) { const k = i * (seg + 1) + j; p.fromBufferAttribute(P, k).sub(at).multiplyScalar(r).add(at); P.setXYZ(k, p.x, p.y, p.z); } }
  return g;
}
/* Places a shape: turned by ry, then moved to p. */
const at = (g, p, ry = 0) => g.rotateY(ry).translate(p.x, p.y, p.z);
const facing = (d) => Math.atan2(d.x, d.z);

/* The flat terrace under a spot. */
export const terraceY = (x, z) => Math.floor(field(x, z) / STEP_H) * STEP_H;
const ground = (x, z) => V(x, terraceY(x, z), z);
const free = (x, z, road = 13, cut = 5, river = 8) => trackInfo(x, z)[0] > road && cutDist(x, z)[0] > cut && riverDist(x, z) > river;

/* Many copies of one shape; only the ones in front of the camera are drawn. */
function scatter(scene, geo, list, far, mat = solidMat) {
  const m = new THREE.InstancedMesh(geo, mat, list.length), M = new THREE.Matrix4(), q = new THREE.Quaternion();
  const mats = list.map((o) => M.compose(o.p, q.setFromAxisAngle(UP, o.ry), V(o.s, o.s * (o.sy || 1), o.s)).toArray());
  mats.forEach((a, i) => m.instanceMatrix.array.set(a, i * 16)); m.frustumCulled = false; scene.add(m);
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
/* Copies of one shape that move every frame: place(i, t) gives { p, ry, rz, s }. */
function movers(scene, geo, count, place, mat = solidMat) {
  const m = new THREE.InstancedMesh(geo, mat, count), M = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(0, 0, 0, 'YXZ'), s = V();
  const move = (t) => { for (let i = 0; i < count; i++) { const o = place(i, t); m.setMatrixAt(i, M.compose(o.p, q.setFromEuler(e.set(o.rx || 0, o.ry || 0, o.rz || 0)), s.setScalar(o.s || 1))); } m.instanceMatrix.needsUpdate = true; };
  move(0); m.frustumCulled = false; scene.add(m); return move;
}

/* ---------- plants (lit once, then copied) ---------- */
function coconut() {
  const R = rng(9), l = [], trunk = [V(0, -0.3, 0), V(0.15, 2.2, 0), V(0.55, 4.4, 0), V(1.15, 6.4, 0)];
  l.push(tint(pole(trunk, 0.3, 0.17), 0x9a7a52, 0.16));
  const top = trunk[3];
  for (let f = 0; f < 9; f++) { // fronds: a bent leaf drawn as a strip
    const a = (f / 9) * 6.283 + R() * 0.3, len = 3.0 + R() * 0.8, lift = f % 3 === 0 ? 1.0 : f % 3 === 1 ? 0.45 : 0.05, v = [], n = 7;
    const spine = (t) => V(top.x + Math.cos(a) * len * t, top.y + lift * t * 1.8 - (1.3 + lift) * t * t * 1.3, top.z + Math.sin(a) * len * t);
    for (let k = 0; k < n; k++) {
      const t0 = k / n, t1 = (k + 1) / n, w0 = 0.62 * Math.sin(Math.PI * (0.12 + t0 * 0.86)), w1 = 0.62 * Math.sin(Math.PI * (0.12 + t1 * 0.86)), p = spine(t0), q = spine(t1), sx = -Math.sin(a), sz = Math.cos(a);
      for (const sd of [-1, 1]) { const pe = V(p.x + sx * w0 * sd, p.y - w0 * 0.35, p.z + sz * w0 * sd), qe = V(q.x + sx * w1 * sd, q.y - w1 * 0.35, q.z + sz * w1 * sd); v.push(...p.toArray(), ...q.toArray(), ...qe.toArray(), ...p.toArray(), ...qe.toArray(), ...pe.toArray()); }
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); g.computeVertexNormals();
    const P = g.attributes.normal; for (let i = 0; i < P.count; i++) P.setXYZ(i, Math.cos(a) * 0.3, 0.9, Math.sin(a) * 0.3); // lit as one soft canopy
    l.push(tint(g, [0x4f9a35, 0x68ad3b, 0x3d8a33][f % 3], 0.1, f));
  }
  for (const [x, z] of [[0.25, 0.1], [-0.05, -0.28], [-0.22, 0.18]]) l.push(tint(ball(0.24, top.x + x, top.y - 0.25, top.z + z), 0x8a9a3a));
  return bake(merge(l));
}
const tree = () => bake(merge([tint(cyl(0.22, 0.4, 2.4, 6, 0, 1.1), 0x77543a), tint(lump(1.75, 0.8, 3).translate(0, 3.3, 0), 0x3f8238), tint(lump(1.2, 0.85, 8).translate(1.2, 2.7, 0.3), 0x5f9c3a), tint(lump(1.15, 0.85, 12).translate(-1.1, 2.9, -0.4), 0x356f36)]));
function bamboo() {
  const R = rng(5), l = [];
  for (let i = 0; i < 6; i++) {
    const h = 4.4 + R() * 2.4, lx = (R() - 0.5) * 1.5, lz = (R() - 0.5) * 1.5, x = (R() - 0.5) * 1.4, z = (R() - 0.5) * 1.4;
    l.push(tint(pole([V(x, -0.3, z), V(x + lx * 0.25, h * 0.55, z + lz * 0.25), V(x + lx, h, z + lz)], 0.1, 0.05, 5), 0x9db54c));
    l.push(tint(lump(0.7, 0.45, i, 0.3).translate(x + lx, h, z + lz), 0x7fae40), tint(lump(0.5, 0.4, i + 3, 0.3).translate(x + lx * 0.6, h * 0.8, z + lz * 0.6), 0x6a9c3a));
  }
  return bake(merge(l));
}
/* A tuft of young rice. */
function tuft() {
  const l = [];
  for (const [x, z, h] of [[0, 0, 0.62], [0.16, 0.08, 0.46], [-0.13, 0.11, 0.5], [0.04, -0.17, 0.42]]) l.push(tint(cone(0.07, h, 3, x, h / 2, z), 0x8fc93f, 0));
  return bake(merge(l));
}

/* ---------- buildings and things ---------- */
/* A hut on stilts with a thatched roof, for resting in the fields. */
function saung(p, ry) {
  const l = [];
  for (const x of [-1.4, 1.4]) for (const z of [-1.1, 1.1]) l.push(tint(cyl(0.11, 0.13, 3.4, 6, x, 0.9, z), 0xa9854c));
  l.push(tint(box(3.3, 0.18, 2.7, 0, 1.15), 0x8a6236), tint(box(3.3, 0.5, 0.1, 0, 1.55, -1.28), 0xb08a4e));
  l.push(tint(cyl(0.2, 2.85, 1.5, 4, 0, 3.35).rotateY(Math.PI / 4).scale(1.15, 1, 0.95), 0xc79a4a, 0.22), tint(cyl(0.05, 0.3, 0.4, 4, 0, 4.25), 0x8a6a38));
  return at(merge(l), p, ry);
}
/* A village house with a two-step tiled roof and a porch. */
function house(p, ry, wall, roof) {
  const hip = (r0, r1, h, y) => cyl(r0, r1, h, 4, 0, y).rotateY(Math.PI / 4).scale(1.35, 1, 1);
  const l = [tint(box(6.2, 3.0, 4.4, 0, 1.5), wall), tint(box(6.6, 1.6, 4.8, 0, -0.5), 0x8c8478), tint(hip(2.8, 4.2, 0.9, 3.4), roof), tint(hip(0.4, 2.8, 2.1, 4.9), roof), tint(box(2.0, 0.22, 0.3, 0, 6.0), 0x5a3426), tint(box(1.2, 2.2, 0.12, 0, 1.1, 2.24), 0x6a4128)];
  for (const x of [-2.1, 2.1]) l.push(tint(box(1.1, 1.0, 0.1, x, 1.8, 2.24), 0x3d5a6a, 0));
  for (const x of [-2.9, -1.5, 1.5, 2.9]) l.push(tint(cyl(0.11, 0.13, 3.0, 6, x, 1.5, 2.85), 0x8a5a38));
  return at(merge(l), p, ry);
}
/* Rice barn: a curved roof high on four posts. */
function lumbung(p, ry) {
  const l = [];
  for (const x of [-1.5, 1.5]) for (const z of [-1.2, 1.2]) l.push(tint(cyl(0.2, 0.26, 2.6, 8, x, 1.3, z), 0x6d4a30), tint(cyl(0.45, 0.45, 0.14, 10, x, 2.5, z), 0x8c8478));
  const s = new THREE.Shape(); s.moveTo(-2.4, 0); s.quadraticCurveTo(-2.9, 2.2, 0, 3.6); s.quadraticCurveTo(2.9, 2.2, 2.4, 0); s.lineTo(1.6, 0.25); s.lineTo(-1.6, 0.25); s.closePath();
  l.push(tint(new THREE.ExtrudeGeometry(s, { depth: 3.2, bevelEnabled: false }).translate(0, 2.6, -1.6), 0xb8873f, 0.2), tint(box(3.0, 1.0, 2.6, 0, 3.1), 0xd8b476));
  return at(merge(l), p, ry);
}
/* Water buffalo, resting in a flooded paddy. */
function buffalo(p, ry) {
  const c = 0x55525c, l = [tint(lump(0.9, 0.8, 4, 0.1).scale(1, 1, 1.6).translate(0, 0.8, 0), c), tint(box(0.55, 0.5, 0.7, 0, 1.15, 1.65), c), tint(box(0.42, 0.24, 0.24, 0, 0.98, 2.02), 0x8a807a)];
  for (const sd of [-1, 1]) l.push(tint(pole([V(sd * 0.2, 1.42, 1.55), V(sd * 0.75, 1.55, 1.35), V(sd * 0.95, 1.55, 0.85)], 0.11, 0.03, 5), 0xd9cba8), tint(cone(0.12, 0.3, 5, sd * 0.42, 1.3, 1.5), c));
  for (const x of [-0.45, 0.45]) for (const z of [-0.8, 0.8]) l.push(tint(cyl(0.17, 0.13, 0.8, 6, x, 0.3, z), c));
  return at(merge(l), p, ry);
}
/* A farmer bent over the seedlings, wide straw hat. */
function farmer(p, ry, shirt) {
  return at(merge([tint(cyl(0.11, 0.13, 0.7, 6, -0.16, 0.35), 0x3a3448), tint(cyl(0.11, 0.13, 0.7, 6, 0.16, 0.35), 0x3a3448), tint(cyl(0.22, 0.27, 0.75, 8, 0, 0).rotateX(1.0).translate(0, 0.92, 0.26), shirt), tint(ball(0.2, 0, 1.18, 0.64), 0xc98a5e, 0), tint(cone(0.52, 0.28, 12, 0, 1.38, 0.66), 0xd9b56a), tint(box(0.1, 0.55, 0.1, 0, 0.62, 0.72), 0xc98a5e, 0)]), p, ry);
}
function sign(text, w, h, fill = '#2f7d4f') {
  const c = document.createElement('canvas'); c.width = 512; c.height = Math.round((512 * h) / w); const g = c.getContext('2d');
  g.fillStyle = fill; g.fillRect(0, 0, c.width, c.height); g.strokeStyle = '#ffe2a0'; g.lineWidth = 9; g.strokeRect(8, 8, c.width - 16, c.height - 16);
  g.fillStyle = '#fff8e6'; g.font = `${Math.round(c.height * 0.52)}px "Lilita One", "Arial Black", sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(text, 256, c.height * 0.54, 460);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  return new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: t }));
}

export function buildProps(scene, Q) {
  const R = rng(61), parts = [], thin = [], groups = [], moving = [];

  /* Start gate: two bamboo poles bending into an arch, with palm-leaf tassels. */
  {
    const o = onTrack(START + 4), ry = facing(o.t), rt = o.r.clone();
    const spot = (x, y) => o.p.clone().addScaledVector(rt, x).addScaledVector(UP, y);
    for (const sd of [-1, 1]) {
      parts.push(at(merge([tint(box(1.5, 0.8, 1.5, 0, 0.4), 0x8c8478), tint(box(1.1, 0.5, 1.1, 0, 1.0), 0xb4532f)]), spot(sd * 7.8, 0), ry));
      for (const dz of [-0.35, 0.35]) parts.push(tint(pole([spot(sd * 7.8, 0.8), spot(sd * 7.7, 5.4), spot(sd * 5.6, 7.3), spot(sd * 2.4, 7.75), spot(-sd * 0.5, 7.7)].map((p) => p.addScaledVector(o.t, dz)), 0.19, 0.09), 0xc9a45a, 0.12));
    }
    for (let x = -6; x <= 6; x += 1.2) thin.push(at(tint(cone(0.16, 0.9 + 0.35 * Math.cos(x * 2), 4).rotateX(Math.PI), 0xd9df62), spot(x, 6.55 + (1 - Math.abs(x) / 6) * 0.5), ry));
    const s = sign('GASSPOL · SAWAH', 10.2, 1.7); s.position.copy(spot(0, 5.45)).addScaledVector(o.t, -0.45); s.rotation.y = ry + Math.PI; scene.add(s);
    const back = sign('AYO, GASS!', 10.2, 1.7, '#b4532f'); back.position.copy(spot(0, 5.45)).addScaledVector(o.t, 0.45); back.rotation.y = ry; scene.add(back);
  }

  /* Tall bent bamboo poles with a hanging tassel, along the road. */
  {
    const step = LEN / Math.round(LEN / 27);
    for (let i = 0; i * step < LEN - 1; i++) {
      const s = i * step + 14, sd = i % 2 ? -1 : 1; if (onBridge(s % LEN) || Math.abs(s - START) < 16) continue;
      const o = onTrack(s, sd * 8.6); if (cutDist(o.p.x, o.p.z)[0] < 4) continue;
      const p = (x, y) => o.p.clone().addScaledVector(o.r, -sd * x).addScaledVector(UP, y);
      parts.push(tint(pole([p(0, -0.3), p(-0.1, 3.2), p(0.45, 5.4), p(1.7, 6.2), p(2.6, 5.6)], 0.11, 0.035, 5), 0xd2ae5e, 0.1));
      thin.push(at(tint(cone(0.26, 1.1, 5).rotateX(Math.PI), i % 3 ? 0xe6e070 : 0xf08a3c), p(2.6, 5.0)));
    }
  }

  /* The village by the start, and huts scattered over the terraces. */
  {
    const walls = [0xf2e4c6, 0xe7c59a, 0xdbe6d4], roofs = [0xb4532f, 0x9a402c, 0xc8663a];
    let n = 0;
    for (const [x, z, ry] of [[-38, 92, Math.PI], [-22, 95, Math.PI], [-4, 93, Math.PI], [14, 96, Math.PI], [31, 92, Math.PI], [47, 89, 2.8], [-30, 56, 0], [-8, 57, 0.1], [14, 56, -0.1], [34, 55, -0.3], [-54, 89, 2.7]]) {
      if (!free(x, z, 12.5)) continue; parts.push(house(ground(x, z), ry, walls[n % 3], roofs[(n * 2) % 3])); n++;
    }
    let huts = 0;
    for (let i = 0; i < 300 && huts < 8; i++) {
      const s = (huts + 0.2 + R() * 0.6) * (LEN / 8), sd = R() > 0.5 ? 1 : -1, o = onTrack(s, sd * (15 + R() * 6));
      if (!free(o.p.x, o.p.z, 13.5)) continue; parts.push(saung(ground(o.p.x, o.p.z), Math.atan2(-o.r.x * sd, -o.r.z * sd) + (R() - 0.5))); huts++;
    }
    { const o = onTrack(path.nearestS(31, -89), 17); if (free(o.p.x, o.p.z, 13)) parts.push(lumbung(ground(o.p.x, o.p.z), facing(o.t) + 1.2)); }
    { const o = onTrack(path.nearestS(1, -82), 16); if (free(o.p.x, o.p.z, 13)) parts.push(lumbung(ground(o.p.x, o.p.z), facing(o.t) - 1.3)); }
  }

  /* Buffalo and farmers out in the paddies. */
  {
    const spots = [];
    for (let i = 0; i < 2000 && spots.length < 15; i++) {
      const o = onTrack(R() * LEN, (R() > 0.5 ? 1 : -1) * (13 + R() * 11)), x = o.p.x, z = o.p.z, level = Math.floor(field(x, z) / STEP_H);
      if (!free(x, z, 12.5) || kindAt(level) > 1 || Math.abs(field(x, z) / STEP_H - level - 0.5) > 0.3 || spots.some((q) => Math.hypot(q.x - x, q.z - z) < 14)) continue;
      spots.push(ground(x, z));
    }
    spots.forEach((p, i) => parts.push(i % 5 === 0 ? buffalo(p, R() * 6) : farmer(p, R() * 6, [0xd4502f, 0x2f8f8a, 0xe8a52a, 0x7a3f8a, 0x3d6fb8][i % 5])));
  }

  /* Arrow boards on the outside of tight corners. */
  {
    let last = -99;
    F.forEach((f, i) => {
      const s = (i / N) * LEN; if (Math.abs(f.k) < 0.038 || s - last < 11 || onBridge(s)) return;
      const right = f.k < 0, sd = right ? -1 : 1, o = onTrack(s, sd * 9.0); if (cutDist(o.p.x, o.p.z)[0] < 4) return; last = s;
      const ry = Math.atan2(-f.t.x * 0.8 - o.r.x * sd * 0.6, -f.t.z * 0.8 - o.r.z * sd * 0.6);
      const l = [tint(box(2.4, 1.25, 0.16, 0, 1.7), 0xf2c233, 0), tint(cyl(0.09, 0.09, 2.3, 6, -0.8, 0.4, -0.1), 0x9a7a3a), tint(cyl(0.09, 0.09, 2.3, 6, 0.8, 0.4, -0.1), 0x9a7a3a)];
      for (const k of [-0.62, 0.12]) { const d = right ? 1 : -1, sh = new THREE.Shape([[0, 0], [0.34, 0], [0.78, 0.44], [0.34, 0.88], [0, 0.88], [0.44, 0.44]].map(([x, y]) => new THREE.Vector2((x + k - 0.25) * d, y - 0.44))); l.push(tint(new THREE.ShapeGeometry(sh).translate(0, 1.7, 0.1), 0x2a2018, 0)); }
      parts.push(at(merge(l), o.p, ry));
    });
  }

  /* A board and two flags where each shortcut leaves the road. */
  for (const c of SHORTCUTS) {
    const line = cutLine(c); if (line.length < 4) continue;
    const { p, t } = line[2], ry = facing(t), rx = -t.z, rz = t.x;
    for (const sd of [-1, 1]) {
      const q = V(p.x + rx * sd * 2.5, p.y, p.z + rz * sd * 2.5);
      parts.push(tint(cyl(0.08, 0.1, 3.0, 6, q.x, q.y + 1.3, q.z), 0xc9a45a));
      thin.push(at(tint(box(0.9, 0.55, 0.05, 0.45, 2.5), 0xf2c233, 0), q, ry + Math.PI / 2));
    }
    const s = sign('JALAN PINTAS', 4.0, 0.95, '#c2562f'); s.position.set(p.x, p.y + 3.4, p.z); s.rotation.y = ry + Math.PI; scene.add(s);
    parts.push(at(merge([tint(cyl(0.07, 0.07, 3.2, 6, -2.1, 1.6), 0xc9a45a), tint(cyl(0.07, 0.07, 3.2, 6, 2.1, 1.6), 0xc9a45a), tint(box(4.3, 0.14, 0.14, 0, 3.95), 0xc9a45a)]), p, ry));
  }

  /* The bamboo bridge over the river: rails and legs. */
  {
    for (let d = -9; d <= 9; d += 3) for (const sd of [-1, 1]) {
      const o = onTrack(BRIDGE + d, sd * 6.85), p = o.p.clone(), q = onTrack(BRIDGE + d + 3, sd * 6.85).p;
      parts.push(tint(cyl(0.12, 0.14, 1.6, 6, p.x, p.y + 0.65, p.z), 0xc9a45a));
      if (d < 9) for (const h of [0.75, 1.35]) parts.push(tint(pole([p.clone().addScaledVector(UP, h), q.clone().addScaledVector(UP, h)], 0.08, 0.08, 5), 0xd6b468));
      if (d % 6 === 3 || d % 6 === -3) parts.push(tint(cyl(0.3, 0.36, 4.6, 7, p.x, p.y - 2.9, p.z), 0x8c6a3c));
    }
  }

  /* Onlookers near the start, hopping. */
  {
    const person = bake(merge([tint(cyl(0.22, 0.34, 0.8, 8, 0, 0.75), 0xffffff, 0), tint(ball(0.27, 0, 1.4, 0), 0xc98a5e, 0), tint(cone(0.46, 0.24, 10, 0, 1.68, 0), 0xd9b56a, 0), tint(box(0.14, 0.4, 0.14, -0.13, 0.2), 0x2c2a3a, 0), tint(box(0.14, 0.4, 0.14, 0.13, 0.2), 0x2c2a3a, 0)]));
    const shirts = [0xd4502f, 0x2f8f8a, 0xe8a52a, 0x7a3f8a, 0x3d6fb8, 0xf0e0c2], list = [];
    for (let i = 0; i < Q.crowd * 3 && list.length < Q.crowd; i++) {
      const s = START - 30 + R() * 66, sd = R() > 0.4 ? 1 : -1, o = onTrack(s, sd * (7.9 + R() * 1.3)); if (Math.abs(s - START - 4) < 3 || list.some((q) => q.p.distanceTo(o.p) < 1)) continue;
      list.push({ p: o.p.clone(), ry: Math.atan2(-o.r.x * sd, -o.r.z * sd), s: 0.9 + R() * 0.3, ph: R() * 6, c: new THREE.Color(shirts[(R() * 6) | 0]) });
    }
    const hop = V();
    const move = movers(scene, person, list.length, (i, t) => { const o = list[i]; hop.copy(o.p).y += Math.max(0, Math.sin(t * 5 + o.ph)) * 0.2; return { p: hop, ry: o.ry, s: o.s }; });
    const m = scene.children[scene.children.length - 1], white = new THREE.Color(1, 1, 1); list.forEach((o, i) => m.setColorAt(i, o.c.clone().lerp(white, 0.2))); m.computeBoundingSphere(); moving.push(move);
  }

  /* Palms, bamboo, shade trees. */
  {
    const lists = [[], [], []], want = Math.round(Q.trees * 0.85);
    for (let i = 0, n = 0; i < want * 20 && n < want; i++) {
      const near = R() < 0.62, o = onTrack(R() * LEN, (R() > 0.5 ? 1 : -1) * (12.5 + R() ** 1.4 * (near ? 26 : 130))), x = o.p.x, z = o.p.z;
      if (!free(x, z, 11.8, 6, 7)) continue;
      const clump = noise(x * 0.055, z * 0.055); if (clump < 0.02 && R() < 0.85) continue; // groves, so the paddies stay open
      const kind = R() < 0.42 ? 0 : R() < 0.6 ? 1 : 2, p = ground(x, z); p.y -= 0.15;
      lists[kind].push({ p, ry: R() * 6.28, s: 0.8 + R() * 0.55 }); n++;
    }
    [coconut(), bamboo(), tree()].forEach((g, i) => { if (lists[i].length) groups.push(scatter(scene, g, lists[i], 250, i === 0 ? bothMat : solidMat)); });
  }

  /* Rows of young rice standing in the flooded terraces near the road. */
  {
    const list = [], want = Q.trees * 5, row = 1.15;
    for (let z = -130; z <= 120 && list.length < want * 3; z += row) for (let x = -130; x <= 130; x += row) {
      const h = field(x, z) / STEP_H, level = Math.floor(h); if (kindAt(level) > 1 || h - level < 0.2 || h - level > 0.82) continue;
      const d = trackInfo(x, z)[0]; if (d < 11.8 || d > 34 || !free(x, z, 11.8, 4, 7)) continue;
      list.push({ p: V(x + (R() - 0.5) * 0.25, level * STEP_H - 0.05, z + (R() - 0.5) * 0.25), ry: R() * 6.28, s: 0.75 + R() * 0.45, k: R() });
    }
    list.sort((a, b) => a.k - b.k); list.length = Math.min(list.length, want);
    groups.push(scatter(scene, tuft(), list, 75));
  }

  /* Bamboo pinwheels that spin in the morning wind. */
  {
    const spots = [];
    for (let i = 0; i < 900 && spots.length < 14; i++) {
      const o = onTrack((spots.length + R()) * (LEN / 14), (R() > 0.5 ? 1 : -1) * (12 + R() * 7)); if (!free(o.p.x, o.p.z, 11.5)) continue;
      const p = ground(o.p.x, o.p.z), ry = Math.atan2(-o.t.x, -o.t.z) + (R() - 0.5) * 0.8;
      parts.push(tint(cyl(0.08, 0.11, 4.6, 6, p.x, p.y + 2.3, p.z), 0xc9a45a));
      spots.push({ p: V(p.x + Math.sin(ry) * 0.18, p.y + 4.6, p.z + Math.cos(ry) * 0.18), ry, w: 2 + R() * 2.5 });
    }
    const blades = [];
    for (let k = 0; k < 4; k++) blades.push(tint(box(0.12, 1.5, 0.05, 0, 0.75, 0).rotateZ((k * Math.PI) / 2), 0x9a7a3a, 0), tint(box(0.55, 0.6, 0.05, 0.28, 1.2, 0).rotateZ((k * Math.PI) / 2), [0xd4482f, 0xfff3da, 0xf2c233, 0x2f8f8a][k], 0));
    moving.push(movers(scene, merge(blades), spots.length, (i, t) => ({ p: spots[i].p, ry: spots[i].ry, rz: t * spots[i].w + i }), bothMat));
  }

  /* Scarecrows swaying. */
  {
    const spots = [];
    for (let i = 0; i < 900 && spots.length < 8; i++) {
      const o = onTrack((spots.length + R()) * (LEN / 8), (R() > 0.5 ? 1 : -1) * (12.5 + R() * 5)); if (!free(o.p.x, o.p.z, 12)) continue;
      spots.push({ p: ground(o.p.x, o.p.z), ry: Math.atan2(-o.t.x, -o.t.z), ph: R() * 6 });
    }
    const body = bake(merge([tint(cyl(0.07, 0.07, 2.2, 5, 0, 1.1), 0x8a6a36), tint(box(2.0, 0.09, 0.09, 0, 1.75), 0x8a6a36), tint(cyl(0.2, 0.52, 0.95, 8, 0, 1.4), 0xd4502f), tint(ball(0.27, 0, 2.15, 0), 0xe6c98a), tint(cone(0.55, 0.34, 12, 0, 2.45, 0), 0xc79a4a), tint(box(0.4, 0.3, 0.06, -0.8, 1.6), 0x3d6fb8), tint(box(0.4, 0.3, 0.06, 0.8, 1.6), 0x3d6fb8)]));
    moving.push(movers(scene, body, spots.length, (i, t) => ({ p: spots[i].p, ry: spots[i].ry, rz: Math.sin(t * 1.7 + spots[i].ph) * 0.09 })));
  }

  /* A line of ducks marching along the grass beside the start straight. */
  {
    const duck = bake(merge([tint(ball(0.3, 0, 0.36, 0, 0.8).scale(1, 1, 1.45), 0xf6efdd), tint(cyl(0.08, 0.11, 0.42, 6, 0, 0.66, 0.34), 0xf6efdd), tint(ball(0.15, 0, 0.9, 0.38), 0xf6efdd), tint(cone(0.07, 0.22, 5, 0, 0, 0).rotateX(Math.PI / 2).translate(0, 0.88, 0.6), 0xf0902c, 0), tint(box(0.06, 0.18, 0.06, -0.12, 0.09), 0xf0902c, 0), tint(box(0.06, 0.18, 0.06, 0.12, 0.09), 0xf0902c, 0)]));
    const o = {}, p = V();
    moving.push(movers(scene, duck, 11, (i, t) => { // to and fro on the shoulder, well outside the road
      const span = 46, u = (t * 1.1 - i * 1.1 + 920) % (span * 2), fwd = u < span, s = START + 14 + (fwd ? u : span * 2 - u); onTrack(s, 8.6, 0.02, o);
      p.copy(o.p).y += Math.abs(Math.sin(t * 7 + i)) * 0.07; return { p, ry: facing(o.t) + (fwd ? 0 : Math.PI), rz: Math.sin(t * 7 + i) * 0.14 };
    }));
  }

  /* White egrets circling over the terraces. */
  {
    const wing = (sd) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0.3, sd * 1.5, 0.1, -0.15, 0, 0, -0.35], 3)); g.computeVertexNormals(); return tint(g, 0xffffff, 0); };
    const birds = [movers(scene, merge([wing(1)]), 9, (i, t) => flight(i, t, 1), bothMat), movers(scene, merge([wing(-1)]), 9, (i, t) => flight(i, t, -1), bothMat), movers(scene, tint(cone(0.13, 1.1, 5).rotateX(Math.PI / 2), 0xf4f0e4, 0), 9, (i, t) => flight(i, t, 0))];
    moving.push(...birds);
  }

  scene.add(new THREE.Mesh(bake(merge(parts)), solidMat));
  scene.add(new THREE.Mesh(bake(merge(thin)), bothMat));

  return { groups, update: (t) => { for (const m of moving) m(t); } };
}
const bird = V();
function flight(i, t, sd) {
  const a = t * 0.16 + i * 0.23 + (i % 3) * 2.1, r = 42 + (i % 3) * 16;
  bird.set(8 + Math.cos(a) * r, 31 + (i % 4) * 2 + Math.sin(t * 0.7 + i) * 1.5, -20 + Math.sin(a) * r);
  return { p: bird, ry: -a, rz: sd * Math.sin(t * 4.5 + i) * 0.55, s: 1.1 };
}
