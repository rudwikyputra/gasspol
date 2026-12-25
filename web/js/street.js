// A market street along the start straight: stalls with striped awnings and painted signs, lamp posts,
// strings of bulbs and little flags over the road. Every track gives it its own colours, names and light.
// Light is painted into the colours and everything is merged, so both looks draw it in a handful of calls.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { rng } from './common.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);

/* Every sign of one street on one picture: two columns. */
function signSheet(signs) {
  const rows = Math.ceil(signs.length / 2), c = document.createElement('canvas'); c.width = 1024; c.height = rows * 128; const g = c.getContext('2d');
  signs.forEach(([text, back, ink], i) => {
    const x = (i % 2) * 512, y = Math.floor(i / 2) * 128;
    g.fillStyle = back; g.fillRect(x, y, 512, 128); g.strokeStyle = ink; g.lineWidth = 6; g.strokeRect(x + 12, y + 12, 488, 104);
    let size = 66; g.textAlign = 'center'; g.textBaseline = 'middle';
    do { g.font = `${size}px "Lilita One","Arial Black",sans-serif`; size -= 3; } while (g.measureText(text).width > 450);
    g.fillStyle = ink; g.fillText(text, x + 256, y + 68);
  });
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return { t, rows };
}

/**
 * onTrack: the road as the scenery draws it; from/to: metres before and after `start`.
 * style: {
 *   walls, roofs, cloth, flags: colour lists; signs: [[text, back, ink]]; post: colour;
 *   sun: [x, y, z]; lit: [r, g, b] the sun on a face; fill: [r, g, b] the rest of the light;
 *   bulb: [r, g, b]; window: colour; snow: white caps on the roofs
 * }
 * skip(p) = true keeps a spot free (a shortcut runs there, for one).
 */
