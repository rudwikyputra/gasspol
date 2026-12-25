// The ground: forest floor, the tea-brown river, the road, its soft verges and the start line. (The engine draws the two logging trails.)
import * as THREE from 'three';
import { wetPatches } from '../../street.js';
import { U, clamp, lerp, smooth, noise, fbm, ridge } from '../../common.js';
import { nearCuts } from '../../path.js';
import { path, rules, RIVER, BRIDGE, START } from './path.js';
import { color, mix, bake, tint, merge, solidMat } from './paint.js';

const { F, N, LEN, onTrack } = path;
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
export const WATER = 2.2;

function toLine(x, z, ax, az, bx, bz) {
  const t = clamp(((x - ax) * (bx - ax) + (z - az) * (bz - az)) / ((bx - ax) ** 2 + (bz - az) ** 2 || 1));
  return Math.hypot(x - ax - t * (bx - ax), z - az - t * (bz - az));
}
export function riverDist(x, z) {
  let d = 1e9;
  for (let i = 0; i < RIVER.length - 1; i++) d = Math.min(d, toLine(x, z, ...RIVER[i], ...RIVER[i + 1]));
  return d;
}
/* Distance to the road, the road's height there (banking included) and a smooth height for further out. */
export function trackInfo(x, z) {
  let m = 1e9, j = 0, w = 0, h = 0;
  for (let i = 0; i < N; i += 3) { const p = F[i].p, d = (p.x - x) ** 2 + (p.z - z) ** 2; if (d < m) { m = d; j = i; } const q = 1 / (d * d + 30); w += q; h += q * p.y; }
  const f = F[j], side = clamp((x - f.p.x) * f.r.x + (z - f.p.z) * f.r.z, -10, 10);
  return [Math.sqrt(m), f.p.y + side * f.r.y, h / w];
}
/* The forest floor, lowered under the road, the trails and the river. */
export function floor(x, z) {
  const R = Math.hypot(x, z);
  let h = lerp(3, 17, smooth(80, -90, z)) + fbm(x * 0.019 + 6, z * 0.019 + 2, 4) * 9;
  h += smooth(170, 330, R) * (10 + 44 * ridge(x * 0.007 + 4, z * 0.007 + 1, 4)); // forested ridges all round
  if (R < 210) { const [d, near, broad] = trackInfo(x, z); h = lerp(lerp(near - 0.9, broad - 1.4, smooth(10, 17, d)), h, smooth(11, 38, d)); }
  const [c, cy] = nearCuts(rules.cuts, x, z); if (c < 11) h = lerp(cy - 0.9, h, smooth(4.5, 11, c));
  const r = riverDist(x, z); if (r < 14) h = lerp(Math.min(h, WATER - 1.4), h, smooth(5, 13, r));
  return h;
}
/* What a kart finds under it: the verge is level with the road, further out it is the forest floor. */
export function ground(x, z) {
  const h = floor(x, z);
  if (Math.hypot(x, z) > 210) return h;
  const [d, near] = trackInfo(x, z); if (riverDist(x, z) < 7) return d < 7 ? near : Math.max(h, WATER);
  return lerp(near, h, smooth(9.4, 12.5, d));
}

