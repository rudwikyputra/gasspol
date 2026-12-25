// The ground, the volcano, the road and the lahar.
import * as THREE from 'three';
import { wetPatches } from '../../street.js';
import { U, clamp, lerp, smooth, noise, fbm, ridge } from '../../common.js';
import { path, VOLCANO, RIVER, START, rules } from './path.js';
import { nearCuts } from '../../path.js';
import { color, mix, bake, tint, merge, solidMat } from './paint.js';

const { F, N, LEN, onTrack } = path;
const V = (x, y, z) => new THREE.Vector3(x, y, z);

export function riverInfo(x, z) {
  let d = 1e9;
  for (let i = 0; i < RIVER.length - 1; i++) {
    const [ax, az] = RIVER[i], [bx, bz] = RIVER[i + 1], t = clamp(((x - ax) * (bx - ax) + (z - az) * (bz - az)) / ((bx - ax) ** 2 + (bz - az) ** 2));
    d = Math.min(d, Math.hypot(x - ax - t * (bx - ax), z - az - t * (bz - az)));
  }
  return d;
}
/* Distance to the road, the road's height there (banking included) and a smooth height for further out. */
export function trackInfo(x, z) {
  let m = 1e9, j = 0, w = 0, h = 0;
  for (let i = 0; i < N; i += 3) { const p = F[i].p, d = (p.x - x) ** 2 + (p.z - z) ** 2; if (d < m) { m = d; j = i; } const q = 1 / (d * d + 30); w += q; h += q * p.y; }
  const f = F[j], side = clamp((x - f.p.x) * f.r.x + (z - f.p.z) * f.r.z, -10, 10);
  return [Math.sqrt(m), f.p.y + side * f.r.y, h / w];
}
const cone = (x, z) => {
  const d = Math.hypot(x - VOLCANO.x, z - VOLCANO.z) / VOLCANO.r; if (d >= 1) return 0;
  const gully = ridge(Math.atan2(z - VOLCANO.z, x - VOLCANO.x) * 6 + 40, d * 2.2, 3);
  let h = (1 - d) ** 1.45 * VOLCANO.h * (0.93 + 0.14 * gully);
  const rim = VOLCANO.h * 0.77; if (h > rim) h = rim - (h - rim) * 0.9 + noise(x * 0.11, z * 0.11) * 7; // the broken crater
  return h;
};
export function wild(x, z) {
  const R = Math.hypot(x, z + 20);
  let h = lerp(3, 20, smooth(90, -100, z)) + fbm(x * 0.018 + 4, z * 0.018, 4) * 10 + cone(x, z);
  h += smooth(230, 400, R) * (12 + 55 * ridge(x * 0.007 + 2, z * 0.007 + 8, 5)) * smooth(-80, 60, z); // far hills to the south and sides
  return h;
}
export function height(x, z) {
  let h = wild(x, z), open = 1;
  if (Math.hypot(x, z) < 200) {
    const [d, near, broad] = trackInfo(x, z);
    open = smooth(10, 17, d);
    h = lerp(lerp(near - 0.9, broad - 1.6, open), h, smooth(11, 40, d));
  }
  const [cd, cy] = nearCuts(rules.cuts, x, z); if (cd < 12) h = lerp(cy - 0.9, h, smooth(5, 12, cd));
  const r = riverInfo(x, z); if (r < 16) h = lerp(h - (open < 0.5 ? 9 : 6), h, smooth(4.5, 15, r)); // deeper under the bridge
  return h;
}

