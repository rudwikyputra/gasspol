// cosmetics.js: paint, hats, outfits and glasses of the Adventure shop.
// Paint and outfits are patterns drawn by the material itself (no pictures, no extra draw calls).
// Hats and glasses are one small mesh each, shaped for every driver's own head and hung on the head bone.
import * as THREE from 'three';
import { material } from './sculpt.js';
const { sin, cos, PI, abs, max, min } = Math, TAU = PI * 2;
const lin = (hex) => { const c = new THREE.Color(hex); return [c.r, c.g, c.b]; }, mix = (a, b, t) => a + (b - a) * t;

export const COSMETICS = { paint: ['emas', 'merah-putih', 'hitam', 'batik'], hat: ['caping', 'blangkon', 'helm-balap', 'topi-koki', 'mahkota', 'helm-hitam'], outfit: ['batik', 'jaket-balap', 'rompi-bengkel', 'hitam'], glasses: ['kacamata-hitam', 'goggle'] };
/** same text for the same look: use it in a cache key */
export const lookKey = (k = {}) => ['paint', 'hat', 'outfit', 'glasses'].map((s) => k?.[s] || '').join('/');

// ---------------------------------------------------------------- patterns
/* Each pattern gives two weights: colour = mix(mix(C0, C1, A), C2, B). x, y, z = place on the resting model, w = size of a pixel there,
   v = 0 at the hem and 1 at the shoulder, u = -1..1 across the chest. Floats only, so the checks can run them as plain JS too. */
export const PATTERN_GLSL = `
float gpStep(float e,float x,float w){return smoothstep(e-w,e+w,x);}
float gpBand(float a,float b,float x,float w){return gpStep(a,x,w)*(1.-gpStep(b,x,w));}
float gpKawung(float s,float t,float w){float x=abs(fract(s)-.5);float y=abs(fract(t)-.5);float a=(x+y-.5)*.7071;float b=(x-y)*.7071;float e=sqrt(a*a/.076+b*b/.0225);return (1.-gpStep(1.,e,w*7.))*gpStep(.3,e,w*7.);}
float gpDots(float s,float t,float w){float x=abs(fract(s)-.5);float y=abs(fract(t)-.5);float d=min(sqrt(x*x+y*y),sqrt((x-.5)*(x-.5)+(y-.5)*(y-.5)));return 1.-gpStep(.085,d,w*1.5);}
float gpFar(float v,float avg,float w){return mix(v,avg,smoothstep(.12,.4,w));}
`;
const BATIK = (s, t, n) => ({ a: `gpFar(gpKawung(${s},${t},w*${n}),.42,w*${n})`, b: `gpFar(gpDots(${s},${t},w*${n}),.06,w*${n})` });
const wrapped = (n) => `atan(x,z)*${(n / TAU).toFixed(4)}`;
export const PATTERNS = {
  // wrapped round the length of the kart like a tube, so sides, nose and tail all get whole flowers
  'kart-batik': BATIK('(z+.7*sqrt(x*x+(y-.1)*(y-.1)))*8.', 'atan(x,y-.1)*2.7', '9.'),
  'kart-flag': { a: '1.-gpStep(.335+.03*sin(z*5.),y,w)', b: '0.' },
  'kart-hitam': { a: 'gpBand(.292,.306,y,w)+gpBand(.318,.323,y,w)', b: '0.' },
  'baju-batik': BATIK(wrapped(12), 'v*3.', '10.'),
  'topi-batik': BATIK(wrapped(14), 'y*16.', '16.'),
  // red racing jacket: white chest band, chequers under it, dark zip and hem
  'baju-balap': { a: 'gpBand(.5,.74,v,w*4.)', b: `max(max(gpBand(.3,.5,v,w*4.)*step(.5,fract((floor(${wrapped(24)})+floor(v*10.))*.5)),1.-gpStep(.07,v,w*4.)),step(0.,z)*(1.-gpStep(.035,abs(u),w*5.)))` },
  // orange work vest: yellow reflective braces and belt, silver in their middle
  'baju-bengkel': { a: 'max(gpBand(.18,.42,v,w*4.),gpBand(.42,.72,abs(u),w*5.)*gpStep(.42,v,w*4.))', b: 'max(max(gpBand(.26,.34,v,w*4.),gpBand(.53,.61,abs(u),w*5.)*gpStep(.34,v,w*4.)),step(0.,z)*(1.-gpStep(.03,abs(u),w*5.)))' },
  // black suit with thin red piping
  'baju-hitam': { a: 'max(gpBand(.8,.86,v,w*4.),step(0.,z)*gpStep(0.,v,.01)*(1.-gpStep(.035,abs(u),w*5.)))', b: 'gpStep(0.,v,.01)*(1.-gpStep(.12,v,w*4.))' },
};
const PAINTS = {
  emas: { color: '#eda31c', accent: '#fff0bd', m: { metalness: .82, roughness: .24 } },
  'merah-putih': { color: '#ffffff', accent: '#ffffff', pattern: ['kart-flag', '#d9121f', '#fbf7f0', '#fbf7f0'], accentPattern: ['kart-flag', '#fbf7f0', '#d9121f', '#fbf7f0'], m: { metalness: .05 } },
  hitam: { color: '#ffffff', accent: '#9c1220', pattern: ['kart-hitam', '#16171c', '#c4172a', '#16171c'], m: { metalness: .35, roughness: .42 } },
  batik: { color: '#ffffff', accent: '#d9a441', pattern: ['kart-batik', '#43200f', '#e9c78d', '#b4602a'], m: { metalness: 0, roughness: .4 } },
};
const OUTFITS = { batik: ['baju-batik', '#43200f', '#e9c78d', '#b4602a'], 'jaket-balap': ['baju-balap', '#d3202e', '#f8f3e8', '#17181d'], 'rompi-bengkel': ['baju-bengkel', '#ff6410', '#e3f23c', '#cdd6dc'], hitam: ['baju-hitam', '#17181d', '#b0182a', '#08090b'] };