export function buildStreet({ scene, onTrack, len, start, from = -50, to = 62, style, skip = () => false, seed = 41 }) {
  const R = rng(seed), pick = (a) => a[(R() * a.length) | 0];
  const sun = V(...style.sun).normalize(), solid = [], signs = [], glow = [], o = {};
  const road = []; for (let s = 0; s < len; s += 2.5) road.push(onTrack(s, 0, 0, {}).p.clone());
  /* would a thing this far from its own bit of road stand in another bit of it? */
  const crowded = (p, room) => skip(p) || road.some((r) => Math.abs(r.y - p.y) < 6 && (r.x - p.x) ** 2 + (r.z - p.z) ** 2 < room * room);
  const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), ONE = V(1, 1, 1), N = V(), col = new THREE.Color();

  /* A spot on the street: `off` metres past the start, `lat` metres right of the road; +z of it faces the road. */
  const frame = (off, lat) => {
    onTrack(start + off, lat, 0, o);
    const side = Math.sign(lat) || 1, z = o.r.clone().multiplyScalar(-side).setY(0).normalize(), y = V(0, 1, 0), x = y.clone().cross(z).normalize();
    return { p: o.p.clone(), m: new THREE.Matrix4().makeBasis(x, y, z).setPosition(o.p), off, side };
  };

  /* One part: a shape placed in a spot's own space, its light painted on. */
  function part(at, geo, hex, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, scale = ONE) {
    const g = geo.index ? geo.toNonIndexed() : geo.clone(); g.deleteAttribute('uv');
    g.applyMatrix4(M.compose(V(x, y, z), Q.setFromEuler(E.set(rx, ry, rz)), scale)).applyMatrix4(at.m); g.computeVertexNormals();
    const n = g.attributes.position.count, c = new Float32Array(n * 3), Nn = g.attributes.normal; col.set(hex);
    for (let i = 0; i < n; i++) {
      N.fromBufferAttribute(Nn, i); const d = Math.max(0, N.dot(sun)), sky = 0.82 + 0.18 * N.y;
      c[i * 3] = col.r * (style.fill[0] * sky + style.lit[0] * d); c[i * 3 + 1] = col.g * (style.fill[1] * sky + style.lit[1] * d); c[i * 3 + 2] = col.b * (style.fill[2] * sky + style.lit[2] * d);
    }
    g.setAttribute('color', new THREE.BufferAttribute(c, 3)); solid.push(g);
  }
  const box = new THREE.BoxGeometry(1, 1, 1), cyl = new THREE.CylinderGeometry(1, 1, 1, 8), ball = new THREE.IcosahedronGeometry(1, 0), tri = new THREE.ConeGeometry(1, 1, 3);
  const B = (at, w, h, d, c, x, y, z, rx, ry, rz) => part(at, box, c, x, y, z, rx, ry, rz, V(w, h, d));
  const K = (at, r, h, c, x, y, z, rx, ry, rz) => part(at, cyl, c, x, y, z, rx, ry, rz, V(r, h, r));
  const bulb = (p, r = 0.09) => { const g = new THREE.OctahedronGeometry(r); g.translate(p.x, p.y, p.z); g.deleteAttribute('uv'); glow.push(g); };
  /* A lit pane: glows in the colour of the street's windows. */
  const panes = [];
  const pane = (at, w, h, x, y, z) => { const g = new THREE.PlaneGeometry(w, h); g.translate(x, y, z); g.applyMatrix4(at.m); g.deleteAttribute('uv'); panes.push(g); };

  const sheet = signSheet(style.signs);
  function sign(at, i, w, x, y, z) {
    const g = new THREE.PlaneGeometry(w, w / 4), uv = g.attributes.uv, c = i % 2, row = Math.floor(i / 2);
    for (let k = 0; k < uv.count; k++) uv.setXY(k, (c + uv.getX(k)) / 2, 1 - (row + 1 - uv.getY(k)) / sheet.rows);
    g.translate(x, y, z); g.applyMatrix4(at.m); signs.push(g);
  }

  /* A stall or small shop: walls, counter, striped awning, sign, roof. The floor slab reaches down so no gap shows. */
  function shop(at, w, i) {
    const tall = R() < 0.4, h = tall ? 5.0 : 3.5, d = 2.6, wall = pick(style.walls), roof = pick(style.roofs), cloth = pick(style.cloth), trim = '#fff1d6';
    B(at, w + 0.2, 2.4, d + 1.4, '#6f5c50', 0, -1.15, -d / 2 + 0.5);
    B(at, w, h, d, wall, 0, h / 2, -d / 2);
    for (const s of [-1, 1]) B(at, 0.2, h, 0.2, trim, s * (w / 2 - 0.06), h / 2, 0.03);
    B(at, w - 1.2, 1.5, 0.08, '#33242a', 0, 1.75, 0.04); B(at, w - 1.0, 0.18, 0.55, '#a5673f', 0, 0.98, 0.3); B(at, w - 1.2, 0.8, 0.3, pick(style.walls), 0, 0.52, 0.16);
    pane(at, w - 1.8, 0.5, 0, 2.15, 0.1);
    for (let k = 0; k < 6; k++) part(at, ball, pick(['#e4472b', '#ffc02e', '#8fc46a', '#f3e3c3', '#e8607f']), -w / 2 + 0.9 + R() * (w - 1.8), 1.18, 0.34, R(), R() * 6, 0, V(0.15, 0.15, 0.15));
    const n = Math.round(w / 0.62);
    for (let k = 0; k < n; k++) { const x = -w / 2 + (k + 0.5) * (w / n), c = k % 2 ? cloth : trim; B(at, w / n, 0.07, 1.4, c, x, 2.82, 0.62, 0.36); B(at, w / n, 0.24, 0.05, c, x, 2.44, 1.27); }
    sign(at, i % style.signs.length, Math.min(w - 0.5, 4.8), 0, 3.55, 0.09);
    if (tall) for (const x of [-w / 4, w / 4]) { B(at, 1.3, 0.95, 0.08, trim, x, 4.45, 0.03); pane(at, 1.06, 0.74, x, 4.45, 0.09); }
    B(at, w + 0.5, 0.18, 2.1, roof, 0, h + 0.38, -0.6, 0.38); B(at, w + 0.5, 0.18, 2.1, roof, 0, h + 0.38, -2.3, -0.38);
    if (style.snow) { B(at, w + 0.55, 0.14, 2.0, '#eef5ff', 0, h + 0.52, -0.58, 0.38); B(at, w + 0.55, 0.14, 2.0, '#eef5ff', 0, h + 0.52, -2.32, -0.38); }
  }

  /* Shops on both sides, their fronts just behind the kerb and the onlookers. */
  const FACE = 11.6;
  let n = 0;
  for (const side of [-1, 1]) {
    for (let off = from + (side > 0 ? 2 : 0); off < to - 5;) {
      const w = 5.4 + R() * 2.0, mid = off + w / 2, at = frame(mid, side * FACE);
      const mid2 = frame(mid, side * (FACE + 1.5)).p, ends = [-w / 2, w / 2].map((d) => frame(mid + d, side * (FACE + 1)).p);
      if (![mid2, ...ends].some((p) => crowded(p, 10.4))) shop(at, w, n++);
      off += w + (R() < 0.3 ? 2.4 : 0.35);
    }
  }

  /* Lamp posts in turn on either side, strings of bulbs zig-zagging over the road, little flags between. */
  const tops = [];
  for (let off = from + 4, i = 0; off < to; off += 13, i++) {
    if (Math.abs(off - 4) < 7) continue; // the start gate stands here
    const side = i % 2 ? 1 : -1, at = frame(off, side * 8.6);
    if (crowded(at.p, 7.6)) continue;
    K(at, 0.1, 6.4, style.post, 0, 2.6, 0); K(at, 0.22, 0.35, style.post, 0, 0.1, 0); B(at, 0.09, 0.09, 0.9, style.post, 0, 5.75, 0.4);
    const head = V(0, 5.55, 0.8).applyMatrix4(at.m); bulb(head, 0.2);
    tops.push({ off, p: V(0, 5.75, 0).applyMatrix4(at.m) });
  }
  const string = (a, b, sag, flags) => {
    const pts = [];
    for (let i = 0; i <= 16; i++) { const u = i / 16, p = a.clone().lerp(b, u); p.y -= sag * 4 * u * (1 - u); pts.push(p); }
    const g = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 16, 0.02, 4).toNonIndexed(); g.deleteAttribute('uv');
    g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count * 3).fill(0.04), 3)); g.computeVertexNormals(); solid.push(g);
    for (let i = 1; i < 16; i++) {
      if (!flags) { bulb(pts[i].clone().add(V(0, -0.12, 0))); continue; }
      const dir = b.clone().sub(a).setY(0).normalize(), face = { m: new THREE.Matrix4().makeBasis(dir, V(0, 1, 0), dir.clone().cross(V(0, 1, 0))).setPosition(pts[i]) };
      part(face, tri, style.flags[i % style.flags.length], 0, -0.24, 0, Math.PI, 0, 0, V(0.22, 0.44, 0.03));
    }
  };
  for (let i = 1; i < tops.length; i++) if (tops[i].off - tops[i - 1].off < 20) string(tops[i - 1].p, tops[i].p, 0.55, i % 3 === 0);

  /* Into the scene. */
  const meshes = [];
  const add = (geos, mat) => { if (!geos.length) return; const g = mergeGeometries(geos); geos.forEach((x) => x.dispose()); g.computeBoundingSphere(); const m = new THREE.Mesh(g, mat); scene.add(m); meshes.push(m); };
  add(solid, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide }));
  add(signs, new THREE.MeshBasicMaterial({ map: sheet.t }));
  add(glow, new THREE.MeshBasicMaterial({ color: new THREE.Color(...style.bulb) }));
  add(panes, new THREE.MeshBasicMaterial({ color: new THREE.Color(style.window) }));
  return { meshes, texture: sheet.t };
}