const GRASS = color(0x6f9a3e), GRASS2 = color(0x93ad45), PADDY = color(0x9ccc4a), BANK = color(0x8a6a44), SAND = color(0x4a403c), SAND2 = color(0x665750), STONE = color(0x5d4d55), DARK = color(0x35282f), ASH = color(0x8d7a7c), SCORCH = color(0x2a1d1c);
function groundColor(x, y, z, ny) {
  const n = noise(x * 0.06, z * 0.06), v = Math.hypot(x - VOLCANO.x, z - VOLCANO.z);
  let c = mix(GRASS, GRASS2, clamp(n + 0.5));
  if (z > 104 || x > 108 || (x < -108 && z > 20)) { const step = (y + fbm(x * 0.03, z * 0.03, 2) * 2) / 1.6; c = mix(c, step - Math.floor(step) < 0.14 ? BANK : PADDY, 0.5); } // rice terraces
  const ash = smooth(40, -40, z + noise(x * 0.03, z * 0.03) * 30);
  c = mix(c, mix(SAND, SAND2, clamp(n * 1.4 + 0.5)), ash * (noise(x * 0.11 + 9, z * 0.11) > 0.22 ? 0.25 : 0.92));
  const up = smooth(165, 105, v); if (up > 0) c = mix(c, mix(STONE, DARK, clamp(fbm(x * 0.03, z * 0.03, 3) * 2 + 0.5)), up);
  if (ny < 0.72) c = mix(c, STONE, smooth(0.72, 0.55, ny));
  c = mix(c, ASH, smooth(62, 100, y) * 0.75);
  const r = riverInfo(x, z); if (r < 9) c = mix(SCORCH, c, smooth(4, 9, r));
  return c;
}
/* Denser toward the middle, where the track is. */
const squeeze = (u, half) => { const t = u * 2 - 1; return (t * 0.45 + Math.sign(t) * Math.abs(t) ** 2.4 * 0.55) * half; };
function terrain() {
  const nx = 210, nz = 230, v = [], ix = [];
  for (let j = 0; j <= nz; j++) for (let i = 0; i <= nx; i++) { const x = squeeze(i / nx, 330), z = squeeze(j / nz, 360) - 20; v.push(x, height(x, z), z); }
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { const q = i + j * (nx + 1); ix.push(q, q + nx + 1, q + 1, q + 1, q + nx + 1, q + nx + 2); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); g.setIndex(ix); g.computeVertexNormals();
  const P = g.attributes.position, Nn = g.attributes.normal, col = new Float32Array(P.count * 3);
  for (let i = 0; i < P.count; i++) col.set(groundColor(P.getX(i), P.getY(i), P.getZ(i), Nn.getY(i)), i * 3);
  g.setAttribute('color', new THREE.BufferAttribute(col, 3)); return bake(g);
}
/* A ring of blue hills beyond the edge of the ground. */
function far() {
  const a = 150, r = 14, v = [], ix = [];
  for (let j = 0; j <= r; j++) { const R = 300 + 700 * (j / r) ** 1.5; for (let i = 0; i <= a; i++) { const t = (i / a) * 6.28319, x = Math.cos(t) * R, z = Math.sin(t) * R - 20; v.push(x, height(x, z) - (j < 1 ? 12 : 0) + (j > 8 ? ridge(t * 7, j * 0.3, 3) * 34 : 0), z); } }
  for (let j = 0; j < r; j++) for (let i = 0; i < a; i++) { const q = j * (a + 1) + i; ix.push(q, q + 1, q + a + 1, q + 1, q + a + 2, q + a + 1); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); g.setIndex(ix); g.computeVertexNormals();
  const col = new Float32Array(v.length), hill = color(0x4a5a63); for (let i = 0; i < v.length / 3; i++) col.set(hill, i * 3);
  g.setAttribute('color', new THREE.BufferAttribute(col, 3)); return bake(g);
}