// ---------------------------------------------------------------- what fits whom
/* All places are on the resting model.
   seat = where a hat sits: middle of the head band, its half widths, tilt (radians, back is minus), n (2 round .. 5 boxy), k height, wide = brim width.
   helm = the skull a helmet covers: middle, half sizes, n, brow = how far down the front edge comes (0 top .. 1 middle), low = how far down the sides and back go (y).
   full = same, for the closed helmet. fold = bones tucked in (size left) under a hat, a wide brim or a helmet, hide = layers taken off.
   eye = middle of a lens, half width and height, turned out by yaw; ear = where the arm ends; strap = band round the head [y, z, rx, rz, n].
   top = body layers an outfit colours, from hem y0 to shoulder y1, half = half chest; all = every layer of the black suit. */
const FIT = {
  nara: { seat: { p: [0, 1.085, -.02], r: [.168, .158], tilt: -.08, k: 1 }, helm: { c: [0, .975, -.01], r: [.226, .218, .23], brow: .9, low: .86 }, full: { c: [0, .965, .0], r: [.225, .225, .225], low: .8 },
    fold: { hat: { puffL: .62, puffR: .62 }, brim: { puffL: .001, puffR: .001 }, helm: { puffL: .001, puffR: .001 } }, hide: {},
    eye: { p: [.077, .957, .176], s: [.062, .05], yaw: .22 }, ear: [.182, .96, .0], strap: [.965, -.015, .2, .185, 2],
    body: { top: [5], hide: [6, 7], all: [5, 10], y0: .565, y1: .725, half: .095, puff: .004 } },
  bimo: { seat: { p: [0, 1.255, .02], r: [.15, .14], tilt: -.1, k: .95 }, helm: { c: [0, 1.125, .035], r: [.24, .236, .225], brow: .74, low: 1.06 }, full: { c: [0, 1.125, .045], r: [.252, .262, .25], low: .93 },
    fold: { hat: { earL: .8, earR: .8 }, helm: { earL: .001, earR: .001 } }, hide: {},
    eye: { p: [.15, 1.142, .25], s: [.064, .05], yaw: .55 }, ear: [.205, 1.16, .02], strap: [1.15, .045, .215, .2, 2],
    body: { top: [3], hide: [], all: [3, 4], y0: .5, y1: .93, half: .29, puff: 0 } },
  kelip: { seat: { p: [0, .765, -.02], r: [.142, .13], tilt: -.12, k: .9, wide: .82 }, helm: { c: [0, .67, -.02], r: [.212, .188, .194], brow: .62, low: .6 }, full: { c: [0, .655, .01], r: [.22, .205, .212], low: .51 },
    fold: { hat: {}, helm: { earL: .001, earR: .001 } }, hide: { hat: [5, 6, 7], helm: [5, 6, 7], goggle: [5, 6, 7] },
    eye: { p: [.108, .655, .188], s: [.09, .082], yaw: .2 }, ear: [.19, .68, -.02], strap: [.68, -.015, .196, .18, 2],
    body: { top: [9], hide: [], all: [9, 8], y0: .25, y1: .43, half: .09, puff: .004 } },
  rangga: { seat: { p: [0, 1.262, -.035], r: [.112, .108], tilt: -.22, k: 1.05 }, helm: { c: [0, 1.195, -.02], r: [.135, .142, .142], brow: .62, low: 1.12 }, full: { c: [0, 1.185, .005], r: [.168, .168, .168], low: 1.04 },
    fold: { hat: { cr0: .001, cr1: .001, cr2: .001, cr3: .001 }, helm: { cr0: .001, cr1: .001, cr2: .001, cr3: .001 } }, hide: {},
    eye: { p: [.104, 1.206, .12], s: [.05, .042], yaw: .64 }, ear: [.118, 1.21, -.03], strap: [1.21, -.0, .122, .13, 2], over: 1.275,
    body: { top: [4], hide: [], all: [4, 6], y0: .57, y1: .95, half: .13, puff: 0 } },
  baut: { seat: { p: [0, 1.135, -.01], r: [.19, .135], tilt: 0, k: .85, n: 3.4 }, helm: { c: [0, .985, -.015], r: [.25, .205, .19], n: 4.5, brow: .5, low: 1.06 }, full: { c: [0, .985, .0], r: [.262, .205, .205], n: 4.5, low: .83 },
    fold: { hat: { antL: .001, antR: .001 }, helm: { antL: .001, antR: .001 } }, hide: {},
    eye: { p: [.083, 1.005, .158], s: [.072, .055], yaw: .04 }, ear: [.232, 1.0, -.01], strap: [1.0, -.01, .238, .172, 5],
    body: { top: [0], hide: [], all: [0, 4], y0: .405, y1: .7, half: .2, puff: 0 } },
  guri: { seat: { p: [.0, .955, -.055], r: [.158, .162], tilt: -.16, k: .95 }, helm: { c: [0, .84, -.045], r: [.232, .222, .25], brow: .6, low: .78 }, full: { c: [0, .825, -.03], r: [.26, .262, .325], low: .62 },
    fold: { hat: {}, helm: {} }, hide: { hat: [6], helm: [6] },
    eye: { p: [.106, .768, .206], s: [.078, .062], yaw: .3 }, ear: [.212, .79, .0], strap: [.785, -.03, .222, .235, 2],
    body: { top: [1], hide: [], all: [1], y0: .345, y1: .5, half: .12, puff: .011, reach: .225 } },
  komo: { seat: { p: [0, 1.085, .05], r: [.128, .128], tilt: -.14, k: .95 }, helm: { c: [0, 1.0, .06], r: [.165, .145, .17], brow: .5, low: .96 }, full: { c: [0, .985, .13], r: [.2, .17, .3], low: .88 },
    fold: { hat: {}, helm: {} }, hide: {},
    eye: { p: [.108, 1.038, .17], s: [.05, .042], yaw: .72 }, ear: [.142, 1.03, .02], strap: [1.035, .05, .15, .15, 2],
    body: { top: [3], hide: [4], all: [3, 5], y0: .5, y1: .78, half: .17, puff: 0 } },
  uta: { seat: { p: [0, 1.04, -.01], r: [.15, .142], tilt: -.08, k: 1 }, helm: { c: [0, .93, -.01], r: [.205, .19, .185], brow: .5, low: .86 }, full: { c: [0, .91, .01], r: [.215, .215, .215], low: .76 },
    fold: { hat: {}, helm: {} }, hide: { hat: [6], helm: [6] },
    eye: { p: [.045, .897, .172], s: [.04, .034], yaw: .2 }, ear: [.178, .925, -.02], strap: [.915, -.01, .175, .165, 2],
    body: { top: [4], hide: [], all: [4, 5], y0: .44, y1: .68, half: .14, puff: .004 } },
};
export const FITTED = Object.keys(FIT);

