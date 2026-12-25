// The beach street along the start straight: paving, shop houses with painted signs, lamps with strings
// of bulbs, the sea wall and what stands on the sand. Everything is original and made here from boxes and
// a few round shapes, merged so a whole stretch of street is one draw.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { rng } from '../../common.js';
import { TOWN } from './track.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), C = (h) => new THREE.Color(h);
const PASTEL = ['#3fb3ad', '#ef7a62', '#f2b33d', '#7fb8e8', '#f3e3c3', '#e58aa6', '#8fc46a', '#c88a5a'];
const ROOF = ['#b9523a', '#a8452f', '#8d5a46', '#c56a40'];
const SIGNS = [
  ['ES KELAPA MUDA', '#f3ead2', '#0f7a6d'], ['WARUNG BAHARI', '#c93a2b', '#ffe9b0'], ['SEWA PAPAN', '#1d4f8c', '#fff6dd'], ['GORENGAN HANGAT', '#f2b33d', '#6a1f12'],
  ['BAKSO OMBAK', '#fff0d2', '#c93a2b'], ['KOPI SENJA', '#402a24', '#ffc766'], ['LAYANG JAYA', '#e8607f', '#fff3e2'], ['IKAN BAKAR', '#20343f', '#ff9c4a'],
  ['TOKO SANDAL', '#8fc46a', '#173a1e'], ['ES CAMPUR', '#7fb8e8', '#7c1f3a'], ['OLEH-OLEH PANTAI', '#f7d9c4', '#8c3b22'], ['BENGKEL KART', '#2b2d36', '#ffd23f'],
];

/* One picture with every sign on it: two columns of six. */
function signSheet() {
  const c = document.createElement('canvas'); c.width = 1024; c.height = 768; const g = c.getContext('2d');
  SIGNS.forEach(([text, back, ink], i) => {
    const x = (i % 2) * 512, y = Math.floor(i / 2) * 128;
    g.fillStyle = back; g.fillRect(x, y, 512, 128); g.strokeStyle = ink; g.lineWidth = 6; g.strokeRect(x + 12, y + 12, 488, 104);
    let size = 66; g.textAlign = 'center'; g.textBaseline = 'middle';
    do { g.font = `${size}px "Lilita One","Arial Black",sans-serif`; size -= 3; } while (g.measureText(text).width > 450);
    g.fillStyle = ink; g.fillText(text, x + 256, y + 68);
  });
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}

/* Paving slabs and boards, one small repeating picture each. */
function tiles(draw) {
  const c = document.createElement('canvas'); c.width = c.height = 256; draw(c.getContext('2d'), rng(5));
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; return t;
}
const slabs = (g, R) => {
  g.fillStyle = '#8d7a6c'; g.fillRect(0, 0, 256, 256);
  for (let r = 0; r < 4; r++) for (let k = -1; k < 4; k++) { const x = k * 72 + (r % 2) * 36, v = R(); g.fillStyle = `hsl(${22 + v * 14},${28 + R() * 14}%,${62 + R() * 12}%)`; g.fillRect(x + 3, r * 64 + 3, 66, 58); }
};
const boards = (g, R) => {
  g.fillStyle = '#4a3020'; g.fillRect(0, 0, 256, 256);
  for (let r = 0; r < 8; r++) { g.fillStyle = `hsl(${24 + R() * 10},${38 + R() * 14}%,${36 + R() * 12}%)`; g.fillRect(0, r * 32 + 2, 256, 28); g.fillStyle = 'rgba(30,16,8,.35)'; for (let k = 0; k < 7; k++) g.fillRect(R() * 256, r * 32 + 4 + R() * 24, 14 + R() * 44, 1.5); g.fillRect(R() * 256, r * 32, 3, 32); }
};

