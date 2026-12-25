// The ground: golden hills, white limestone cliffs, the sea below them, the road, its sandy verges and the start line.
// (The engine draws the two dirt trails.)
import * as THREE from 'three';
import { wetPatches } from '../../street.js';
import { U, clamp, lerp, smooth, noise, fbm, ridge } from '../../common.js';
import { nearCuts } from '../../path.js';
import { path, rules, COAST, SEA, START } from './path.js';
import { color, mix, bake, tint, merge, solidMat } from './paint.js';

const { F, N, LEN, onTrack } = path;
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);

/* Where the cliff edge runs at this z, a ragged line. */
export const shore = (z) => COAST + noise(z * 0.035, 7) * 16;
/* Distance to the road, the road's height there (banking included) and a smooth height for further out. */
export function trackInfo(x, z) {
  let m = 1e9, j = 0, w = 0, h = 0;
  for (let i = 0; i < N; i += 3) { const p = F[i].p, d = (p.x - x) ** 2 + (p.z - z) ** 2; if (d < m) { m = d; j = i; } const q = 1 / (d * d + 30); w += q; h += q * p.y; }
  const f = F[j], side = clamp((x - f.p.x) * f.r.x + (z - f.p.z) * f.r.z, -10, 10);
  return [Math.sqrt(m), f.p.y + side * f.r.y, h / w];
}
/* The hills, lowered under the road and the trails, ending in cliffs on the west. */
export function floor(x, z) {
  const R = Math.hypot(x, z);
  let h = lerp(4, 14, smooth(80, -90, z)) + fbm(x * 0.014 + 3, z * 0.014 + 9, 3) * 11;
  h += smooth(160, 320, R) * (6 + 30 * ridge(x * 0.006 + 2, z * 0.006 + 5, 3)); // bare ridges inland
  if (R < 210) { const [d, near, broad] = trackInfo(x, z); h = lerp(lerp(near - 0.9, broad - 1.2, smooth(10, 17, d)), h, smooth(11, 40, d)); }
  const [c, cy] = nearCuts(rules.cuts, x, z); if (c < 11) h = lerp(cy - 0.9, h, smooth(4.5, 11, c));
  return lerp(SEA - 9, h, smooth(-4, 5, x - shore(z)));
}
/* What a kart finds under it: the verge is level with the road, further out it is the grass. */
export function ground(x, z) {
  const h = floor(x, z);
  if (Math.hypot(x, z) > 210) return h;
  const [d, near] = trackInfo(x, z); return lerp(near, h, smooth(9.4, 12.5, d));
}

