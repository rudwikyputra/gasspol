// Plants, flags and kites: real geometry with vertex colours, bent by a wind shader.
import * as THREE from 'three';
import { rng } from '../../common.js';
const col = (h) => new THREE.Color(h);
export class Geo {
  constructor() { this.p = []; this.n = []; this.c = []; this.w = []; this.i = []; }
  v(p, n, c, w = 0) { this.p.push(p.x, p.y, p.z); this.n.push(n.x, n.y, n.z); this.c.push(c.r, c.g, c.b); this.w.push(w); return this.p.length / 3 - 1; }
  tri(a, b, c) { this.i.push(a, b, c); }
  quad(a, b, c, d) { this.i.push(a, b, c, a, c, d); }
  done() { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3)); g.setAttribute('sway', new THREE.Float32BufferAttribute(this.w, 1)); g.setIndex(this.i); return g; }
}
const V = (x, y, z) => new THREE.Vector3(x, y, z), UP = V(0, 1, 0);
export function tube(g, pts, radii, cols, seg = 7, sway = () => 0) {
  let prev = null;
  pts.forEach((p, k) => {
    const t = pts[Math.min(k + 1, pts.length - 1)].clone().sub(pts[Math.max(k - 1, 0)]).normalize(), a = V(0, 0, 1).cross(t).normalize(), b = t.clone().cross(a), ring = [];
    for (let s = 0; s <= seg; s++) { const q = s / seg * Math.PI * 2, n = a.clone().multiplyScalar(Math.cos(q)).addScaledVector(b, Math.sin(q)); ring.push(g.v(p.clone().addScaledVector(n, radii[k]), n, cols[k], sway(k / (pts.length - 1)))); }
    if (prev) for (let s = 0; s < seg; s++) g.quad(prev[s], prev[s + 1], ring[s + 1], ring[s]);
    prev = ring;
  });
}
export function palm(seed, lo = false) {
  const g = new Geo(), R = rng(seed), H = 6.4 + R() * 1.6, lean = 1.4 + R() * 1.3, pts = [], rad = [], cs = [], K = lo ? 9 : 22;
  for (let k = 0; k <= K; k++) { const t = k / K; pts.push(V(lean * t * t, H * t, .25 * Math.sin(t * 3))); rad.push((.27 - .13 * t + (t < .1 ? .16 * (1 - t * 10) : 0)) * (k % 2 ? 1 : 1.13)); cs.push(col(k % 2 ? '#9a7250' : '#c39a6e').multiplyScalar(.75 + .35 * t)); }
  tube(g, pts, rad, cs, lo ? 4 : 7, t => t * t * .5);
  const top = pts[K], F = lo ? 10 : 13;
  for (let f = 0; f < F; f++) {
    const az = f / F * 6.283 + R() * .3, len = 3.1 + R() * .9, lift = f % 3 === 0 ? 1.15 : f % 3 === 1 ? .55 : .05, dir = V(Math.cos(az), 0, Math.sin(az)), side = V(-dir.z, 0, dir.x), M = lo ? 7 : 15, wide = lo ? 2.1 : 1;
    const spine = t => top.clone().addScaledVector(dir, len * t * (1 - .18 * t)).add(V(0, lift * t * 1.9 - (1.5 + lift) * t * t * 1.35 + .1, 0));
    const base = col(['#2f9e4f', '#57b646', '#87c94a'][f % 3]);
    for (let m = 0; m < M; m++) {
      const t = .06 + m / M * .94, p = spine(t), q = spine(Math.min(1, t + .07 * wide)), ll = 1.05 * Math.sin(Math.PI * Math.min(1, .16 + t * .86)) ** .7 + .06;
      for (const s of [-1, 1]) {
        const tip = p.clone().addScaledVector(side, s * ll * .86).addScaledVector(dir, ll * .45).add(V(0, -.38 * ll, 0)), mid = p.clone().lerp(tip, .5).add(V(0, .06, 0)).addScaledVector(dir, .10);
        const n = UP.clone().addScaledVector(side, s * .45).normalize(), c0 = base.clone().multiplyScalar(.62 + .2 * t), c1 = base.clone().lerp(col('#d6e86a'), .28 + .3 * t);
        const a = g.v(p, n, c0, .5 + t * .6), b = g.v(q, n, c0, .5 + t * .65), c = g.v(mid, n, base, .6 + t * .8), d = g.v(tip, n, c1, .7 + t); g.tri(a, c, b); g.tri(b, c, d);
      }
    }
  }
  for (let k = 0; k < (lo ? 0 : 4); k++) { const a = k * 1.6 + 1, c = top.clone().add(V(Math.cos(a) * .27, -.18, Math.sin(a) * .27)), sp = new THREE.IcosahedronGeometry(.19, 1), P = sp.attributes.position; for (let i = 0; i < P.count; i += 3) { const id = [0, 1, 2].map(j => { const n = V().fromBufferAttribute(P, i + j).normalize(); return g.v(c.clone().addScaledVector(n, .19), n, col('#e08a2e').multiplyScalar(.7 + .4 * n.y), .5); }); g.tri(...id); } }
  return g.done();
}
// a tree or bush whose canopy is many small leaves lit as one soft volume
export function leafy(seed, { trunk = 2.2, r = 1.7, leaves = 420, pal = ['#1f7a48', '#4ea83f', '#a5d04a'], size = .34, flowers = null, blobs = 5 } = {}) {
  const g = new Geo(), R = rng(seed), C = [];
  for (let b = 0; b < blobs; b++) { const a = b / blobs * 6.283 + R(), q = b ? r * .62 : 0; C.push([V(Math.cos(a) * q, trunk + r * .75 + (b ? (R() - .5) * r * .7 : r * .45), Math.sin(a) * q), r * (b ? .55 + R() * .18 : .72)]); }
  if (trunk > .2) for (let b = 0; b < Math.min(4, blobs); b++) { const e = C[b][0], m = V(e.x * .2, trunk * .7, e.z * .2); tube(g, [V(0, -.4, 0), V(0, trunk * .35, 0), m, e], [.26, .17, .13, .05], ['#6b4a35', '#7f5a40', '#7f5a40', '#4d3a2a'].map(col), 6, t => t * .2); }
  const cen = V(0, trunk + r * .75, 0), lo = trunk, hi = trunk + r * 1.9;
  for (let l = 0; l < leaves; l++) {
    const [c, br] = C[Math.floor(R() * C.length)], z = R() * 2 - 1, a = R() * 6.283, s = Math.sqrt(1 - z * z), d = V(s * Math.cos(a), z, s * Math.sin(a)), p = c.clone().addScaledVector(d, br * (.78 + .26 * R()));
    if (C.some(([o, q]) => o !== c && p.distanceTo(o) < q * .72)) continue;
    const n = d.clone().multiplyScalar(.75).add(p.clone().sub(cen).normalize().multiplyScalar(.6)).normalize(), y = (p.y - lo) / (hi - lo), sh = Math.min(1, Math.max(0, y * .8 + .28 * d.y + .12 * R()));
    const fl = flowers && R() < .42 && d.y > -.3, cc = fl ? col(flowers[Math.floor(R() * flowers.length)]) : col(pal[0]).lerp(col(pal[1]), Math.min(1, sh * 2)).lerp(col(pal[2]), Math.max(0, sh * 2 - 1));
    const sz = size * (.75 + .6 * R()), t1 = V(R() - .5, R() - .5, R() - .5).cross(d).normalize(), t2 = d.clone().cross(t1).addScaledVector(d, .35 + .3 * R()).normalize(), dk = cc.clone().multiplyScalar(.72);
    const A = g.v(p.clone().addScaledVector(t2, -sz * .6), n, dk, .4 + y * .5), B = g.v(p.clone().addScaledVector(t1, sz * .42).addScaledVector(d, -.04), n, cc, .5 + y * .5), D = g.v(p.clone().addScaledVector(t1, -sz * .42).addScaledVector(d, -.04), n, cc, .5 + y * .5), E = g.v(p.clone().addScaledVector(t2, sz * .8), n, cc, .6 + y * .6);
    g.tri(A, B, D); g.tri(D, B, E);
  }
  return g.done();
}
export function bigLeaf(seed, c1 = '#16785a', c2 = '#79c653', M = 7) {
  const g = new Geo(), R = rng(seed), F = 11;
  for (let f = 0; f < F; f++) {
    const az = f / F * 6.283 + R() * .5, len = 1.0 + R() * .75, dir = V(Math.cos(az), 0, Math.sin(az)), side = V(-dir.z, 0, dir.x); let prev;
    const a = col(c1), b = col(c2), up = .75 + R() * .7;
    for (let m = 0; m <= M; m++) { const t = m / M, p = dir.clone().multiplyScalar(len * t).add(V(0, up * 2 * t - (up * 1.35 + .35) * t * t, 0)), wd = .30 * len * Math.sin(Math.PI * Math.pow(Math.max(0, t * 1.12 - .12), .8)) ** .8 || 0, n = UP.clone().addScaledVector(dir, .3 * t - .2).normalize(), c = a.clone().lerp(b, t * .8);
      const ids = [g.v(p.clone().addScaledVector(side, wd).add(V(0, .16 * wd, 0)), n.clone().addScaledVector(side, -.3).normalize(), c, t), g.v(p, n, c.clone().lerp(col('#d9ee8a'), .35), t), g.v(p.clone().addScaledVector(side, -wd).add(V(0, .16 * wd, 0)), n.clone().addScaledVector(side, .3).normalize(), c.clone().multiplyScalar(.85), t)];
      if (prev) { g.quad(prev[0], prev[1], ids[1], ids[0]); g.quad(prev[1], prev[2], ids[2], ids[1]); } prev = ids; }
  }
  return g.done();
}
export function grassTuft(seed, blades = 7) {
  const g = new Geo(), R = rng(seed);
  for (let b = 0; b < blades; b++) { const a = R() * 6.283, h = .34 + R() * .34, d = V(Math.cos(a), 0, Math.sin(a)), s = V(-d.z, 0, d.x), o = d.clone().multiplyScalar(R() * .16), n = UP.clone().addScaledVector(d, .25).normalize(), w = (.035 + R() * .02) * (blades < 7 ? 1.9 : 1);
    const c0 = col('#4f9a3a'), c1 = col('#b9d957'); const A = g.v(o.clone().addScaledVector(s, w), n, c0, 0), B = g.v(o.clone().addScaledVector(s, -w), n, c0, 0), M = o.clone().addScaledVector(d, h * .22).add(V(0, h * .62, 0)), C = g.v(M.clone().addScaledVector(s, w * .8), n, c0.clone().lerp(c1, .6), .5), D = g.v(M.clone().addScaledVector(s, -w * .8), n, c0.clone().lerp(c1, .6), .5), T = g.v(o.clone().addScaledVector(d, h * .6).add(V(0, h, 0)), n, c1, 1); g.quad(A, C, D, B); g.tri(C, T, D); }
  return g.done();
}
// tall feather flag on a bending bamboo pole (instance colour tints the cloth)
export function featherFlag() {
  const g = new Geo(), H = 6.6, pole = t => V(.05 + 1.25 * Math.max(0, t - .35) ** 2 * 2.2, H * t - .9 * Math.max(0, t - .6) ** 2 * 2.2, 0), K = 18, w = col('#ffffff'), pts = [], rad = [], cs = [];
  for (let k = 0; k <= K; k++) { pts.push(pole(k / K)); rad.push(.055 - .035 * k / K); cs.push(col('#cfa64a')); }
  tube(g, pts, rad, cs, 5, t => t * t * .5); let prev; const base = g.p.length / 3;
  for (let k = 0; k <= 26; k++) { const t = .10 + k / 26 * .895, p = pole(t), wd = (.95 * (1 - t) ** .55 + .03) * (t < .16 ? .45 + (t - .10) * 9 : 1), row = [];
    for (let j = 0; j <= 4; j++) { const u = j / 4; row.push(g.v(p.clone().add(V(u * wd, -u * .22, 0)), V(0, .1, 1).normalize(), w, .5 * t * t + u * 1.1)); }
    if (prev) for (let j = 0; j < 4; j++) g.quad(prev[j], prev[j + 1], row[j + 1], row[j]); prev = row; }
  const geo = g.done(), n = geo.attributes.position.count, cl = new Float32Array(n * 2); for (let i = base; i < n; i++) { cl[i * 2] = 1; cl[i * 2 + 1] = ((i - base) % 5) / 4; } geo.setAttribute('cloth', new THREE.BufferAttribute(cl, 2)); return geo;
}
export const wind = { value: 0 };
export function plantMaterial({ amp = .12, glow = .35, cloth = false, sun, light = false } = {}) {
  const m = light ? new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }) : new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .72, side: THREE.DoubleSide, envMapIntensity: .8 });
  m.onBeforeCompile = s => {
    s.uniforms.uT = wind; s.uniforms.uSun = { value: sun };
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>
      attribute float sway; uniform float uT; varying vec3 vW2; ${cloth ? 'attribute vec2 cloth; varying vec2 vCl; varying float vYy;' : ''}`)
      .replace('#include <begin_vertex>', `vec3 transformed = position;
      ${cloth ? 'vCl = cloth; vYy = position.y;' : ''}
      vec3 wp0 = vec3(0.);
      #ifdef USE_INSTANCING
        wp0 = instanceMatrix[3].xyz;
      #endif
      float ph = wp0.x * .21 + wp0.z * .17;
      transformed.x += sway * ${amp.toFixed(3)} * (sin(uT * 1.7 + ph) + .45 * sin(uT * 4.1 + ph * 2. + position.y * 1.3));
      transformed.z += sway * ${amp.toFixed(3)} * (.7 * sin(uT * 1.3 + ph * 1.7) + ${cloth ? '1.5 * sin(uT * 6. - position.x * 4. + position.y * 1.7 + ph)' : '.4 * sin(uT * 3.3 + position.x * 2.)'});`)
      .replace('#include <project_vertex>', `#include <project_vertex>
      vW2 = -mvPosition.xyz;`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
      uniform vec3 uSun; varying vec3 vW2; ${cloth ? 'varying vec2 vCl; varying float vYy;' : ''}`)
      .replace('#include <color_fragment>', cloth ? `
      { vec3 base = vColor.rgb; float band = step(.5, fract(vYy * .62)); float dia = abs(fract(vYy * .62 * 2.) - .5) + abs(vCl.y - .5);
        vec3 c = mix(vec3(1., .86, .58), base, step(.42, dia)); c = mix(c, base * .55, step(vCl.y, .10)); diffuseColor.rgb *= mix(vec3(.62, .40, .10), c, vCl.x); }` : '#include <color_fragment>')
      .replace('#include <normal_fragment_begin>', 'vec3 normal = normalize(vNormal); vec3 nonPerturbedNormal = normal;')
      .replace('#include <aomap_fragment>', `
      { vec3 sv = normalize((viewMatrix * vec4(uSun, 0.)).xyz); float back = pow(clamp(dot(normalize(vW2), -sv) * .5 + .5, 0., 1.), 3.);
        reflectedLight.indirectDiffuse += diffuseColor.rgb * vec3(1., .86, .45) * back * ${glow.toFixed(2)}; }`);
  };
  m.customProgramCacheKey = () => 'plant' + amp + glow + cloth + light;
  return m;
}