export function buildTown({ scene, road, L, start, ground, sunWall }) {
  const R = rng(41), pick = (a) => a[(R() * a.length) | 0];
  const blocked = [], palms = [];
  const solid = [new Map(), new Map()], signs = [], glow = []; // solid[0] = inland, solid[1] = sea side; keyed by 40 m of street
  const rel = (s) => s - start;

  /* A spot on the street: `off` metres past the start line, `lat` metres right of the road's middle. */
  const frame = (off, lat) => {
    const f = road.at(start + off), side = Math.sign(lat);
    const p = V(f.p.x + f.r.x * lat, f.p.y - 0.06, f.p.z + f.r.z * lat);
    const z = f.r.clone().multiplyScalar(-side), y = V(0, 1, 0), x = y.clone().cross(z).normalize();
    const m = new THREE.Matrix4().makeBasis(x, y, z).setPosition(p);
    return { p, m, off, lat, side };
  };
  const keep = (off, lat, r) => { const p = road.point(start + off, lat, 0); blocked.push([p.x, p.z, r]); };

  /* One part of a thing: a shape in its own local space, coloured, moved there, then into the street's frame.
     +z of the local space faces the road. */
  const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), ONE = V(1, 1, 1);
  function part(at, geo, color, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, scale = ONE) {
    let g = geo.index ? geo.toNonIndexed() : geo.clone(); g.deleteAttribute('uv');
    const n = g.attributes.position.count, col = new Float32Array(n * 3), c = typeof color === 'function' ? null : C(color);
    for (let i = 0; i < n; i++) { const k = c || C(color(i, g)); col[i * 3] = k.r; col[i * 3 + 1] = k.g; col[i * 3 + 2] = k.b; }
    g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    g.applyMatrix4(M.compose(V(x, y, z), Q.setFromEuler(E.set(rx, ry, rz)), scale)).applyMatrix4(at.m);
    const map = solid[at.side > 0 ? 1 : 0], key = Math.floor((at.off + 200) / 40);
    if (!map.has(key)) map.set(key, []); map.get(key).push(g);
  }
  const box = new THREE.BoxGeometry(1, 1, 1), cyl = new THREE.CylinderGeometry(1, 1, 1, 8), cone = new THREE.ConeGeometry(1, 1, 10), pyramid = new THREE.ConeGeometry(1, 1, 4), ball = new THREE.IcosahedronGeometry(1, 1), leaf = new THREE.IcosahedronGeometry(1, 0), egg = new THREE.SphereGeometry(1, 14, 10);
  const B = (at, w, h, d, color, x, y, z, rx, ry, rz) => part(at, box, color, x, y, z, rx, ry, rz, V(w, h, d));
  const K = (at, r, h, color, x, y, z, rx, ry, rz) => part(at, cyl, color, x, y, z, rx, ry, rz, V(r, h, r));
  const S = (at, geo, sx, sy, sz, color, x, y, z, rx, ry, rz) => part(at, geo, color, x, y, z, rx, ry, rz, V(sx, sy, sz));

  /* A sign from the sheet, w wide, facing local +z (or turned by ry). */
  function sign(at, i, w, x, y, z, ry = 0) {
    const g = new THREE.PlaneGeometry(w, w / 4), uv = g.attributes.uv, col = i % 2, row = Math.floor(i / 2);
    for (let k = 0; k < uv.count; k++) uv.setXY(k, (col + uv.getX(k)) / 2, 1 - (row + 1 - uv.getY(k)) / 6);
    g.applyMatrix4(M.compose(V(x, y, z), Q.setFromEuler(E.set(0, ry, 0)), ONE)).applyMatrix4(at.m); signs.push(g);
  }
  function bulb(p, r = 0.085) { const g = new THREE.OctahedronGeometry(r); g.translate(p.x, p.y, p.z); g.deleteAttribute('uv'); glow.push(g); }

  /* ---- shop house: body, roof, striped awning, door, windows with flower boxes, sign ---- */
  function shop(at, w, i) {
    const two = R() < 0.62, h = two ? 6.4 + R() * 0.8 : 4.3 + R() * 0.5, d = 4.6, wall = pick(PASTEL), trim = '#fff1d6', roof = pick(ROOF), a1 = pick(['#e4472b', '#18a8a6', '#f2a51f', '#3f7fe0', '#d8487a']);
    B(at, w, h, d, wall, 0, h / 2, -d / 2);
    B(at, w + 0.1, 0.55, d + 0.1, '#7b6456', 0, 0.27, -d / 2); // plinth
    B(at, 0.22, h, 0.22, trim, -w / 2 + 0.05, h / 2, 0.02); B(at, 0.22, h, 0.22, trim, w / 2 - 0.05, h / 2, 0.02);
    B(at, w + 0.3, 0.22, 0.5, trim, 0, h - 0.05, 0.02);
    if (R() < 0.55) { // tiled roof that leans to the street
      B(at, w + 0.5, 0.16, 3.0, roof, 0, h + 0.55, -0.9, 0.42); B(at, w + 0.5, 0.16, 3.0, roof, 0, h + 0.55, -3.4, -0.42);
      for (let x = -w / 2; x <= w / 2; x += 0.62) B(at, 0.09, 0.1, 3.02, '#8a3a28', x, h + 0.64, -0.9, 0.42);
    } else { // flat roof with a raised front
      B(at, w, 0.9, 0.3, wall, 0, h + 0.4, -0.1); B(at, w + 0.25, 0.16, 0.45, trim, 0, h + 0.9, -0.1);
      K(at, 0.55, 0.9, '#8fb2bd', w * 0.24, h + 0.55, -2.8); B(at, 1.1, 0.6, 0.8, '#d9d3c4', -w * 0.2, h + 0.3, -2.2);
    }
    // the end walls and the back are seen from down the road too
    for (const s of [-1, 1]) for (const y of two ? [2.0, 4.9] : [2.2]) for (const z of [-1.35, -3.25]) { B(at, 0.08, 1.3, 1.15, trim, s * (w / 2 + 0.02), y, z); B(at, 0.06, 1.08, 0.93, '#2f4a68', s * (w / 2 + 0.06), y, z); }
    for (let x = -w / 2 + 1.4; x <= w / 2 - 1.2; x += 2.2) { B(at, 1.15, 1.3, 0.08, trim, x, 2.3, -d - 0.02); B(at, 0.93, 1.08, 0.06, '#2f4a68', x, 2.3, -d - 0.06); }
    // ground floor: wide opening with a counter, door at one side
    const door = (R() < 0.5 ? -1 : 1) * (w / 2 - 1.0);
    B(at, 1.15, 2.35, 0.08, '#5a3424', door, 1.18, 0.03); B(at, 0.95, 0.75, 0.06, '#f7c46a', door, 1.82, 0.07);
    const ow = w - 2.7, ox = -Math.sign(door) * 1.0;
    B(at, ow, 1.7, 0.06, '#33242a', ox, 1.75, 0.03); B(at, ow + 0.2, 0.16, 0.5, '#a5673f', ox, 0.95, 0.25); B(at, ow, 0.7, 0.3, pick(PASTEL), ox, 0.55, 0.16);
    for (let k = 0; k < 7; k++) S(at, leaf, 0.14, 0.14, 0.14, pick(['#e4472b', '#ffc02e', '#8fc46a', '#f3e3c3', '#e8607f']), ox - ow / 2 + 0.35 + R() * (ow - 0.7), 1.16, 0.3);
    B(at, ow - 0.4, 0.1, 0.1, '#ffd98a', ox, 2.45, 0.1); // warm light inside
    // awning in stripes, leaning out over the walk
    const n = Math.round(w / 0.62);
    for (let k = 0; k < n; k++) { const x = -w / 2 + (k + 0.5) * (w / n), c = k % 2 ? a1 : trim; B(at, w / n, 0.07, 1.45, c, x, 2.82, 0.66, 0.36); B(at, w / n, 0.24, 0.05, c, x, 2.45, 1.33); }
    sign(at, i % SIGNS.length, Math.min(w - 0.7, 5.2), 0, 3.5 + (two ? 0 : 0.05), 0.1);
    if (two) for (const x of [-w / 4, w / 4]) {
      B(at, 1.5, 1.45, 0.08, trim, x, 5.0, 0.03); B(at, 1.26, 1.22, 0.06, '#2f4a68', x, 5.0, 0.08); B(at, 0.08, 1.22, 0.05, trim, x, 5.0, 0.12);
      for (const s of [-1, 1]) B(at, 0.36, 1.45, 0.07, a1, x + s * 0.98, 5.0, 0.07);
      B(at, 1.55, 0.26, 0.32, '#9a5a34', x, 4.16, 0.2);
      for (let k = 0; k < 6; k++) S(at, leaf, 0.17, 0.15, 0.17, k % 2 ? '#3f9a44' : pick(['#ff4f7b', '#ffb52e', '#ff6a45']), x - 0.6 + k * 0.24, 4.38, 0.24);
    }
  }

  /* ---- things on the walk ---- */
  function planter(at, w = 1.8) {
    B(at, w, 0.55, 0.62, '#c9b08f', 0, 0.3, 0); B(at, w + 0.1, 0.1, 0.72, '#e8d8b8', 0, 0.6, 0);
    const flower = pick(['#ff4f7b', '#ff6a45', '#e94fa0', '#ffb52e']);
    for (let k = 0; k < 9; k++) S(at, leaf, 0.24 + R() * 0.14, 0.22 + R() * 0.14, 0.24, k % 3 ? flower : '#2f8a45', -w / 2 + 0.2 + R() * (w - 0.4), 0.78 + R() * 0.22, (R() - 0.5) * 0.3, R(), R() * 6, R());
  }
  function table(at) {
    const c = pick(['#e4472b', '#18a8a6', '#f2a51f', '#3f7fe0']);
    K(at, 0.045, 2.3, '#e8e0d0', 0, 1.15, 0); K(at, 0.55, 0.06, '#c88a5a', 0, 0.78, 0);
    part(at, cone, (i, g) => (Math.floor(((Math.atan2(g.attributes.position.getZ(i - (i % 3) + 1) + g.attributes.position.getZ(i - (i % 3) + 2), g.attributes.position.getX(i - (i % 3) + 1) + g.attributes.position.getX(i - (i % 3) + 2)) + 3.15) / 6.2832) * 10) % 2 ? c : '#fff1d6'), 0, 2.45, 0, 0, 0, 0, V(1.2, 0.55, 1.2));
    for (const s of [-1, 1]) { K(at, 0.22, 0.08, c, s * 0.85, 0.48, 0.1); K(at, 0.04, 0.46, '#5a5048', s * 0.85, 0.23, 0.1); }
  }
  function boardsRack(at, n = 3) {
    B(at, n * 0.7 + 0.3, 0.1, 0.12, '#7a4a2c', 0, 1.15, -0.2); for (const s of [-1, 1]) K(at, 0.07, 1.2, '#7a4a2c', s * (n * 0.35 + 0.1), 0.6, -0.2);
    for (let k = 0; k < n; k++) {
      const x = (k - (n - 1) / 2) * 0.7, c = pick(['#e4472b', '#1d6fb8', '#f2b33d', '#18a8a6', '#d8487a', '#fff1d6']), lean = (R() - 0.5) * 0.12;
      S(at, egg, 0.3, 1.25, 0.07, c, x, 1.2, 0, -0.12, 0, lean); S(at, egg, 0.06, 1.15, 0.075, c === '#fff1d6' ? '#e4472b' : '#fff1d6', x, 1.2, 0.008, -0.12, 0, lean);
    }
  }
  function lamp(at) {
    K(at, 0.09, 4.6, '#31414a', 0, 2.3, 0); K(at, 0.2, 0.3, '#31414a', 0, 0.15, 0);
    B(at, 0.1, 0.1, 1.0, '#31414a', 0, 4.55, 0.45); S(at, pyramid, 0.34, 0.26, 0.34, '#2f7d70', 0, 4.55, 0.92, 0, Math.PI / 4);
    bulb(V(0, 4.36, 0.92).applyMatrix4(at.m), 0.13);
  }
  function bench(at) {
    B(at, 1.9, 0.12, 0.55, '#a86a3e', 0, 0.55, 0); B(at, 1.9, 0.45, 0.1, '#a86a3e', 0, 0.95, -0.28, -0.15);
    for (const s of [-1, 1]) B(at, 0.12, 0.55, 0.5, '#31414a', s * 0.8, 0.27, 0);
  }
  function crate(at) {
    B(at, 1.1, 0.55, 0.8, '#b07a44', 0, 0.28, 0); for (let k = 0; k < 6; k++) S(at, egg, 0.19, 0.2, 0.19, k % 2 ? '#7fae3f' : '#a9c45a', -0.36 + (k % 3) * 0.36, 0.68 + (k > 2 ? 0.05 : 0), (k > 2 ? 0.18 : -0.16));
  }
  function umbrella(at, y) {
    const c = pick(['#e4472b', '#18a8a6', '#f2a51f', '#3f7fe0', '#d8487a']);
    K(at, 0.05, 2.4, '#e8e0d0', 0, y + 1.2, 0, 0, 0, 0.08);
    part(at, cone, (i, g) => (Math.floor(((Math.atan2(g.attributes.position.getZ(i - (i % 3) + 1) + g.attributes.position.getZ(i - (i % 3) + 2), g.attributes.position.getX(i - (i % 3) + 1) + g.attributes.position.getX(i - (i % 3) + 2)) + 3.15) / 6.2832) * 10) % 2 ? c : '#fff1d6'), -0.1, y + 2.5, 0, 0, 0, 0.08, V(1.7, 0.6, 1.7));
    B(at, 0.8, 0.06, 1.9, pick(['#e4472b', '#18a8a6', '#f2a51f']), 1.3, y + 0.14, 0.2, 0, R() * 0.5);
  }
  function tower(at, y) {
    for (const x of [-1, 1]) for (const z of [-1, 1]) K(at, 0.11, 3.0, '#d9b37a', x * 1.05, y + 1.4, z * 1.05, -z * 0.08, 0, x * 0.08);
    B(at, 3.0, 0.2, 3.0, '#a86a3e', 0, y + 2.9, 0);
    B(at, 2.2, 1.5, 2.0, '#fff1d6', 0, y + 3.75, -0.3); B(at, 1.4, 0.7, 0.06, '#2f4a68', 0, y + 3.9, 0.73);
    for (const x of [-1.45, -0.7, 0, 0.7, 1.45]) B(at, 0.08, 0.7, 0.08, '#e4472b', x, y + 3.35, 1.45); B(at, 3.0, 0.1, 0.1, '#e4472b', 0, y + 3.72, 1.45);
    S(at, pyramid, 2.2, 1.0, 2.0, '#e4472b', 0, y + 5.0, -0.3, 0, Math.PI / 4);
    K(at, 0.04, 1.6, '#31414a', 0.9, y + 5.9, -0.3); B(at, 0.8, 0.45, 0.04, '#ff5a3c', 1.3, y + 6.45, -0.3);
    for (let k = 0; k < 7; k++) B(at, 0.7, 0.08, 0.24, '#d9b37a', 0, y + 0.3 + k * 0.4, 2.7 - k * 0.2);
  }

  /* ---- lay the street ---- */
  const FACE = 11.2; // shop fronts, metres from the middle of the road
  let off = TOWN[0] + 2, n = 0;
  while (off < TOWN[1] - 6) {
    const w = 6.6 + R() * 2.2, mid = off + w / 2, at = frame(mid, -FACE);
    // skip a lot where the bend would push a house into the road
    if (ground.road(at.p.x, at.p.z) > 9.4) {
      shop(at, w, n++); for (let k = -1; k <= 1; k++) keep(mid + k * w * 0.36, -13.2, 3.4);
      // what stands in front of this house
      const front = frame(mid + (R() - 0.5) * 2, -9.6), what = R();
      if (what < 0.42) table(front); else if (what < 0.62) boardsRack(frame(mid - w * 0.22, -10.4), 3); else if (what < 0.8) crate(frame(mid - w * 0.2, -10.2)); else bench(frame(mid, -10.4));
      if (R() < 0.5) planter(frame(mid + w * 0.3, -10.5), 1.3);
    }
    off += w + (R() < 0.22 ? 2.6 : 0.25);
    if (off % 1 < 0.22) palms.push(frame(off - 1.1, -12).p);
  }
  for (let o = TOWN[0] + 4; o < TOWN[1] - 4; o += 7.4) { planter(frame(o, -7.55), 1.9); keep(o, -8, 2.6); keep(o + 3.7, -8.6, 2.6); }
  for (let o = TOWN[0] + 9; o < TOWN[1] - 4; o += 22) palms.push(frame(o, -8.3).p);

  // lamps on the walk, and strings of bulbs from one to the next
  let last = null;
  for (let o = TOWN[0] + 6; o < TOWN[1]; o += 14.8) {
    const at = frame(o, -7.4); lamp(at);
    const top = V(0, 4.45, 0).applyMatrix4(at.m);
    if (last) { const pts = []; for (let i = 0; i <= 14; i++) { const u = i / 14, p = last.clone().lerp(top, u); p.y -= 0.75 * 4 * u * (1 - u); pts.push(p); if (i && i < 14) bulb(p.clone().add(V(0, -0.1, 0))); } const g = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 16, 0.018, 4).toNonIndexed(); g.deleteAttribute('uv'); const col = new Float32Array(g.attributes.position.count * 3).fill(0.05); g.setAttribute('color', new THREE.BufferAttribute(col, 3)); const key = Math.floor((o + 200) / 40); if (!solid[0].has(key)) solid[0].set(key, []); solid[0].get(key).push(g); }
    last = top;
  }

  // sea side: wall, racks of boards, benches, lamps; umbrellas and the watch tower on the sand
  for (let o = TOWN[0]; o < TOWN[1]; o += 2.5) {
    const at = frame(o + 1.25, 9.7), gap = Math.floor((o + 200) / 2.5) % 11 === 0;
    keep(o, 9, 2.4);
    if (gap) continue;
    B(at, 2.54, 1.5, 0.55, R() < 0.5 ? '#d9c3a5' : '#cbb296', 0, -0.05, 0); B(at, 2.56, 0.16, 0.78, '#f0e2c4', 0, 0.76, 0);
    if (R() < 0.35) B(at, 0.7 + R(), 0.3, 0.05, '#a98e74', R() - 0.5, 0.1, 0.29);
  }
  for (const o of [-70, -38, -6, 26, 54, 82]) boardsRack(frame(o, 8.75), 3 + ((o + 200) % 2));
  for (const o of [-54, 10, 68]) bench(frame(o, 8.5));
  for (let o = TOWN[0] + 13; o < TOWN[1]; o += 22) lamp(frame(o, 8.95));
  for (let o = TOWN[0] + 2; o < TOWN[1]; o += 11) planter(frame(o + (R() - 0.5) * 3, 8.6), 1.3);
  for (const [o, lat] of [[-62, 14], [-44, 18], [-22, 13.5], [3, 17], [18, 13], [52, 15], [64, 19], [88, 14]]) { const at = frame(o, lat), y = Math.max(ground.height(at.p.x, at.p.z), 0.3) - at.p.y; umbrella(at, y); keep(o, lat, 2.5); }
  { const at = frame(38, 15.5); tower(at, Math.max(ground.height(at.p.x, at.p.z), 0.3) - at.p.y); keep(38, 15.5, 4); }

  /* ---- paving and boardwalk: flat ribbons along the road, so they follow its curve ---- */
  function ribbon(lat0, lat1, lift, scale) {
    const p = [], uv = [], nr = [], ix = [], step = 2;
    let i = 0;
    for (let o = TOWN[0]; o <= TOWN[1] + 0.01; o += step, i++) {
      const f = road.at(start + o);
      for (const lat of [lat0, lat1]) { p.push(f.p.x + f.r.x * lat, f.p.y + Math.max(-6.4, Math.min(6.4, lat)) * f.bank + lift, f.p.z + f.r.z * lat); uv.push(lat / scale, o / scale); nr.push(0, 1, 0); }
      if (o + step <= TOWN[1] + 0.01) { const a = i * 2; ix.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nr, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(ix); return g;
  }
  const walk = [
    { geo: ribbon(-11.4, -6.7, 0.07, 3.2), map: tiles(slabs) },
    { geo: ribbon(6.7, 9.5, 0.07, 3.0), map: tiles(boards) },
  ];

  /* ---- into the scene ---- */
  const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.82, envMapIntensity: 0.8 });
  const meshes = [];
  for (const map of solid) for (const list of map.values()) { const g = mergeGeometries(list); list.forEach((x) => x.dispose()); g.computeBoundingSphere(); const m = new THREE.Mesh(g, mat); m.receiveShadow = false; scene.add(m); meshes.push(m); }
  const sheet = signSheet();
  const signMesh = new THREE.Mesh(mergeGeometries(signs), new THREE.MeshStandardMaterial({ map: sheet, emissive: '#ffffff', emissiveMap: sheet, emissiveIntensity: 0.22, roughness: 0.6 })); scene.add(signMesh);
  const lights = new THREE.Mesh(mergeGeometries(glow), new THREE.MeshBasicMaterial({ color: C('#ffd27a').multiplyScalar(2.2) })); scene.add(lights);
  const floors = walk.map(({ geo, map }) => { const m = new THREE.Mesh(geo, sunWall(new THREE.MeshStandardMaterial({ map, roughness: 0.78 }))); m.receiveShadow = true; scene.add(m); return m; });
  return { blocked, palms, floors, lights, rel, textures: [sheet, ...walk.map((w) => w.map)] };
}