const GOLD = color(0xbd9a3c), STRAW = color(0xd6b656), RUST = color(0xa8722f), OLIVE = color(0x76873a), EARTH = color(0xa5663a), LIME = color(0xe6d8bc), LIME2 = color(0xb9a488);
function groundColor(x, y, z, ny) {
  let c = mix(GOLD, STRAW, clamp(noise(x * 0.05, z * 0.05) * 1.4 + 0.5));
  c = mix(c, RUST, smooth(0.1, 0.45, noise(x * 0.11 + 5, z * 0.11)) * 0.8);
  c = mix(c, OLIVE, smooth(0.05, 0.4, noise(x * 0.028 - 7, z * 0.028 + 3)));
  if (ny < 0.82) c = mix(c, EARTH, smooth(0.82, 0.66, ny));
  if (x - shore(z) < 9) c = mix(mix(LIME2, LIME, clamp(noise(y * 0.6, z * 0.09) * 1.6 + 0.5)), c, smooth(5, 9, x - shore(z)));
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
/* Bare ridges beyond the edge of the ground, inland only: to the west there is just sea. */
function far() {
  const a = 150, r = 12, v = [], ix = [];
  for (let j = 0; j <= r; j++) { const R = 310 + 660 * (j / r) ** 1.5; for (let i = 0; i <= a; i++) { const t = (i / a) * 6.28319, x = Math.cos(t) * R, z = Math.sin(t) * R; v.push(x, x < COAST ? SEA - 9 : floor(x, z) - (j < 1 ? 12 : 0) + (j > 6 ? ridge(t * 7, j * 0.4, 3) * 22 : 0), z); } }
  for (let j = 0; j < r; j++) for (let i = 0; i < a; i++) { const q = j * (a + 1) + i; ix.push(q, q + 1, q + a + 1, q + 1, q + a + 2, q + a + 1); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); g.setIndex(ix); g.computeVertexNormals();
  const col = new Float32Array(v.length), hill = color(0x9a7444); for (let i = 0; i < v.length / 3; i++) col.set(hill, i * 3);
  g.setAttribute('color', new THREE.BufferAttribute(col, 3)); return bake(g);
}
/* The road as a picture: sun-warmed asphalt, sand blowing in from both sides. */
function roadPicture() {
  const W = 256, H = 256, c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d'), px = (x) => ((x + 6) / 12) * W;
  g.fillStyle = '#6a5d58'; g.fillRect(0, 0, W, H);
  let seed = 41; const r = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  for (const x of [-3.4, -1.5, 1.5, 3.4]) { g.fillStyle = 'rgba(28,24,22,.22)'; g.fillRect(px(x - 0.45), 0, px(x + 0.45) - px(x - 0.45), H); }
  for (let i = 0; i < 1200; i++) { g.fillStyle = r() > 0.5 ? 'rgba(170,160,148,.26)' : 'rgba(24,20,18,.26)'; g.beginPath(); g.ellipse(r() * W, r() * H, 0.6 + r() * 1.6, 0.5 + r(), 0, 0, 7); g.fill(); }
  for (let i = 0; i < 150; i++) { const side = r() > 0.5 ? 1 : -1; g.fillStyle = 'rgba(214,170,100,.40)'; g.beginPath(); g.ellipse(px(side * (5.0 + r() * 1.1)), r() * H, 3 + r() * 9, 2 + r() * 6, 0, 0, 7); g.fill(); }
  g.fillStyle = '#e9dfc0'; for (const x of [-5.3, 5.1]) g.fillRect(px(x), 0, px(x + 0.2) - px(x), H);
  wetPatches(g, W, H, 91, 'rgba(48,20,34,.20)', 'rgba(255,180,110,.20)');
  g.fillStyle = '#ffc52e'; for (const x of [-0.22, 0.08]) g.fillRect(px(x), 0, px(x + 0.14) - px(x), H);
  for (let i = 0; i < 90; i++) { g.fillStyle = ['#e0b45a', '#c99a46', '#a9702a'][i % 3]; g.beginPath(); g.ellipse(px((r() > 0.5 ? 1 : -1) * (3 + r() * 2.8)), r() * H, 2.4, 1.2, r() * 3, 0, 7); g.fill(); } // dry grass blown across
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
/* Kerbs on the bends and a flat sandy shoulder a kart can use, then grass down the bank. */
const MAROON = color(0x8c2f34), CREAM = color(0xf6ead0), SAND = color(0xd9a865), SAND2 = color(0xc28c52), GRASS = color(0xb89a40);
const OPEN = [[6, 0.02], [6.55, 0.09], [6.6, 0.07], [7.8, 0.02], [9.5, 0.0], [10.6, -0.5], [11.8, -2.4]];
function verge(side) {
  const g = ribbon(() => (side > 0 ? OPEN : OPEN.map(([x, y]) => [-x, y]).reverse()), (at, x, j, f, p) => {
    const a = Math.abs(x);
    if (a < 6.58) return Math.abs(f.k) > 0.022 ? (Math.floor(at / 2.6) % 2 ? MAROON : CREAM) : SAND;
    if (a < 9) return mix(SAND, SAND2, clamp(noise(p.x * 0.2, p.z * 0.2) * 1.3 + 0.4));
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
/* The open sea: slow swell, and a road of gold toward the sun. */
function sea() {
  const g = new THREE.PlaneGeometry(1500, 2200, 1, 1).rotateX(-Math.PI / 2).translate(COAST + 20 - 750, SEA, 0);
  return new THREE.Mesh(g, new THREE.ShaderMaterial({
    uniforms: { ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog), uTime: U.uTime, uNoise: U.uNoise }, fog: true,
    vertexShader: `varying vec3 w;
    #include <fog_pars_vertex>
    void main(){w=(modelMatrix*vec4(position,1.)).xyz;vec4 mvPosition=modelViewMatrix*vec4(position,1.);gl_Position=projectionMatrix*mvPosition;
    #include <fog_vertex>
    }`,
    fragmentShader: `varying vec3 w;uniform float uTime;uniform sampler2D uNoise;
    #include <fog_pars_fragment>
    void main(){float a=texture2D(uNoise,w.xz*.006+vec2(uTime*.008,0.)).r;float b=texture2D(uNoise,w.xz*vec2(.02,.05)-vec2(uTime*.03,uTime*.015)).a;
     vec3 c=mix(vec3(.06,.10,.19),vec3(.16,.27,.38),smoothstep(.35,.7,a));
     vec2 d=normalize(w.xz-cameraPosition.xz);float s=pow(max(dot(d,normalize(vec2(-.82,.44))),0.),18.);
     c+=vec3(1.5,.72,.22)*s*smoothstep(.52,.74,b+a*.25);c=mix(c,vec3(.62,.30,.24),smoothstep(150.,900.,distance(w.xz,cameraPosition.xz))*.7);
     gl_FragColor=vec4(c,1.);
     #include <tonemapping_fragment>
     #include <colorspace_fragment>
     #include <fog_fragment>
    }`,
  }));
}

export function buildLand(scene) {
  const add = (m) => { scene.add(m); return m; };
  add(new THREE.Mesh(terrain(), solidMat)); add(new THREE.Mesh(far(), solidMat)); add(sea());
  const roadGeo = bake(ribbon(() => [[-6, 0.02], [-3, 0], [0, 0], [3, 0], [6, 0.02]], () => [1, 1, 1]));
  add(new THREE.Mesh(roadGeo, new THREE.MeshBasicMaterial({ map: roadPicture(), vertexColors: true })));
  add(new THREE.Mesh(verge(1), solidMat)); add(new THREE.Mesh(verge(-1), solidMat)); add(startLine());
  // in the full look the karts throw shadows onto the road
  const shade = add(new THREE.Mesh(roadGeo, new THREE.ShadowMaterial({ opacity: 0.36, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 })));
  shade.receiveShadow = true;
  return { shade };
}