// ---------------------------------------------------------------- little mesh kit
class Kit {
  constructor() { this.P = []; this.C = []; this.I = []; }
  /** nu x nv patch, f(s, t) = [x, y, z], s and t 0..1; loop closes it in s; col = colour or col(s, t) */
  grid(nu, nv, f, col, loop) {
    const o = this.P.length / 3, w = loop ? nu : nu + 1, c0 = typeof col === 'function' ? null : lin(col);
    for (let j = 0; j <= nv; j++) for (let i = 0; i < w; i++) { this.P.push(...f(i / nu, j / nv)); this.C.push(...(c0 || col(i / nu, j / nv))); }
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = o + j * w + i, b = o + j * w + (i + 1) % w, c = a + w, d = b + w; this.I.push(a, c, b, b, c, d); }
    return this;
  }
  tube(pts, r, col, loop, sides = 6) { // pts = points of the middle line, r = radius or r(t)
    const n = pts.length, V = pts.map((p) => new THREE.Vector3(...p)), up = new THREE.Vector3(0, 1, .01).normalize(), m = loop ? n : n - 1;
    const fr = V.map((p, i) => { const a = V[loop ? (i + n - 1) % n : max(0, i - 1)], b = V[loop ? (i + 1) % n : min(n - 1, i + 1)], t = b.clone().sub(a).normalize(), s = up.clone().cross(t); if (s.lengthSq() < .01) s.set(1, 0, 0).cross(t); s.normalize(); return [s, t.clone().cross(s)]; });
    return this.grid(sides, m, (s, t) => { const i = Math.round(t * m) % n, a = -s * TAU, R = typeof r === 'function' ? r(t) : r, q = V[i].clone().addScaledVector(fr[i][0], cos(a) * R).addScaledVector(fr[i][1], sin(a) * R); return [q.x, q.y, q.z]; }, col, true);
  }
  ball(c, r, col, nu = 10, nv = 6) { return this.grid(nu, nv, (s, t) => [c[0] + r[0] * sin(t * PI) * sin(s * TAU), c[1] + r[1] * cos(t * PI), c[2] + r[2] * sin(t * PI) * cos(s * TAU)], col, true); }
  /** moves everything made so far */
  place(m) { const v = new THREE.Vector3(); for (let i = 0; i < this.P.length; i += 3) { v.set(this.P[i], this.P[i + 1], this.P[i + 2]).applyMatrix4(m); this.P[i] = v.x; this.P[i + 1] = v.y; this.P[i + 2] = v.z; } return this; }
  done() { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(this.P), 3)); g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(this.C), 3)); g.setIndex(this.I); g.computeVertexNormals(); g.computeBoundingSphere(); return g; }
}
const around = (a, n = 2) => { const x = sin(a), z = cos(a), l = (abs(x) ** n + abs(z) ** n) ** (1 / n); return [x / l, z / l]; }; // 0 = front, + = the driver's left
const shades = (list) => list.map(lin);