/* The road as a picture: packed black sand, wheel ruts and pale edges. */
function roadPicture() {
  const W = 256, H = 256, c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d'), px = (x) => ((x + 6) / 12) * W;
  g.fillStyle = '#6b5c5c'; g.fillRect(0, 0, W, H);
  let seed = 9; const r = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  for (const x of [-3.4, -1.5, 1.5, 3.4]) { g.fillStyle = 'rgba(30,22,26,.28)'; g.fillRect(px(x - 0.45), 0, px(x + 0.45) - px(x - 0.45), H); }
  for (let i = 0; i < 900; i++) { g.fillStyle = r() > 0.5 ? 'rgba(178,156,146,.38)' : 'rgba(30,22,26,.35)'; g.beginPath(); g.ellipse(r() * W, r() * H, 1 + r() * 2.5, 1 + r() * 2, 0, 0, 7); g.fill(); }
  wetPatches(g, W, H, 31, 'rgba(24,14,30,.34)', 'rgba(255,170,110,.20)');
  g.fillStyle = '#ffc52e'; for (const x of [-0.22, 0.08]) g.fillRect(px(x), 0, px(x + 0.14) - px(x), H);
  g.fillStyle = '#e8d9b0'; for (const x of [-5.35, 5.15]) g.fillRect(px(x), 0, px(x + 0.2) - px(x), H);
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; tex.wrapT = THREE.RepeatWrapping; tex.anisotropy = 8; return tex;
}
/* A ribbon along the whole road, from a list of [across, up] points. */
function ribbon(section, paintAt) {
  const v = [], uv = [], col = [], ix = [], m = section.length, p = V(0, 0, 0);
  for (let i = 0; i <= N; i++) {
    const f = F[i % N], s = (i / N) * LEN;
    section.forEach(([x, y], j) => {
      p.copy(f.p).addScaledVector(f.r, x).addScaledVector(f.u, y); v.push(p.x, p.y, p.z); uv.push((x + 6) / 12, s / 12); col.push(...paintAt(s, x, j, f));
      if (i < N && j < m - 1) { const q = i * m + j; ix.push(q, q + 1, q + m, q + 1, q + m + 1, q + m); }
    });
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(ix); g.computeVertexNormals(); return g;
}
/* Kerbs, then a low wall of lava stone that drops into the ground. The kart's limit is the wall's inner face. */
const RED = color(0xc7402e), CREAM = color(0xf0e3c4), ROCK = color(0x453940), ROCK2 = color(0x7a666a), SOIL = color(0x7a5a45);
function edge(side) {
  const sec = [[6, 0.02], [6.55, 0.1], [6.6, 0.12], [6.85, 0.95], [7.6, 1.0], [8.1, 0.15], [9.4, -0.35], [10.8, -2.2]];
  const s = side > 0 ? sec : sec.map(([x, y]) => [-x, y]).reverse();
  const g = ribbon(s, (at, x, j, f) => {
    const a = Math.abs(x), bend = Math.abs(f.k) > 0.016;
    if (a < 6.58) return bend ? (Math.floor(at / 3) % 2 ? RED : CREAM) : SOIL;
    if (a < 8) return mix(ROCK, ROCK2, clamp(noise(at * 0.55 + side * 7, a * 3) * 1.6 + 0.5));
    return SOIL;
  });
  const P = g.attributes.position; // rough stones along the top
  for (let i = 0; i < P.count; i++) { const k = i % sec.length, top = side > 0 ? k === 3 || k === 4 : k === 3 || k === 4; if (top) P.setY(i, P.getY(i) + noise(P.getX(i) * 0.9, P.getZ(i) * 0.9) * 0.5); }
  g.computeVertexNormals(); return bake(g);
}
/* The chequered start line, a hand above the road. */
function startLine() {
  const list = [], o = {};
  for (let c = 0; c < 10; c++) for (let r = 0; r < 3; r++) {
    const g = new THREE.BufferGeometry(), v = [];
    for (const [ds, dx] of [[0, 0], [0, 1], [1, 0], [0, 1], [1, 1], [1, 0]]) { onTrack(START + r + ds, -5 + c + dx, 0.03, o); v.push(o.p.x, o.p.y, o.p.z); }
    g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); g.computeVertexNormals(); list.push(tint(g, (c + r) % 2 ? 0x1c1418 : 0xfff3da, 0));
  }
  return new THREE.Mesh(merge(list), solidMat);
}