const DEEP = color(0x1f4a2c), LEAF = color(0x3d6c32), MOSS = color(0x628236), LITTER = color(0x8a6138), MUD = color(0x6b4530);
function groundColor(x, y, z, ny) {
  let c = mix(DEEP, LEAF, clamp(noise(x * 0.055, z * 0.055) * 1.3 + 0.5));
  c = mix(c, MOSS, smooth(0.12, 0.42, noise(x * 0.13 + 5, z * 0.13)));
  c = mix(c, LITTER, smooth(0.18, 0.46, noise(x * 0.09 - 7, z * 0.09 + 3)) * 0.8);
  if (ny < 0.75) c = mix(c, MUD, smooth(0.75, 0.55, ny));
  const r = riverDist(x, z); if (r < 9) c = mix(MUD, c, smooth(5, 9, r));
  return c;
}
/* Denser toward the middle, where the track is. */
const squeeze = (u, half) => { const t = u * 2 - 1; return (t * 0.45 + Math.sign(t) * Math.abs(t) ** 2.4 * 0.55) * half; };
function terrain() {
  const nx = 200, nz = 200, v = [], ix = [];
  for (let j = 0; j <= nz; j++) for (let i = 0; i <= nx; i++) { const x = squeeze(i / nx, 340), z = squeeze(j / nz, 340); v.push(x, floor(x, z), z); }
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { const q = i + j * (nx + 1); ix.push(q, q + nx + 1, q + 1, q + 1, q + nx + 1, q + nx + 2); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); g.setIndex(ix); g.computeVertexNormals();
  const P = g.attributes.position, Nn = g.attributes.normal, col = new Float32Array(P.count * 3);
  for (let i = 0; i < P.count; i++) col.set(groundColor(P.getX(i), P.getY(i), P.getZ(i), Nn.getY(i)), i * 3);
  g.setAttribute('color', new THREE.BufferAttribute(col, 3)); return bake(g);
}
/* Wooded hills beyond the edge of the ground. */
function far() {
  const a = 150, r = 12, v = [], ix = [];
  for (let j = 0; j <= r; j++) { const R = 310 + 660 * (j / r) ** 1.5; for (let i = 0; i <= a; i++) { const t = (i / a) * 6.28319, x = Math.cos(t) * R, z = Math.sin(t) * R; v.push(x, floor(x, z) - (j < 1 ? 12 : 0) + (j > 6 ? ridge(t * 9, j * 0.4, 3) * 30 : 0) + noise(t * 60, j * 3) * 5, z); } }
  for (let j = 0; j < r; j++) for (let i = 0; i < a; i++) { const q = j * (a + 1) + i; ix.push(q, q + 1, q + a + 1, q + 1, q + a + 2, q + a + 1); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); g.setIndex(ix); g.computeVertexNormals();
  const col = new Float32Array(v.length), hill = color(0x2f5240); for (let i = 0; i < v.length / 3; i++) col.set(hill, i * 3);
  g.setAttribute('color', new THREE.BufferAttribute(col, 3)); return bake(g);
}

