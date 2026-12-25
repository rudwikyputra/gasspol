// Everything standing in the city: towers, shophouses, the old town, food stalls, the jam next to the race,
// the monument, the fountain, street lamps and the train. All names on the signs are made up.
import * as THREE from 'three';
import { U, NL, rng } from '../../common.js';
import { path, FOUNTAIN, MONUMENT, CANAL_Z, START } from './path.js';
import { roadAt, raised, alleyAt, GROUND } from './land.js';
import { V, box, cyl, at, tint, merge, solidMat, glowMat, picture, sectors } from './paint.js';

const { F, N, LEN, onTrack } = path;
const UP = V(0, 1, 0);
const heading = (d) => Math.atan2(d.x, d.z);
const spot = (x, z, y = GROUND) => V(x, y, z);

/* ---------- windows: one picture shared by every building, 8 x 8 windows per 24 m ---------- */
function windowPicture(base, lit, chance, seed) {
  const R = rng(seed);
  return picture(256, 256, (g) => {
    g.fillStyle = base; g.fillRect(0, 0, 256, 256);
    for (let y = 0; y < 8; y++) { const floorLit = R() < 0.14;
      for (let x = 0; x < 8; x++) { g.fillStyle = floorLit || R() < chance ? lit[(R() * lit.length) | 0] : '#10142a'; g.fillRect(x * 32 + 7, y * 32 + 8, 19, 17); } }
    g.fillStyle = base; g.fillRect(0, 0, 6, 6); // the roofs look up this corner
  }, true);
}
/* A box whose windows keep their size whatever the building's size. */
function tower(w, h, d, p, ry, shade, R) {
  const g = new THREE.BoxGeometry(w, h, d).translate(0, h / 2, 0), uv = g.attributes.uv, P = g.attributes.position, Nn = g.attributes.normal, col = new Float32Array(P.count * 3), du = (R() * 8 | 0) / 8, dv = (R() * 8 | 0) / 8;
  for (let i = 0; i < uv.count; i++) {
    const nx = Math.abs(Nn.getX(i)), ny = Math.abs(Nn.getY(i)), top = ny > 0.5;
    if (top) uv.setXY(i, 0.005, 0.005); else uv.setXY(i, uv.getX(i) * (nx > 0.5 ? d : w) / 24 + du, uv.getY(i) * h / 24 + dv);
    const k = top ? 0.7 : nx > 0.5 ? 0.8 : 1.05; col.set([shade[0] * k, shade[1] * k, shade[2] * k], i * 3);
  }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3)); return at(g, p, ry);
}
const SHADES = [[1.25, 1.15, 1.2], [1.0, 1.15, 1.4], [1.35, 1.1, 1.0], [1.1, 1.25, 1.2]];