/* Glowing lava: two layers of noise sliding downhill. Cheap enough for any machine. */
function lavaMat(speed = 1) {
  return new THREE.ShaderMaterial({
    uniforms: { ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog), uTime: U.uTime, uNoise: U.uNoise, uSpeed: { value: speed } }, fog: true, side: THREE.DoubleSide,
    vertexShader: `varying vec2 q;
    #include <fog_pars_vertex>
    void main(){q=uv;vec4 mvPosition=modelViewMatrix*vec4(position,1.);gl_Position=projectionMatrix*mvPosition;
    #include <fog_vertex>
    }`,
    fragmentShader: `varying vec2 q;uniform float uTime,uSpeed;uniform sampler2D uNoise;
    #include <fog_pars_fragment>
    void main(){float t=uTime*uSpeed;float a=texture2D(uNoise,vec2(q.x*.5,q.y*.9-t*.05)).r;float b=texture2D(uNoise,vec2(q.x*1.7+.3,q.y*2.2-t*.11)).a;
     float hot=smoothstep(.38,.68,a*.6+b*.55);float e=smoothstep(.0,.28,q.x)*smoothstep(1.,.72,q.x);
     vec3 c=mix(vec3(.09,.012,.008),vec3(1.5,.22,.015),hot*e+.18*e);c=mix(c,vec3(3.0,1.35,.22),smoothstep(.72,.95,b*hot+a*.3)*e);
     gl_FragColor=vec4(c,1.);
     #include <tonemapping_fragment>
     #include <colorspace_fragment>
     #include <fog_fragment>
    }`,
  });
}
/* A flat strip that follows the ground, for lava. pts = [[x, z]]. */
function flow(pts, width, lift, mat) {
  const c = new THREE.CatmullRomCurve3(pts.map(([x, z]) => V(x, 0, z))), n = Math.ceil(c.getLength() / 2.5), v = [], uv = [], ix = []; let along = 0, last = null;
  for (let i = 0; i <= n; i++) {
    const p = c.getPointAt(i / n), t = c.getTangentAt(i / n), w = width * (0.8 + 0.3 * noise(i * 0.21, width)); if (last) along += p.distanceTo(last); last = p.clone();
    for (const [e, u] of [[-1, 0], [0, 0.5], [1, 1]]) { const x = p.x - t.z * e * w, z = p.z + t.x * e * w; v.push(x, height(x, z) + lift, z); uv.push(u, along / 14); }
    if (i < n) for (let k = 0; k < 2; k++) { const q = i * 3 + k; ix.push(q, q + 3, q + 1, q + 1, q + 3, q + 4); }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(ix);
  return new THREE.Mesh(g, mat);
}

export function buildLand(scene) {
  const add = (m) => { scene.add(m); return m; };
  add(new THREE.Mesh(terrain(), solidMat)); add(new THREE.Mesh(far(), solidMat));
  const roadGeo = bake(ribbon([[-6, 0.02], [-3, 0], [0, 0], [3, 0], [6, 0.02]], () => [1, 1, 1]));
  add(new THREE.Mesh(roadGeo, new THREE.MeshBasicMaterial({ map: roadPicture(), vertexColors: true })));
  add(new THREE.Mesh(edge(1), solidMat)); add(new THREE.Mesh(edge(-1), solidMat)); add(startLine());

  // the lahar, the vent it comes from, and three old flows down the volcano
  const river = lavaMat(1), slow = lavaMat(0.35);
  add(flow(RIVER, 4.6, 0.55, river));
  const vent = add(new THREE.Mesh(new THREE.CircleGeometry(7, 20).rotateX(-Math.PI / 2), river)); vent.position.set(RIVER[0][0], height(...RIVER[0]) + 0.7, RIVER[0][1]);
  const { x, z } = VOLCANO;
  add(flow([[x - 4, z + 30], [x - 14, z + 52], [x - 8, z + 76], [x - 24, z + 104]], 3.2, 0.9, slow));
  add(flow([[x + 16, z + 28], [x + 34, z + 50], [x + 30, z + 74], [x + 46, z + 98]], 2.4, 0.9, slow));
  add(flow([[x - 26, z + 22], [x - 46, z + 40], [x - 66, z + 46]], 2.0, 0.9, slow));

  // in the full look the karts throw shadows onto the road
  const shade = add(new THREE.Mesh(roadGeo, new THREE.ShadowMaterial({ opacity: 0.38, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 })));
  shade.receiveShadow = true;
  return { shade };
}