/* Hats are drawn with a head band of radius 1 at y = 0, then stretched to the driver's seat. prof = [radius, y, colour] from the middle outwards. */
function turned(K, S, prof, N, wave) {
  const n = S.n || 2, u = (S.r[0] + S.r[1]) / 2, C = prof.map((p) => lin(p[2]));
  K.grid(N, prof.length - 1, (s, t) => { const j = Math.round(t * (prof.length - 1)), [r, y] = prof[j], a = s * TAU, d = around(a, n), [f, h] = wave ? wave(a, r, y, j) : [1, 0]; return [d[0] * r * f * S.r[0], (y + h) * u * S.k, d[1] * r * f * S.r[1]]; }, (s, t) => C[Math.round(t * (prof.length - 1))], true);
  return u;
}
const HATS = {
  caping: { mat: 'wood', m: { roughness: .85, clearcoat: 0, side: THREE.DoubleSide }, make(K, S) {
    const w = S.wide || 1, R = 1.9 * w, top = .98, low = -.2, prof = []; for (let i = 0; i <= 9; i++) { const t = i / 9, r = t * R; prof.push([r, mix(top, low, t ** 1.12), i % 2 ? '#d9ac5c' : '#eccb84'], ...(i < 9 && i ? [[r + .015, mix(top, low, t ** 1.12) - .03, '#a9793a']] : [])); }
    prof.push([R + .02, low - .05, '#8f5d2a'], [R - .05, low - .05, '#8f5d2a'], [1.02, .14, '#b98a48'], [1.0, -.1, '#a9793a'], [.96, .12, '#8f5d2a'], [.1, .72, '#8f5d2a']); turned(K, S, prof, 22);
    K.ball([0, top * S.r[0] * S.k + .002, 0], [.016, .012, .016], '#8f5d2a', 8, 4); } },
  blangkon: { mat: 'cloth', pattern: ['topi-batik', '#43200f', '#e3bd80', '#b4602a'], m: { side: THREE.DoubleSide }, make(K, S) {
    const W = '#ffffff', D = '#8a8a8a', u = turned(K, S, [[0, .66, W], [.35, .64, W], [.7, .54, W], [.93, .34, W], [1.0, .2, D], [1.09, .16, W], [1.12, .0, W], [1.1, -.16, W], [1.03, -.2, D], [.98, -.1, D]], 28, (a, r, y, j) => [1 + (j > 4 && j < 8 ? .022 * abs(sin(a * 5)) * max(0, cos(a)) : 0), (j > 4 ? .1 * max(0, cos(a)) ** 2 - .05 * max(0, -cos(a)) : 0) + (j < 5 ? -.03 * cos(a) : 0)]);
    K.ball([0, -.02 * u, -S.r[1] * 1.12], [.05 * u / .16, .045 * u / .16, .04 * u / .16], W, 10, 6);
    for (const s of [-1, 1]) K.tube([[s * .02, -.02 * u, -S.r[1] * 1.2], [s * .32 * u, -.12 * u, -S.r[1] * 1.3], [s * .5 * u, -.42 * u, -S.r[1] * 1.28]], (t) => u * (.11 - .07 * t), W, false, 6); } },
  'topi-koki': { mat: 'cloth', m: { side: THREE.DoubleSide }, make(K, S) {
    const W = '#fffaf0', G = '#d9d2c4'; turned(K, S, [[0, 1.42, W], [.5, 1.4, W], [.95, 1.28, W], [1.2, 1.06, W], [1.2, .84, W], [1.05, .66, G], [1.01, .58, G], [1.05, .54, W], [1.06, .3, W], [1.06, -.08, W], [1.02, -.12, G], [.97, -.02, G]], 32, (a, r, y, j) => [j && j < 6 ? 1 + .075 * cos(a * 8) : 1, j && j < 4 ? .06 * cos(a * 8 + 1) * r + .05 * sin(a) : 0]); } },
  mahkota: { mat: 'gloss', m: { metalness: .45, roughness: .24, side: THREE.DoubleSide }, make(K, S) {
    const G = '#f5b629', L = '#ffd765', D = '#a86a10', u = (S.r[0] + S.r[1]) / 2, n = S.n || 2, N = 40, h = (a) => .3 + .5 * (1 - abs(((a / TAU * 8 + .5) % 1) * 2 - 1)); // eight points, one in front
    const at = (r, a, y) => { const d = around(a, n); return [d[0] * r * S.r[0], y * u * S.k, d[1] * r * S.r[1]]; };
    K.grid(N, 3, (s, t) => at(1.04 + t * .12, s * TAU, mix(-.1, h(s * TAU), t)), (s, t) => lin(t > .9 ? L : G), true); K.grid(N, 1, (s, t) => at(1.08 - t * .1, s * TAU, mix(h(s * TAU), -.1, t)), D, true);
    for (const y of [-.08, .2]) K.tube(Array.from({ length: 28 }, (_, i) => at(1.07 + y * .1, i / 28 * TAU, y)), u * .055, L, true, 5);
    K.grid(20, 4, (s, t) => at(sin(t * PI / 2) * .98, s * TAU, .02 + .5 * cos(t * PI / 2)), '#a3142c', true);
    for (let i = 0; i < 8; i++) { const a = i / 8 * TAU, p = at(1.17, a, .82); K.ball(p, [u * .075, u * .075, u * .075], L, 7, 4); if (i % 2 === 0) K.ball(at(1.1, a, .08), [u * .1, u * .1, u * .1], ['#e2263c', '#23a9c9', '#35b56a', '#23a9c9'][i / 2], 7, 4); } } },
};
/* Helmets wrap the skull itself, so the seat is not used. a = round the head, t = from the crown down. */
function skull(H, grow = 1) { const n = H.n || 2; return (a, th) => { const x = sin(th) * sin(a), y = cos(th), z = sin(th) * cos(a), l = (abs(x) ** n + abs(y) ** n + abs(z) ** n) ** (1 / n); return [H.c[0] + x / l * H.r[0] * grow, H.c[1] + y / l * H.r[1] * grow, H.c[2] + z / l * H.r[2] * grow]; }; }
const downTo = (H, y) => { const at = skull(H); let lo = 0, hi = PI; for (let i = 0; i < 24; i++) { const m = (lo + hi) / 2; if (at(PI / 2, m)[1] > y) lo = m; else hi = m; } return lo; };
/** a strip over the top, front to back, between two sides of the middle: like the painted stripe on a helmet */
function strip(K, H, w, front, back, grow, col) { const n = H.n || 2; K.grid(2, 16, (s, t) => { const th = mix(-front, back, t), x = (s * 2 - 1) * w, y = cos(th), z = -sin(th), l = (abs(x) ** n + abs(y) ** n + abs(z) ** n) ** (1 / n); return [H.c[0] + x / l * H.r[0] * grow, H.c[1] + y / l * H.r[1] * grow, H.c[2] + z / l * H.r[2] * grow]; }, col); }
const HELMS = {
  'helm-balap': { use: 'helm', mat: 'gloss', m: { side: THREE.DoubleSide }, make(K, H) {
    const at = skull(H), brow = Math.acos(1 - H.brow), low = downTo(H, H.low), edge = (a) => { const f = min(1, max(0, (abs(a) - .75) / .75)); return mix(brow, low, f * f * (3 - 2 * f)); }, A = (s) => (s * 2 - 1) * PI, u = H.r[1];
    K.grid(32, 9, (s, t) => at(A(s), t * edge(A(s))), '#f7f2e6', false); strip(K, H, .22, brow - .02, low - .05, 1.012, '#d8202e'); strip(K, H, .075, brow - .02, low - .05, 1.022, '#f7f2e6');
    K.tube(Array.from({ length: 32 }, (_, i) => at(i / 32 * TAU - PI, edge(i / 32 * TAU - PI))), u * .055, '#23262d', true, 6);
    const g = skull(H, 1.05); K.grid(14, 3, (s, t) => { const a = mix(-1.0, 1.0, s), p = g(a, max(.12, brow - .1 - .5 * t)), out = (1 - t) * .16 * u; return [p[0] + sin(a) * out, p[1] + .02 * u + out * .5, p[2] + cos(a) * out]; }, '#1d2b3a'); // visor, pushed up
    for (const s of [-1, 1]) { const p = at(s * 1.35, mix(brow, low, .5) * .92); K.ball(p, [u * .11, u * .11, u * .11], '#d8202e', 8, 5); } } },
  'helm-hitam': { use: 'full', mat: 'gloss', m: { side: THREE.DoubleSide, roughness: .22 }, make(K, H) {
    const at = skull(H), low = downTo(H, H.low), g = skull(H, 1.025), mid = PI / 2 - .06, u = H.r[1];
    K.grid(36, 14, (s, t) => at(s * TAU, t * low), '#15161b', true); K.tube(Array.from({ length: 32 }, (_, i) => at(i / 32 * TAU, low)), u * .06, '#2b2d35', true, 6);
    const pane = (s, t) => { const a = mix(-1.15, 1.15, s), h = .34 * (1 - .35 * abs(a / 1.15) ** 3); return g(a, mid - h + 2 * h * t); }, N = 22;
    K.grid(N, 6, pane, (s, t) => lin(t < .34 ? '#c31c2e' : '#5d0a16')); // visor, with its frame along the same edge
    K.tube([...Array.from({ length: N + 1 }, (_, i) => pane(i / N, 0)), ...Array.from({ length: N + 1 }, (_, i) => pane(1 - i / N, 1))], u * .05, '#050608', true, 5);
    strip(K, H, .05, .85, 1.7, 1.07, '#c31c2e'); strip(K, H, .1, .9, 1.75, 1.02, '#07080a');
    for (const s of [-1, 1]) for (const j of [0, 1, 2]) { const p = g(s * (.24 + j * .13), min(low - .18, mid + .72)); K.ball(p, [u * .035, u * .09, u * .035], '#8b1220', 6, 4); } } },
};