/* ---------- signs ---------- */
function sign(text, bg, fg, w = 512, h = 128) {
  return picture(w, h, (g) => {
    g.fillStyle = bg; g.fillRect(0, 0, w, h); g.strokeStyle = fg; g.lineWidth = 8; g.strokeRect(10, 10, w - 20, h - 20);
    g.fillStyle = fg; g.font = `${Math.round(h * 0.48)}px "Lilita One", "Arial Black", sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(text, w / 2, h / 2 + 4, w - 50);
  });
}
const SIGNS = [['KOPI SENJA', '#1b0f2e', '#ffd98a'], ['BAKSO MALAM', '#3a0d14', '#ff8f6b'], ['ES KELAPA', '#06281f', '#7dffc0'], ['NASI GORENG 24 JAM', '#2a1a05', '#ffc83d'], ['MARTABAK BULAN', '#2b0a2a', '#ff8ad8'], ['SATE AMPERA', '#08142e', '#7fd8ff']];

/* ---------- low poly things ---------- */
const wheels = (l, w, r, z) => { for (const x of [-w, w]) for (const zz of z) l.push(tint(cyl(r, r, 0.26, 10).rotateZ(Math.PI / 2).translate(x, r, zz), 0x0c0c12)); };
function car(paint, big) {
  const h = big ? 1.5 : 0.7, l = [tint(box(1.8, h, 3.6, 0, 0.35 + h / 2), paint)];
  if (!big) l.push(tint(box(1.6, 0.55, 1.9, 0, 1.32, -0.2), paint), tint(box(1.62, 0.34, 1.7, 0, 1.34, -0.2), 0x1b2440));
  else l.push(tint(box(1.82, 0.5, 2.9, 0, 1.5, 0), 0xffe2a8, 0.9));
  for (const x of [-0.6, 0.6]) l.push(tint(box(0.34, 0.16, 0.06, x, 0.75, -1.82), 0xff2418, 3.0), tint(box(0.34, 0.16, 0.06, x, 0.7, 1.82), 0xfff1c8, 2.6));
  wheels(l, 0.92, 0.34, [-1.1, 1.15]); return merge(l);
}
function trike(paint) { // the orange three-wheeler
  const l = [tint(box(1.3, 0.55, 1.7, 0, 0.75, -0.25), paint), tint(box(1.34, 0.12, 1.75, 0, 1.95, -0.25), 0x1c1c24), tint(box(0.7, 0.7, 0.5, 0, 0.8, 0.85), paint), tint(box(0.18, 0.14, 0.08, 0, 0.95, 1.12), 0xfff1c8, 3.0)];
  for (const x of [-0.62, 0.62]) for (const z of [-1.05, 0.55]) l.push(tint(box(0.08, 1.1, 0.08, x, 1.4, z), paint));
  wheels(l, 0.66, 0.3, [-0.75]); l.push(tint(cyl(0.3, 0.3, 0.2, 10).rotateZ(Math.PI / 2).translate(0, 0.3, 0.95), 0x0c0c12)); return merge(l);
}
/* A pushcart or tent stall with its lamp, table and stool. */
function stall(p, ry, cloth) {
  const l = [tint(box(2.6, 0.9, 1.2, 0, 0.95), 0x9c6236), tint(box(2.4, 0.5, 1.1, 0, 1.65), 0x6fa0b8), tint(box(3.4, 0.14, 2.4, 0, 2.85), cloth), tint(box(3.4, 0.45, 0.06, 0, 2.6, 1.2), cloth, 1.15), tint(box(0.22, 0.3, 0.22, 0.8, 2.45, 0.5), 0xffc870, 3.2)];
  for (const x of [-1.6, 1.6]) for (const z of [-1.05, 1.05]) l.push(tint(cyl(0.05, 0.05, 2.8, 6, x, 1.4, z), 0x6a6478));
  for (const x of [-1.05, 1.05]) l.push(tint(cyl(0.38, 0.38, 0.14, 12).rotateZ(Math.PI / 2).translate(x * 1.25, 0.38, 0.66), 0x0c0c12));
  l.push(tint(box(1.5, 0.1, 0.6, 0, 0.75, 1.9), 0x8a5a38), tint(box(0.45, 0.45, 0.45, -0.9, 0.22, 2.4), 0x3f7fd0), tint(box(0.45, 0.45, 0.45, 0.9, 0.22, 2.4), 0xd04a3f));
  return at(merge(l), p, ry);
}
/* An old-town house: whitewashed, arches below, green shutters, a tiled roof. */
function oldHouse(p, ry, wall, lit) {
  const hip = cyl(0.8, 5.0, 1.8, 4, 0, 7.3).rotateY(Math.PI / 4).scale(1.3, 1, 0.8);
  const l = [tint(box(8.4, 6.2, 5.4, 0, 3.1), wall), tint(box(8.9, 0.35, 5.9, 0, 3.4), 0xd9d2c4), tint(box(8.9, 0.4, 5.9, 0, 6.3), 0xd9d2c4), tint(hip, 0x9c4632)];
  for (const x of [-2.8, 0, 2.8]) {
    l.push(tint(cyl(0.85, 0.85, 0.1, 14).rotateX(Math.PI / 2).translate(x, 2.0, 2.73), 0x2a1c2a), tint(box(1.7, 2.0, 0.1, x, 1.0, 2.74), 0x2a1c2a), tint(box(0.3, 2.0, 0.12, x - 1.05, 4.7, 2.75), 0x2f7a5c), tint(box(0.3, 2.0, 0.12, x + 1.05, 4.7, 2.75), 0x2f7a5c));
    lit.push(at(tint(box(1.5, 1.9, 0.08, x, 4.7, 2.73), 0xffc46a, x ? 1.05 : 1.7), p, ry));
  }
  return at(merge(l), p, ry);
}
const palm = () => {
  const l = [tint(cyl(0.16, 0.28, 5.4, 7, 0, 2.7), 0x6a5040)];
  for (let i = 0; i < 7; i++) l.push(tint(new THREE.ConeGeometry(0.42, 3.0, 4).scale(1, 1, 0.22).translate(0, 1.5, 0).rotateZ(-1.95).translate(0, 5.4, 0).rotateY(i * 0.898), 0x2f8a55));
  return merge(l);
};
const bush = () => merge([tint(cyl(0.2, 0.3, 2.0, 6, 0, 1.0), 0x5a4438), tint(new THREE.IcosahedronGeometry(1.5, 1).scale(1, 0.8, 1).translate(0, 2.8, 0), 0x25603f), tint(new THREE.IcosahedronGeometry(1.0, 1).translate(0.9, 2.3, 0.3), 0x2f7348)]);

/* Many copies of one shape; only the ones in front of the camera are drawn. */
function scatter(scene, geo, list, far) {
  const m = new THREE.InstancedMesh(geo, solidMat, list.length), M = new THREE.Matrix4(), q = new THREE.Quaternion();
  const mats = list.map((o) => M.compose(o.p, q.setFromAxisAngle(UP, o.ry), V(o.s, o.s, o.s)).toArray());
  m.frustumCulled = false; scene.add(m);
  mats.forEach((a, i) => m.instanceMatrix.array.set(a, i * 16));
  return {
    mesh: m,
    cull(pos, dir, cos, keep, reach) {
      let n = 0; const end = far * reach, take = Math.ceil(list.length * keep);
      for (let i = 0; i < take; i++) {
        const p = list[i].p, dx = p.x - pos.x, dy = p.y - pos.y, dz = p.z - pos.z, d = Math.hypot(dx, dy, dz);
        if (d > end || (d > 20 && (dx * dir.x + dy * dir.y + dz * dir.z) / d < cos - 0.12)) continue;
        m.instanceMatrix.array.set(mats[i], n++ * 16);
      }
      m.count = n; m.instanceMatrix.needsUpdate = true;
    },
  };
}

export function buildCity(scene, Q) {
  const R = rng(23), solid = [], shine = [], full = new THREE.Group(), groups = [];
  scene.add(full);
  const taken = []; // circles already built on: [x, z, radius]
  const free = (x, z, r, road = 17) => roadAt(x, z)[0] > road + r && alleyAt(x, z) > 5 + r && !taken.some(([a, b, c]) => Math.hypot(x - a, z - b) < c + r) && (x > -55 || Math.abs(z - CANAL_Z) > 6 + r); // the canal runs out to the west
  const claim = (x, z, r) => taken.push([x, z, r]);
  claim(MONUMENT.x, MONUMENT.z, 38); claim(FOUNTAIN.x, FOUNTAIN.z, 13);
  const sideStreet = (x, z, r) => Math.abs(z - 108) < 6 + r || Math.abs(x - 112) < 6 + r || Math.abs(x + 124) < 6 + r || Math.abs(z + 122) < 7 + r;

  /* Old town first, along the west side: it wants the spots next to the road. */
  {
    const lit = [], walls = [0xe8e0d0, 0xd8c8a8, 0xc9d6d0];
    let n = 0;
    for (let i = 0; i < N; i += 6) {
      const f = F[i], s = (i / N) * LEN; if (raised(s) || f.p.x > -38) continue;
      for (const sd of [-1, 1]) {
        const x = f.p.x + f.r.x * sd * 21.5, z = f.p.z + f.r.z * sd * 21.5;
        if (!free(x, z, 4.6, 16) || sideStreet(x, z, 3)) continue;
        claim(x, z, 4.6); const ry = Math.atan2(-f.r.x * sd, -f.r.z * sd); solid.push(oldHouse(spot(x, z), ry, walls[n++ % 3], lit));
      }
    }
    shine.push(...lit);
  }

  /* Start gate. */
  {
    const o = onTrack(START + 4), ry = heading(o.t);
    for (const sd of [-1, 1]) {
      const p = o.p.clone().addScaledVector(o.r, sd * 10.5);
      solid.push(at(merge([tint(box(1.3, 7.2, 1.3, 0, 3.6), 0x4a4668), tint(box(0.18, 6.6, 0.18, -0.75 * sd, 3.6, -0.66), 0xff5ab0, 2.2), tint(box(1.6, 0.4, 1.6, 0, 7.4), 0x8a82a8), tint(new THREE.SphereGeometry(0.42, 10, 8).translate(0, 8.0, 0), 0xffd070, 3.0)]), p, ry));
    }
    solid.push(at(tint(box(21, 0.3, 0.5, 0, 7.0), 0x4a4668), o.p, ry));
    const s = new THREE.Mesh(new THREE.PlaneGeometry(11.4, 2.2), new THREE.MeshBasicMaterial({ map: sign('GASSPOL · JAKARTA', '#1c1038', '#ffd98a', 640, 128), color: new THREE.Color(1.15, 1.15, 1.15) }));
    s.position.copy(o.p).addScaledVector(UP, 5.6).addScaledVector(o.t, -0.3); s.rotation.y = ry + Math.PI; scene.add(s);
  }

  /* Food stalls on the pavement, each with a sign. */
  {
    const cloths = [0x1f8f6a, 0xd0483a, 0xe8a52a, 0x3d6fb8];
    let n = 0;
    for (const [s, sd] of [[START + 22, 1], [START + 34, 1], [START + 62, -1], [path.nearestS(70, 8), -1], [path.nearestS(-54, -10), 1], [path.nearestS(-66, -13), 1], [path.nearestS(-90, 34), -1], [path.nearestS(-86, 52), -1], [path.nearestS(-80, 72), 1], [START - 34, -1], [START - 22, 1], [path.nearestS(84, 24), 1]]) {
      if (s > START - 56 && s < START + 68) continue; // the market street stands there (street.js)
      const o = onTrack(s, sd * 14), ry = Math.atan2(-o.r.x * sd, -o.r.z * sd), p = spot(o.p.x, o.p.z);
      if (roadAt(p.x, p.z)[0] < 12.5 || alleyAt(p.x, p.z) < 5.5 || Math.abs(p.z - CANAL_Z) < 8 && p.x < -55) continue;
      claim(p.x, p.z, 2.6); solid.push(stall(p, ry, cloths[n % 4]));
      const [text, bg, fg] = SIGNS[n % SIGNS.length], m = new THREE.Mesh(new THREE.PlaneGeometry(3.2, 0.8), new THREE.MeshBasicMaterial({ map: sign(text, bg, fg), color: new THREE.Color(1.2, 1.2, 1.2) }));
      m.position.set(p.x, GROUND + 3.4, p.z); m.rotation.y = ry; scene.add(m); n++;
    }
  }

  /* The jam on the side streets: Jakarta never sleeps. They creep forward a little. */
  const jam = (() => {
    const kinds = [car(0xd8dbe4), car(0x2b55c0), car(0xc0342c), car(0x1f8f6a, true), trike(0xf0761c), car(0x30303c)], lists = kinds.map(() => []);
    for (const [x0, z0, x1, z1] of [[-120, 105.5, 120, 105.5], [114.5, 100, 114.5, -118], [-121.5, -118, -121.5, 100], [116, -124.5, -116, -124.5]]) {
      const len = Math.hypot(x1 - x0, z1 - z0), dx = (x1 - x0) / len, dz = (z1 - z0) / len;
      for (let d = 3; d < len; d += 5.4 + R() * 2.6) { const x = x0 + dx * d, z = z0 + dz * d; if (roadAt(x, z)[0] < 19 || alleyAt(x, z) < 6) continue; lists[(R() * kinds.length) | 0].push({ p: spot(x, z), ry: Math.atan2(dx, dz), ph: R() * 6, dx, dz }); }
    }
    const M = new THREE.Matrix4(), q = new THREE.Quaternion(), one = V(1, 1, 1), p = V();
    const meshes = kinds.map((g, i) => { const m = new THREE.InstancedMesh(g, solidMat, lists[i].length); scene.add(m); return m; });
    const move = (t) => meshes.forEach((m, k) => { lists[k].forEach((o, i) => { const c = Math.max(0, Math.sin(t * 0.5 + o.ph)) * 0.9; p.set(o.p.x + o.dx * c, o.p.y, o.p.z + o.dz * c); m.setMatrixAt(i, M.compose(p, q.setFromAxisAngle(UP, o.ry), one)); }); m.instanceMatrix.needsUpdate = true; });
    move(0); meshes.forEach((m) => m.computeBoundingSphere()); return move;
  })();
  /* and a few three-wheelers parked by the stalls */
  for (const [x, z, ry] of [[-2, 103, 1.6], [20, 103, -1.5], [-100, 72, 0.7], [100, 60, 3.2], [68, -4, 2.2]]) if (roadAt(x, z)[0] > 16 && alleyAt(x, z) > 6) solid.push(at(trike(0xf0761c), spot(x, z), ry));

  /* The monument: a white needle on a wide bowl, with a golden flame. */
  {
    const p = spot(MONUMENT.x, MONUMENT.z);
    solid.push(at(merge([tint(box(20, 1.2, 20, 0, 0.6), 0x9a93a8), tint(box(15, 1.4, 15, 0, 1.9), 0xc8c1cc), tint(cyl(6.2, 2.4, 3.6, 4, 0, 4.4).rotateY(Math.PI / 4), 0xd8d2da), tint(cyl(0.9, 1.9, 27, 4, 0, 19.7).rotateY(Math.PI / 4), 0xf2eef4, 0.85), tint(box(3.4, 0.9, 3.4, 0, 33.6), 0xd8d2da)]), p));
    shine.push(at(merge([tint(new THREE.SphereGeometry(1.25, 10, 8).scale(1, 0.8, 1).translate(0, 35.0, 0), 0xffb020, 2.6), tint(new THREE.ConeGeometry(1.05, 3.4, 8).translate(0, 37.0, 0), 0xffc840, 3.0), tint(new THREE.ConeGeometry(0.55, 2.2, 6).translate(0.55, 36.3, 0.2), 0xff8a18, 2.6)]), p));
    for (let a = 0; a < 4; a++) for (const d of [-8.5, 0, 8.5]) { const c = Math.cos(a * 1.5708), s = Math.sin(a * 1.5708); shine.push(tint(box(0.6, 0.25, 0.6, p.x + c * 10.6 - s * d, GROUND + 0.3, p.z + s * 10.6 + c * d), [0xff6aa8, 0x6ad0ff, 0x7dffb0][(a + (d > 0 ? 1 : d < 0 ? 2 : 0)) % 3], 2.0)); }
  }

  /* The fountain inside the first corner, with water jets. */
  const fountain = (() => {
    const p = spot(FOUNTAIN.x, FOUNTAIN.z);
    solid.push(at(merge([tint(new THREE.TorusGeometry(9, 0.55, 8, 40).rotateX(Math.PI / 2).translate(0, 0.5, 0), 0xc8c1cc), tint(cyl(1.3, 1.9, 3.2, 10, 0, 1.6), 0xd8d2da), tint(cyl(2.6, 1.2, 0.6, 16, 0, 3.4), 0xc8c1cc)]), p));
    shine.push(at(merge([tint(cyl(8.6, 8.6, 0.12, 40, 0, 0.3), 0x1a86c0, 1.0), tint(cyl(2.4, 2.4, 0.1, 16, 0, 3.72), 0x5ad8ff, 1.4)]), p));
    const drops = [], n = 14 * 22;
    for (let j = 0; j < 14; j++) for (let k = 0; k < 22; k++) drops.push({ a: (j / 14) * 6.283, k: k / 22, inner: j % 2 });
    const m = new THREE.InstancedMesh(new THREE.OctahedronGeometry(0.16), new THREE.MeshBasicMaterial({ color: new THREE.Color(0.9, 1.8, 2.4), transparent: true, opacity: 0.85, depthWrite: false }), n), M = new THREE.Matrix4();
    const move = (t) => { drops.forEach((d, i) => { const u = (d.k + t * 0.55) % 1, r = d.inner ? 0.4 + u * 3.2 : 7.6 - u * 5.2, y = d.inner ? 3.7 + Math.sin(u * Math.PI) * 3.6 - u * 3 : 0.5 + Math.sin(u * Math.PI) * 3.4; M.makeScale(1, 1.8, 1).setPosition(p.x + Math.cos(d.a) * r, p.y + y, p.z + Math.sin(d.a) * r); m.setMatrixAt(i, M); }); m.instanceMatrix.needsUpdate = true; };
    move(0); m.computeBoundingSphere(); full.add(m); return move;
  })();

  /* Towers: glass offices along the boulevard, then lower blocks filling the city. */
  const towers = [[], []];
  {
    const put = (w, h, d, x, z, ry) => {
      const kind = R() < 0.5 ? 0 : 1; claim(x, z, Math.hypot(w, d) * 0.5);
      towers[kind].push(tower(w, h, d, spot(x, z), ry, SHADES[(R() * 4) | 0], R));
      if (h > 26) { const c = [0xff4a6a, 0x4ad8ff, 0xffc840, 0x9a7aff][(R() * 4) | 0]; shine.push(at(merge([tint(box(w + 0.3, 0.5, d + 0.3, 0, h + 0.1), c, 1.7), tint(cyl(0.08, 0.08, 4, 5, 0, h + 2.2), 0x666080, 0.8), tint(box(0.35, 0.35, 0.35, 0, h + 4.3), 0xff2a2a, 3.0)]), spot(x, z), ry)); }
      else solid.push(at(merge([tint(box(w * 0.4, 1.2, d * 0.35, w * 0.15, h + 0.6, 0), 0x45415e), tint(cyl(0.9, 0.9, 1.5, 8, -w * 0.25, h + 0.75, d * 0.2), 0x3a6a8a)]), spot(x, z), ry));
    };
    for (const [x, z, h] of [[-58, 122, 34], [-34, 124, 52], [-8, 123, 40], [20, 126, 62], [48, 123, 46], [74, 124, 30], [98, 122, 44], [130, 74, 38], [132, 40, 56], [130, 8, 34], [-86, 123, 28], [-108, 121, 36]]) put(13 + R() * 6, h, 11 + R() * 4, x, z, 0);
    for (let i = 0; i < 3000 && towers[0].length + towers[1].length < 130; i++) {
      const x = -165 + R() * 330, z = -165 + R() * 330, w = 7 + R() * 9, d = 7 + R() * 8, r = Math.hypot(w, d) * 0.5;
      if (!free(x, z, r) || sideStreet(x, z, r)) continue;
      const near = roadAt(x, z)[0]; put(w, near < 36 ? 5 + R() * 9 : 9 + R() * R() * 36, d, x, z, (R() * 3 | 0) * 0.04 - 0.04);
    }
    // the skyline far away
    for (let i = 0; i < 90; i++) { const a = (i / 90) * 6.283 + R() * 0.05, r = 215 + R() * 110, w = 12 + R() * 18; towers[i % 2].push(tower(w, 18 + R() * R() * 80, w * 0.8, spot(Math.cos(a) * r, Math.sin(a) * r), -a, SHADES[i % 4], R)); }
  }
  const glass = [['#232a4a', ['#ffd48a', '#ffe9c0', '#ffb45e'], 0.36, 41], ['#1b2e48', ['#a8e4ff', '#e8f6ff', '#7fc8ff'], 0.3, 57]].map(([a, b, c, d]) => new THREE.MeshBasicMaterial({ map: windowPicture(a, b, c, d), vertexColors: true }));
  towers.forEach((l, i) => sectors(scene, l, glass[i], 110));

  /* Big advertising boards, lit from inside. */
  for (const [x, z, ry, text, bg, fg] of [[28, 103, Math.PI, 'TEH MANIS CAP BINTANG TUJUH', '#0b3b2a', '#c8ffd8'], [106, 24, -1.6, 'SABUN WANGI MELATI', '#3b0b3a', '#ffd0f0'], [-30, 101, Math.PI, 'SANDAL JEPIT JUARA', '#0b1e4a', '#ffe27a'], [20, -108, 0, 'BAN BALAP SI KANCIL', '#4a1208', '#fff0d0']]) {
    if (roadAt(x, z)[0] < 12) continue;
    const m = new THREE.Mesh(new THREE.PlaneGeometry(14, 4), new THREE.MeshBasicMaterial({ map: sign(text, bg, fg, 896, 256), color: new THREE.Color(1.1, 1.1, 1.1) })); m.position.set(x, GROUND + 9, z); m.rotation.y = ry; scene.add(m);
    solid.push(at(merge([tint(box(0.4, 7, 0.4, -5, 3.5, -0.3), 0x4a4668), tint(box(0.4, 7, 0.4, 5, 3.5, -0.3), 0x4a4668), tint(box(14.4, 4.4, 0.3, 0, 9, -0.22), 0x2a2744)]), spot(x, z), ry));
  }

  /* Street lamps, with a pool of light on the road under each. */
  const lamps = [], pools = [];
  {
    const step = LEN / Math.round(LEN / 17);
    for (let i = 0; i * step < LEN - 1; i++) {
      const s = i * step + 6, sd = i % 2 ? -1 : 1, up = raised(s), o = onTrack(s, sd * (up ? 6.35 : 7.6)), ry = Math.atan2(-o.r.x * sd, -o.r.z * sd);
      const foot = o.p.clone(); if (!up) foot.y = GROUND;
      if (alleyAt(foot.x, foot.z) < 5) continue; // not in the mouth of an alley
      solid.push(at(merge([tint(cyl(0.09, 0.16, 6.2, 6, 0, 3.1), 0x6a6488), tint(box(0.12, 0.12, 1.9, 0, 6.15, 0.9), 0x6a6488)]), foot, ry));
      const head = foot.clone().addScaledVector(o.r, -sd * 1.75); head.y += 6.0;
      shine.push(at(tint(box(0.42, 0.16, 0.7), 0xffc878, 3.4), head, ry));
      const q = onTrack(s, sd * 3.2, 0.05); pools.push({ p: q.p.clone(), head, color: i % 5 === 2 ? [0.35, 0.75, 1.0] : [1.0, 0.62, 0.26] });
      lamps.push({ p: head, c: pools[pools.length - 1].color });
    }
    const soft = picture(64, 64, (g) => { const gr = g.createRadialGradient(32, 32, 2, 32, 32, 31); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.5, 'rgba(255,255,255,.4)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, 64, 64); });
    const m = new THREE.InstancedMesh(new THREE.PlaneGeometry(9, 9).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: soft, transparent: true, opacity: 0.3, depthWrite: false, blending: THREE.AdditiveBlending, polygonOffset: true, polygonOffsetFactor: -3 }), pools.length), M = new THREE.Matrix4(), c = new THREE.Color(), o = {};
    pools.forEach((l, i) => { onTrack(path.nearestS(l.p.x, l.p.z), 0, 0, o); M.makeBasis(o.r.clone().negate(), o.u, o.t).setPosition(l.p); m.setMatrixAt(i, M); m.setColorAt(i, c.setRGB(...l.color)); });
    m.computeBoundingSphere(); m.renderOrder = 1; scene.add(m);
  }

  /* Trees: palms in the park and along the boulevard, shady trees between the buildings. */
  {
    const lists = [[], []];
    for (let a = 0; a < 22; a++) { const t = (a / 22) * 6.283 + 0.07, x = MONUMENT.x + Math.cos(t) * 33, z = MONUMENT.z + Math.sin(t) * 33; if (roadAt(x, z)[0] > 11) lists[0].push({ p: spot(x, z), ry: R() * 6, s: 0.9 + R() * 0.3 }); }
    for (let s = START - 44; s < START + 66; s += 11) for (const sd of [-1, 1]) { const o = onTrack(s, sd * 14); if (free(o.p.x, o.p.z, 0.5, 12)) lists[0].push({ p: spot(o.p.x, o.p.z), ry: R() * 6, s: 1 }); }
    for (let i = 0, n = 0; i < 2500 && n < Q.trees * 0.55; i++) {
      const park = i % 3 === 0, a = R() * 6.283, x = park ? MONUMENT.x + Math.cos(a) * (15 + R() * 22) : -150 + R() * 300, z = park ? MONUMENT.z + Math.sin(a) * (15 + R() * 22) : -150 + R() * 300;
      if (park ? roadAt(x, z)[0] < 13 || alleyAt(x, z) < 6 : !free(x, z, 1.6, 12) || sideStreet(x, z, 1.5)) continue;
      lists[R() < 0.25 ? 0 : 1].push({ p: spot(x, z), ry: R() * 6, s: 0.7 + R() * 0.6 }); n++;
    }
    [palm(), bush()].forEach((g, i) => { if (lists[i].length) groups.push(scatter(scene, g, lists[i], 230)); });
  }

  /* Onlookers near the start, hopping. */
  const crowd = (() => {
    const person = merge([tint(cyl(0.22, 0.34, 0.8, 8, 0, 0.75), 0xffffff), tint(new THREE.SphereGeometry(0.27, 10, 8).translate(0, 1.4, 0), 0xd29a70, 1.0), tint(box(0.14, 0.4, 0.14, -0.13, 0.2), 0x2c2a3a), tint(box(0.14, 0.4, 0.14, 0.13, 0.2), 0x2c2a3a)]);
    const shirts = [0xd4502f, 0x2f8f8a, 0xe8a52a, 0x7a3f8a, 0x3d6fb8, 0xf0e0c2], list = [];
    for (let i = 0; i < Q.crowd * 3 && list.length < Q.crowd; i++) {
      const s = START - 30 + R() * 66, sd = R() > 0.4 ? 1 : -1, o = onTrack(s, sd * (11.5 + R() * 2)); if (alleyAt(o.p.x, o.p.z) < 5 || list.some((q) => Math.hypot(q.p.x - o.p.x, q.p.z - o.p.z) < 1) || taken.some(([a, b, c]) => c < 3 && Math.hypot(o.p.x - a, o.p.z - b) < c)) continue;
      list.push({ p: spot(o.p.x, o.p.z), ry: Math.atan2(-o.r.x * sd, -o.r.z * sd), s: 0.9 + R() * 0.35, ph: R() * 6, c: new THREE.Color(shirts[(R() * 6) | 0]) });
    }
    const m = new THREE.InstancedMesh(person, solidMat, list.length), M = new THREE.Matrix4(), q = new THREE.Quaternion(), p = V(), white = new THREE.Color(1, 1, 1);
    list.forEach((o, i) => { m.setColorAt(i, o.c.clone().lerp(white, 0.3)); });
    const move = (t) => { list.forEach((o, i) => { p.copy(o.p); p.y += Math.max(0, Math.sin(t * 5 + o.ph)) * 0.22; m.setMatrixAt(i, M.compose(p, q.setFromAxisAngle(UP, o.ry), V(o.s, o.s, o.s))); }); m.instanceMatrix.needsUpdate = true; };
    move(0); m.computeBoundingSphere(); scene.add(m); return move;
  })();

  /* A commuter train on its viaduct behind the flyover. */
  const train = (() => {
    const Z = -134, Y = 14, deck = [tint(box(440, 1.1, 5, 0, Y - 0.6, Z), 0x565170)];
    for (let x = -210; x <= 210; x += 21) deck.push(tint(box(1.6, Y - 1.1 - GROUND, 2.2, x, (Y - 1.1 + GROUND) / 2, Z), 0x47435e));
    sectors(scene, deck, solidMat);
    const cars = [];
    for (let i = 0; i < 4; i++) { const x = i * 11.4; cars.push(tint(box(10.8, 2.6, 2.8, x, 1.5, 0), 0xdfe3ee), tint(box(10.9, 0.34, 2.85, x, 0.8, 0), 0xe0483c, 1.2)); for (let k = -3.9; k <= 4; k += 1.95) cars.push(tint(box(1.3, 0.9, 2.86, x + k, 1.95, 0), 0xffe6b0, 1.8)); }
    const m = new THREE.Mesh(merge(cars), solidMat); m.position.set(0, Y, Z); scene.add(m);
    const move = (t) => { m.position.x = ((t * 22) % 560) - 300; };
    move(3); return move;
  })();

  sectors(scene, solid, solidMat);
  sectors(scene, shine, glowMat, 120);

  /* The nearest street lamps light the karts as they pass (full look only). */
  const focus = (at_, L) => {
    if (!L.lamps) return;
    const n = Math.min(NL, L.lamps), near = lamps.map((l) => ({ l, d: l.p.distanceTo(at_) })).sort((a, b) => a.d - b.d), cut = near[n]?.d ?? 60;
    for (let i = 0; i < n; i++) { const { l, d } = near[i], w = Math.min(1, Math.max(0, (cut - d) / (cut * 0.28))); U.uLP.value[i].set(l.p.x, l.p.y - 1.5, l.p.z, w); U.uLC.value[i].set(l.c[0] * 1.1, l.c[1] * 1.1, l.c[2] * 1.1); }
  };

  return { groups, full, focus, update: (t) => { jam(t); fountain(t); crowd(t); train(t); } };
}