/* Puddle-dark patches with a long streak of reflected light in each, painted onto a road picture that repeats. */
export function wetPatches(g, W, H, seed, dark, shine) {
  const R = rng(seed);
  for (let i = 0; i < 4; i++) {
    const x = W * (0.14 + R() * 0.72), y = H * (0.2 + R() * 0.6), rx = W * (0.05 + R() * 0.07), ry = H * (0.08 + R() * 0.1);
    g.fillStyle = dark; g.beginPath(); g.ellipse(x, y, rx, ry, 0, 0, 7); g.fill();
    g.fillStyle = shine; g.beginPath(); g.ellipse(x + rx * 0.2, y, rx * 0.16, ry * 0.85, 0, 0, 7); g.fill();
  }
}

/* Painted clouds for a sky dome: a bank of big ones on the horizon and brushed ones above. Needs uNoise and
   uTime; d = the direction looked in. lit/shade colour the faces, amount thins them out. */
export const CLOUD_GLSL = /* glsl */`
vec3 paintClouds(vec3 d,vec3 c,vec3 lit,vec3 shade,float amount){
  if(d.y<0.)return c;
  float az=atan(d.x,-d.z+1e-5)*.1591549;
  float puff=texture2D(uNoise,vec2(az*9.,d.y*3.4)).r-.5,hill=texture2D(uNoise,vec2(az*3.+.17,.43)).r;
  float top=.035+.34*smoothstep(.38,.72,hill)+.07*(texture2D(uNoise,vec2(az*13.,.77)).a-.5);
  float bank=smoothstep(.008,-.008,d.y-top-puff*.11);
  float face=smoothstep(-.03,.06,d.y-top*.55+puff*.13);
  c=mix(c,mix(shade,lit,face),bank*amount*smoothstep(0.,.04,d.y));
  vec2 p=d.xz/(d.y+.22);float w=texture2D(uNoise,p*.17).a-.5;
  vec2 q=p*vec2(.16,.30)+vec2(w*.22,w*.14)+vec2(uTime*.0007,0.);
  float n=texture2D(uNoise,q).r*.72+texture2D(uNoise,q*3.3).a*.28,n2=texture2D(uNoise,q+vec2(.013,.009)).r*.72+texture2D(uNoise,(q+vec2(.013,.009))*3.3).a*.28;
  float m=smoothstep(.555,.595,n)*smoothstep(.05,.20,d.y)*(1.-bank);
  return mix(c,mix(shade,lit,smoothstep(-.02,.04,n-n2)),m*amount);}
`;