/* Glasses: sv = -1..1 for the side. The lens is a rounded plate, slightly domed, turned outwards with the eye. */
function lens(K, E, s, k, n, dome, col, up = 0) { // returns the outline, so the frame can follow it
  const y = s * E.yaw, cy = cos(y), sy = sin(y), at = (a, r, d) => { const q = around(a, n), x = q[0] * r * E.s[0] * k, v = q[1] * r * E.s[1] * k + up; return [s * E.p[0] + x * cy + d * sy, E.p[1] + v, E.p[2] - x * sy + d * cy]; };
  K.grid(20, 3, (q, t) => at(-q * TAU, t, dome * (1 - t * t)), col, true); return Array.from({ length: 20 }, (_, i) => at(i / 20 * TAU, 1, 0)); }
const outer = (ring, s) => ring.reduce((a, p) => (p[0] * s > a[0] * s ? p : a)), inner = (ring, s) => ring.reduce((a, p) => (p[0] * s < a[0] * s ? p : a));
const GLASSES = {
  'kacamata-hitam': { mat: 'gloss', m: { roughness: .12, side: THREE.DoubleSide }, make(K, F) {
    const E = F.eye, u = E.s[1], ins = []; for (const s of [-1, 1]) { const ring = lens(K, E, s, 1, 3.2, u * .16, (q, t) => lin(t > .7 ? '#1c2230' : '#0c0f16')), o = outer(ring, s), e = [s * F.ear[0], F.ear[1], F.ear[2]]; K.tube(ring, u * .1, '#0a0b0e', true, 5); ins.push(inner(ring, s));
      const top = [o[0], o[1] + u * .45, o[2]]; K.tube([top, [mix(top[0], e[0], .3) + s * .012, mix(top[1], e[1], .3), mix(top[2], e[2], .3)], [mix(top[0], e[0], .7) + s * .01, mix(top[1], e[1], .7), mix(top[2], e[2], .7)], e], u * .1, '#0a0b0e', false, 5); }
    bridge(K, F, ins, u * .1, '#0a0b0e', u * .4); } },
  goggle: { mat: 'gloss', m: { roughness: .2, side: THREE.DoubleSide }, make(K, F) {
    const E = F.eye, u = E.s[1], ins = []; let side; for (const s of [-1, 1]) { const ring = lens(K, E, s, 1, 2.3, u * .3, (q, t) => lin(t < .4 ? '#7fe6ea' : '#1c8fa6')); K.tube(ring, u * .24, '#8a4a22', true, 7); K.tube(ring.map((p) => [p[0] + s * sin(E.yaw) * u * .2, p[1], p[2] + cos(E.yaw) * u * .2]), u * .08, '#e8b65a', true, 5); ins.push(inner(ring, s)); if (s > 0) side = outer(ring, s); }
    bridge(K, F, ins, u * .14, '#5b2f16', 0);
    const [y, zc, rx, rz, n] = F.strap; let a0 = .4; while (a0 < 1.5 && around(a0, n)[0] * rx < side[0] * .985 && zc + around(a0, n)[1] * rz > side[2] - .03) a0 += .02; // from one lens round the back to the other
    K.grid(26, 2, (s, t) => { const a = mix(a0, TAU - a0, s), d = around(a, n), k = min(1, min(s, 1 - s) * 7), P = [d[0] * rx, y + (t - .5) * u * .55, zc + d[1] * rz]; return [mix(side[0] * (s < .5 ? 1 : -1), P[0], k), P[1], mix(side[2], P[2], k)]; }, '#3b2116'); } },
};
function bridge(K, F, [a, b], r, col, lift) { const m = [0, F.over || (a[1] + b[1]) / 2 + lift, max(a[2], b[2]) + (F.over ? 0 : .006)]; K.tube([[a[0], a[1] + lift * .6, a[2]], [a[0] * .5, mix(a[1] + lift * .6, m[1], .8), mix(a[2], m[2], .7)], m, [b[0] * .5, mix(b[1] + lift * .6, m[1], .8), mix(b[2], m[2], .7)], [b[0], b[1] + lift * .6, b[2]]], r, col, false, 5); }