/* The road as a picture: dark wet asphalt, red earth creeping in from both sides. */
function roadPicture() {
  const W = 256, H = 256, c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d'), px = (x) => ((x + 6) / 12) * W;
  g.fillStyle = '#5d5854'; g.fillRect(0, 0, W, H);
  let seed = 41; const r = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  for (const x of [-3.4, -1.5, 1.5, 3.4]) { g.fillStyle = 'rgba(28,24,22,.22)'; g.fillRect(px(x - 0.45), 0, px(x + 0.45) - px(x - 0.45), H); }
  for (let i = 0; i < 1200; i++) { g.fillStyle = r() > 0.5 ? 'rgba(170,160,148,.26)' : 'rgba(24,20,18,.26)'; g.beginPath(); g.ellipse(r() * W, r() * H, 0.6 + r() * 1.6, 0.5 + r(), 0, 0, 7); g.fill(); }
  for (let i = 0; i < 150; i++) { const side = r() > 0.5 ? 1 : -1; g.fillStyle = 'rgba(166,82,46,.34)'; g.beginPath(); g.ellipse(px(side * (5.0 + r() * 1.1)), r() * H, 3 + r() * 9, 2 + r() * 6, 0, 0, 7); g.fill(); }
  g.fillStyle = '#e9dfc0'; for (const x of [-5.3, 5.1]) g.fillRect(px(x), 0, px(x + 0.2) - px(x), H);
  wetPatches(g, W, H, 77, 'rgba(14,34,32,.24)', 'rgba(255,205,130,.16)');
  g.fillStyle = '#ffc52e'; for (const x of [-0.22, 0.08]) g.fillRect(px(x), 0, px(x + 0.14) - px(x), H);
  for (let i = 0; i < 90; i++) { g.fillStyle = ['#c98a2e', '#8a9a34', '#a9602a'][i % 3]; g.beginPath(); g.ellipse(px((r() > 0.5 ? 1 : -1) * (3 + r() * 2.8)), r() * H, 2.4, 1.2, r() * 3, 0, 7); g.fill(); } // fallen leaves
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
export const onBridge = (s) => Math.abs(((s - BRIDGE + LEN * 1.5) % LEN) - LEN / 2) < 15;
/* Kerbs on the bends and a flat red-earth shoulder a kart can use, then moss down to the forest floor. */
const YELLOW = color(0xf2b32e), BLACK = color(0x2c2420), LATERITE = color(0xa85230), LATERITE2 = color(0xc0703c), GRASS = color(0x46742f), PLANK = color(0x8a5a34), PLANK2 = color(0x6c4428);
const OPEN = [[6, 0.02], [6.55, 0.09], [6.6, 0.07], [7.8, 0.02], [9.5, 0.0], [10.6, -0.5], [11.8, -2.4]];
const DECK = [[6, 0.02], [6.55, 0.09], [6.6, 0.07], [6.8, 0.07], [7.3, 0.07], [7.35, -0.4], [6.9, -1.2]];
function verge(side) {
  const g = ribbon((s) => { const sec = onBridge(s) ? DECK : OPEN; return side > 0 ? sec : sec.map(([x, y]) => [-x, y]).reverse(); }, (at, x, j, f, p) => {
    const a = Math.abs(x);
    if (onBridge(at % LEN)) return Math.floor(at / 0.7) % 2 ? PLANK : PLANK2;
    if (a < 6.58) return Math.abs(f.k) > 0.022 ? (Math.floor(at / 2.6) % 2 ? YELLOW : BLACK) : LATERITE;
    if (a < 9) return mix(LATERITE, LATERITE2, clamp(noise(p.x * 0.2, p.z * 0.2) * 1.3 + 0.4));
    return GRASS;
  });
  const P = g.attributes.position;
  for (let i = 0; i < P.count; i++) { const [c, cy] = nearCuts(rules.cuts, P.getX(i), P.getZ(i)); if (c < 4.4) P.setY(i, Math.min(P.getY(i), cy - 0.04)); }
  return bake(g);
}
function startLine() {
  const list = [], o = {};
  for (let c = 0; c < 10; c++) for (let r = 0; r < 3; r++) {
    const g = new THREE.BufferGeometry(), v = [];
    for (const [ds, dx] of [[0, 0], [0, 1], [1, 0], [0, 1], [1, 1], [1, 0]]) { onTrack(START + r + ds, -5 + c + dx, 0.04, o); v.push(o.p.x, o.p.y, o.p.z); }
    g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); g.computeVertexNormals(); list.push(tint(g, (c + r) % 2 ? 0x1c1a16 : 0xfff3da, 0));
  }
  return new THREE.Mesh(merge(list), solidMat);
}
/* Tea-brown water with the evening sky lying on it. */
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
    void main(){float a=texture2D(uNoise,vec2(q.x*.6,q.y*.8-uTime*.05)).r;float b=texture2D(uNoise,vec2(q.x*1.9+.4,q.y*2.1-uTime*.09)).a;
     vec3 c=mix(vec3(.055,.030,.012),vec3(.21,.11,.035),smoothstep(.35,.7,a));c=mix(c,vec3(.98,.66,.26),smoothstep(.70,.86,b)*.55);
     c=mix(vec3(.16,.20,.08),c,smoothstep(0.,.16,q.x)*smoothstep(1.,.84,q.x));gl_FragColor=vec4(c,1.);
     #include <tonemapping_fragment>
     #include <colorspace_fragment>
     #include <fog_fragment>
    }`,
  });
}
function river() {
  const c = new THREE.CatmullRomCurve3(RIVER.map(([x, z]) => V(x, WATER, z))), n = Math.ceil(c.getLength() / 3), v = [], uv = [], ix = [];
  for (let i = 0; i <= n; i++) {
    const p = c.getPointAt(i / n), t = c.getTangentAt(i / n), w = i < 3 ? 2.5 + i * 1.8 : 8;
    for (const [e, u] of [[-1, 0], [0, 0.5], [1, 1]]) { v.push(p.x - t.z * e * w, WATER, p.z + t.x * e * w); uv.push(u, (i * 3) / 14); }
    if (i < n) for (let k = 0; k < 2; k++) { const q = i * 3 + k; ix.push(q, q + 3, q + 1, q + 1, q + 3, q + 4); }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(ix);
  return new THREE.Mesh(g, waterMat());
}

export function buildLand(scene) {
  const add = (m) => { scene.add(m); return m; };
  add(new THREE.Mesh(terrain(), solidMat)); add(new THREE.Mesh(far(), solidMat));
  const roadGeo = bake(ribbon(() => [[-6, 0.02], [-3, 0], [0, 0], [3, 0], [6, 0.02]], () => [1, 1, 1]));
  add(new THREE.Mesh(roadGeo, new THREE.MeshBasicMaterial({ map: roadPicture(), vertexColors: true })));
  add(new THREE.Mesh(verge(1), solidMat)); add(new THREE.Mesh(verge(-1), solidMat)); add(startLine());
  add(river());
  // in the full look the karts throw shadows onto the road
  const shade = add(new THREE.Mesh(roadGeo, new THREE.ShadowMaterial({ opacity: 0.34, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 })));
  shade.receiveShadow = true;
  return { shade };
}