const made = new Map(); // every hat is shaped once per driver and then shared
function piece(kind, id, who) {
  const F = FIT[who], key = kind + id + who; let g = made.get(key); const D = kind === 'hat' ? HATS[id] || HELMS[id] : GLASSES[id];
  if (!g) { const K = new Kit(); if (kind === 'hat' && HATS[id]) { const S = F.seat; D.make(K, S); K.place(new THREE.Matrix4().makeRotationX(S.tilt).setPosition(...S.p)); } else D.make(K, kind === 'hat' ? F[D.use] : F); made.set(key, (g = K.done())); }
  const m = material(D.mat, { relief: 'none', ...D.m }); if (D.pattern) setPattern(m, D.pattern);
  const s = new THREE.Mesh(g, m); s.name = `${kind}:${id}`; s.castShadow = true; s.receiveShadow = true; return s;
}

// ---------------------------------------------------------------- patterns on materials
/** L = material.userData.look; adds the pattern to any shader that draws this material (the light look calls it too) */
export function patternShader(s, L) {
  const P = PATTERNS[L.pattern], own = /varying vec3 vRest/.test(s.vertexShader);
  Object.assign(s.uniforms, { uC0: L.uC0, uC1: L.uC1, uC2: L.uC2, uGpBox: L.uGpBox, uGpLow: L.uGpLow, uGpRef: L.uGpRef, uPuff: L.uPuff });
  const maskF = 'float gpMask(float x,float y){return smoothstep(uGpLow-.004,uGpLow+.004,y)*(1.-smoothstep(uGpBox.w-.004,uGpBox.w+.004,abs(x)));}\n';
  s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\nuniform vec4 uGpBox;uniform float uGpLow,uPuff;${own ? '' : 'varying vec3 vRest;'}\n${maskF}`)
    .replace('#include <begin_vertex>', `#include <begin_vertex>\n${own ? '' : 'vRest=position;'}transformed+=normal*uPuff*gpMask(position.x,position.y);`);
  s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nuniform vec3 uC0,uC1,uC2;uniform vec4 uGpBox;uniform float uGpLow,uGpRef;${own ? '' : 'varying vec3 vRest;'}\n${maskF}${PATTERN_GLSL}`)
    .replace('#include <color_fragment>', `#include <color_fragment>
      {float x=vRest.x,y=vRest.y,z=vRest.z;vec3 gpD=fwidth(vRest);float w=max(.0004,.6*max(gpD.x,max(gpD.y,gpD.z)));
      float v=(y-uGpBox.x)/(uGpBox.y-uGpBox.x),u=x/uGpBox.z;float gpA=clamp(${P.a},0.,1.),gpB=clamp(${P.b},0.,1.);
      float gpG=min(dot(diffuseColor.rgb,vec3(.3333))/uGpRef,1.08);
      diffuseColor.rgb=mix(diffuseColor.rgb,mix(mix(uC0,uC1,gpA),uC2,gpB)*gpG,gpMask(x,y));}`);
}
const col3 = (hex) => ({ value: new THREE.Color(hex) });
function setPattern(m, pat, { box = [0, 1, 1, 99], low = -9, ref = 1, puff = 0 } = {}) {
  if (!m.userData.look) { // hook once. The uniform objects stay for good: three.js keeps hold of the ones it first compiled with
    m.userData.look = { pattern: null, uC0: col3('#000000'), uC1: col3('#000000'), uC2: col3('#000000'), uGpBox: { value: new THREE.Vector4(0, 1, 1, 99) }, uGpLow: { value: -9 }, uGpRef: { value: 1 }, uPuff: { value: 0 } };
    const base = m.onBeforeCompile, key = m.customProgramCacheKey;
    m.onBeforeCompile = (s, r) => { base.call(m, s, r); const { pattern, ...u } = m.userData.look; Object.assign(s.uniforms, u); if (pattern) patternShader(s, m.userData.look); };
    m.customProgramCacheKey = () => key.call(m) + '|' + (m.userData.look.pattern || '');
  }
  const L = m.userData.look; L.pattern = pat ? pat[0] : null; // later changes only swap the numbers
  if (pat) { L.uC0.value.set(pat[1]); L.uC1.value.set(pat[2]); L.uC2.value.set(pat[3]); L.uGpBox.value.set(...box); L.uGpLow.value = low; L.uGpRef.value = ref; L.uPuff.value = puff; }
  m.needsUpdate = true;
}
/** how bright the cloth of a layer is where nothing shades it, so any colour can take its place */
function brightness(g) { const c = g.attributes.color, a = []; for (let i = 0; i < c.count; i += 7) a.push((c.getX(i) + c.getY(i) + c.getZ(i)) / 3); a.sort((p, q) => p - q); return max(.02, a[a.length * .7 | 0]); }

// ---------------------------------------------------------------- putting it on
const change = (m, o, keep) => { // remembers how it was
  keep.push([m, { color: m.color.clone(), metalness: m.metalness, roughness: m.roughness }]); if (o.color) m.color.set(o.color); if (o.metalness !== undefined) m.metalness = o.metalness; if (o.roughness !== undefined) m.roughness = o.roughness; };
const takeOff = (o) => { if (o.wearing) for (const f of o.wearing.undo.reverse()) f(); o.wearing = null; };
function wearPaint(kart, id) {
  takeOff(kart); const P = PAINTS[id]; if (!P) return; const keep = [], undo = [];
  for (const [slot, pat] of [['color', P.pattern], ['accent', P.accentPattern]]) for (const m of kart.tints[slot]) { change(m, { color: P[slot], ...P.m }, keep); if (pat) { setPattern(m, pat); undo.push(() => setPattern(m, null)); } }
  undo.push(() => keep.forEach(([m, o]) => { m.color.copy(o.color); m.metalness = o.metalness; m.roughness = o.roughness; })); kart.wearing = { id, undo };
}
function wearClothes(driver, look) {
  const key = lookKey({ ...look, paint: '' }), F = FIT[driver.id]; if (!F || driver.wearing?.key === key) return; takeOff(driver); const undo = [], head = driver.bones.head, layers = driver.group.children.filter((o) => o.isSkinnedMesh && !(o.renderOrder > 0));
  const hide = (list = []) => list.forEach((i) => { const s = layers[i]; if (!s || !s.visible) return; s.visible = false; undo.push(() => { s.visible = true; }); });
  const put = (kind, id) => { const m = piece(kind, id, driver.id); m.position.copy(head.rest).negate(); head.b.add(m); undo.push(() => { head.b.remove(m); m.material.dispose(); }); };
  if (HATS[look.hat] || HELMS[look.hat]) { const how = HELMS[look.hat] ? 'helm' : 'hat'; put('hat', look.hat); hide(F.hide[how]); for (const [n, k] of Object.entries((look.hat === 'caping' && F.fold.brim) || F.fold[how])) { const b = driver.bones[n].b; b.scale.setScalar(k); undo.push(() => b.scale.setScalar(1)); } }
  if (GLASSES[look.glasses] && look.hat !== 'helm-hitam') { put('glasses', look.glasses); if (look.glasses === 'goggle') hide(F.hide.goggle); } // nothing to see behind the closed helmet
  const O = OUTFITS[look.outfit], B = F.body; if (O) {
    hide(B.hide); const suit = look.outfit === 'hitam', vest = look.outfit === 'rompi-bengkel';
    for (const i of suit ? B.all : B.top) { // the suit also covers trousers and straps; everything else stops at the hem, the vest also at the sleeves
      const m = driver.materials[i], main = B.top.includes(i), low = main && (!suit || B.reach) ? B.y0 : -9, reach = !main ? 99 : vest ? B.half * 1.12 : B.reach || 99;
      setPattern(m, O, { box: [B.y0, B.y1, B.half, reach], low, ref: brightness(layers[i].geometry), puff: main ? B.puff : 0 }); undo.push(() => setPattern(m, null)); } }
  driver.wearing = { key, undo };
}
/** Dresses a Kart and a Driver (either may be left out). Call it again to change; {} takes everything off.
    After Kart.paint() call it again, because the driver's own colours and a bought paint share the same materials. */
export function applyLook({ kart, driver }, look) { const L = look || {}; if (kart) wearPaint(kart, L.paint); if (driver) wearClothes(driver, L); }
