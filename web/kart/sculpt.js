// sculpt.js: small "digital clay" kit. Shapes are signed distance functions that melt into each
// other, turned into one smooth skinned mesh. Units are metres-ish, +Z is forward, +X is the character's left.
import * as THREE from 'three';

const { sqrt, abs, max, min, exp } = Math;
const cl = (x, a = 0, b = 1) => (x < a ? a : x > b ? b : x);
const lin = (hex) => { const c = new THREE.Color(hex); return [c.r, c.g, c.b]; };
export const V = (a) => new THREE.Vector3(a[0], a[1], a[2]);

function rotM(r) { // inverse rotation matrix rows from euler XYZ
  const m = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(...r)).transpose().elements;
  return [m[0], m[4], m[8], m[1], m[5], m[9], m[2], m[6], m[10]];
}
function local(c, rot, f) {
  if (!rot) return (x, y, z) => f(x - c[0], y - c[1], z - c[2]);
  const m = rotM(rot);
  return (x, y, z) => { x -= c[0]; y -= c[1]; z -= c[2];
    return f(m[0] * x + m[1] * y + m[2] * z, m[3] * x + m[4] * y + m[5] * z, m[6] * x + m[7] * y + m[8] * z); };
}
const ellF = (r) => (x, y, z) => {
  const a = x / r[0], b = y / r[1], c = z / r[2], k0 = sqrt(a * a + b * b + c * c);
  if (k0 < 1e-6) return -min(r[0], r[1], r[2]);
  const d = a / r[0], e = b / r[1], f = c / r[2];
  return k0 * (k0 - 1) / sqrt(d * d + e * e + f * f);
};
// ---- shapes. bone = name of the bone it follows. o = {k: blend radius, rot, soft}
export const cap = (bone, a, b, ra, rb, color, o = {}) => {
  const bx = b[0] - a[0], by = b[1] - a[1], bz = b[2] - a[2], l2 = bx * bx + by * by + bz * bz || 1e-9;
  return { bone, color, k: .03, ...o, bc: [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2], br: sqrt(l2) / 2 + max(ra, rb),
    f: (x, y, z) => { const px = x - a[0], py = y - a[1], pz = z - a[2], t = cl((px * bx + py * by + pz * bz) / l2);
      const dx = px - bx * t, dy = py - by * t, dz = pz - bz * t; return sqrt(dx * dx + dy * dy + dz * dz) - (ra + (rb - ra) * t); } };
};
export const ell = (bone, c, r, color, o = {}) => ({ bone, color, k: .03, ...o, bc: c, br: max(...r), f: local(c, o.rot, ellF(r)) });
export const box = (bone, c, h, r, color, o = {}) => ({ bone, color, k: .02, ...o, bc: c, br: sqrt(h[0] ** 2 + h[1] ** 2 + h[2] ** 2),
  f: local(c, o.rot, (x, y, z) => { x = abs(x) - h[0] + r; y = abs(y) - h[1] + r; z = abs(z) - h[2] + r;
    const X = max(x, 0), Y = max(y, 0), Z = max(z, 0); return sqrt(X * X + Y * Y + Z * Z) + min(max(x, y, z), 0) - r; }) });
export const cyl = (bone, c, rad, h, r, color, o = {}) => ({ bone, color, k: .02, ...o, bc: c, br: sqrt(rad * rad + h * h), // axis Y
  f: local(c, o.rot, (x, y, z) => { const a = sqrt(x * x + z * z) - rad + r, b = abs(y) - h + r; const A = max(a, 0), B = max(b, 0); return sqrt(A * A + B * B) + min(max(a, b), 0) - r; }) });
export const tor = (bone, c, R, r, color, o = {}) => ({ bone, color, k: .01, ...o, bc: c, br: R * max(1, o.sx || 1) + r, // axis Y
  f: local(c, o.rot, (x, y, z) => { x /= (o.sx || 1); const q = sqrt(x * x + z * z) - R; return sqrt(q * q + y * y * (o.sy || 1)) - r; }) });
export const smile = (bone, c, r, lift, color, o = {}) => { const A = ellF(r), B = ellF([r[0] * 1.35, r[1] * (o.b || 1.2), r[2] * 2]);
  return { bone, color, k: .008, ...o, bc: c, br: max(...r), f: local(c, o.rot, (x, y, z) => max(A(x, y, z), -B(x, y - lift, z))) }; };
// smooth tube through points; bone may be an array (one bone per segment)
export const line = (bone, pts, ra, rb, color, o = {}) => {
  const n = pts.length - 1, B = [].concat(bone), S = 5, seg = [], g = (i) => pts[cl(i, 0, n)];
  const at = (i, t) => [0, 1, 2].map((a) => { const p0 = i ? g(i - 1)[a] : 2 * g(0)[a] - g(1)[a], p1 = g(i)[a], p2 = g(i + 1)[a], p3 = i + 2 > n ? 2 * g(n)[a] - g(n - 1)[a] : g(i + 2)[a]; return .5 * (2 * p1 + (p2 - p0) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t * t + (3 * p1 - p0 - 3 * p2 + p3) * t * t * t); });
  for (let i = 0; i < n; i++) for (let q = 0; q < (n > 1 ? S : 1); q++) { const s = n > 1 ? S : 1, u = (i + q / s) / n, v = (i + (q + 1) / s) / n; seg.push(cap(B[min(i, B.length - 1)], at(i, q / s), at(i, (q + 1) / s), ra + (rb - ra) * u, ra + (rb - ra) * v, color)); }
  const lo = [0, 1, 2].map((a) => min(...seg.map((s) => s.bc[a] - s.br))), hi = [0, 1, 2].map((a) => max(...seg.map((s) => s.bc[a] + s.br)));
  const parts = [...new Set(B)].map((b) => { const l = seg.filter((s) => s.bone === b); return { bone: b, f: (x, y, z) => { let d = 9; for (const s of l) { const a = x - s.bc[0], b2 = y - s.bc[1], c = z - s.bc[2]; if (sqrt(a * a + b2 * b2 + c * c) - s.br > d) continue; d = min(d, s.f(x, y, z)); } return d; } }; });
  return { bone: B[0], color, k: .03, ...o, parts, bc: lo.map((v, a) => (v + hi[a]) / 2), br: sqrt(lo.reduce((q, v, a) => q + (hi[a] - v) ** 2, 0)) / 2, f: parts.length === 1 ? parts[0].f : (x, y, z) => { let d = 9; for (const q of parts) d = min(d, q.f(x, y, z)); return d; } };
};
// a thin skin over a whole set of shapes, kept only where region(x,y,z) < 0 (stripes, flames)
export const wrap = (bone, prims, region, color, grow = .005) => { const C = compile(prims), bc = C.lo.map((v, a) => (v + C.hi[a]) / 2); return { bone, color, k: .001, bc, br: sqrt(C.lo.reduce((q, v, a) => q + (C.hi[a] - v) ** 2, 0)) / 2, f: (x, y, z) => { const r = region(x, y, z); return r > .05 ? r : max(C.dist(x, y, z) - grow, r); } }; };
// keep only the part of shape a that lies inside shape b (decals, soles, trims)
export const both2 = (a, b, grow = .003) => ({ ...a, k: a.k, f: (x, y, z) => max(a.f(x, y, z) - grow, b.f(x, y, z)), bc: b.bc, br: b.br, color: b.color });
export const cut = (p) => Array.isArray(p) ? p.map(cut) : ({ ...p, op: 1 });                       // carve away (its colour tints the carved wall)
export const paint = (p, soft = .01) => Array.isArray(p) ? p.map((q) => paint(q, soft)) : ({ ...p, op: 2, soft });    // colour only

export function compile(prims, disp, soft0 = 0) {
  const P = prims.flat(9).filter(Boolean).map((p) => ({ ...p, col: lin(p.color || '#888') }));
  const solid = P.filter((p) => !p.op), cuts = P.filter((p) => p.op === 1), paints = P.filter((p) => p.op === 2);
  const near = (p, x, y, z) => { const a = x - p.bc[0], b = y - p.bc[1], c = z - p.bc[2]; return sqrt(a * a + b * b + c * c) - p.br; };
  const dist = (x, y, z) => {
    let d = 9;
    for (const p of solid) { if (near(p, x, y, z) > d + p.k) continue; const e = p.f(x, y, z), k = p.k, h = max(k - abs(d - e), 0) / k; d = min(d, e) - h * h * k * .25; }
    for (const p of cuts) { if (near(p, x, y, z) > -d + p.k) continue; const e = -p.f(x, y, z), k = p.k, h = max(k - abs(d - e), 0) / k; d = max(d, e) + h * h * k * .25; }
    return disp ? d + disp(x, y, z) : d;
  };
  const color = (x, y, z, out) => {
    let d = 9, r = 0, g = 0, b = 0;
    for (const p of solid) { const e = p.f(x, y, z), k = p.k, h = cl(.5 + .5 * (d - e) / (k * (p.edge || 1))); const s = h * h * (3 - 2 * h);
      r += (p.col[0] - r) * s; g += (p.col[1] - g) * s; b += (p.col[2] - b) * s; const q = max(k - abs(d - e), 0) / k; d = min(d, e) - q * q * k * .25; }
    for (const p of cuts) { const s = cl(.5 - p.f(x, y, z) / .008); r += (p.col[0] - r) * s; g += (p.col[1] - g) * s; b += (p.col[2] - b) * s; }
    for (const p of paints) { let s = cl(.5 - .5 * p.f(x, y, z) / max(p.soft, soft0)); s = s * s * (3 - 2 * s) * (p.a ?? 1); r += (p.col[0] - r) * s; g += (p.col[1] - g) * s; b += (p.col[2] - b) * s; }
    out[0] = r; out[1] = g; out[2] = b;
  };
  let lo = [9, 9, 9], hi = [-9, -9, -9];
  for (const p of solid) for (let i = 0; i < 3; i++) { lo[i] = min(lo[i], p.bc[i] - p.br); hi[i] = max(hi[i], p.bc[i] + p.br); }
  return { solid, dist, color, lo, hi };
}

// Turn one layer into a BufferGeometry. boneIndex maps names to indices; occ = other layers that cast baked occlusion.
export function mesh(layer, cell, boneIndex, occ) {
  if (layer.geom) return layer.geom();
  const c = layer.c || (layer.c = compile(layer.prims, layer.disp, cell * .8)), { dist, lo, hi } = c, pad = cell * 3 + (layer.pad || 0);
  const n = [0, 1, 2].map((i) => Math.ceil((hi[i] - lo[i] + 2 * pad) / cell) + 1), o = lo.map((v) => v - pad), [nx, ny, nz] = n;
  const F = new Float32Array(nx * ny * nz).fill(1), B = 6, br = B * cell * .5 * 1.7321;
  const id = (i, j, k) => i + nx * (j + ny * k);
  const act = [];
  for (let k = 0; k < nz; k += B) for (let j = 0; j < ny; j += B) for (let i = 0; i < nx; i += B) {
    const d = dist(o[0] + (i + B / 2) * cell, o[1] + (j + B / 2) * cell, o[2] + (k + B / 2) * cell), on = abs(d) < br * 1.35 + (layer.pad || 0); // SDFs are approximate: keep slack
    if (on) act.push([i, j, k]);
    const I = min(i + B, nx), Jm = min(j + B, ny), K = min(k + B, nz);
    for (let kk = k; kk < K; kk++) for (let jj = j; jj < Jm; jj++) for (let ii = i; ii < I; ii++)
      F[id(ii, jj, kk)] = on ? dist(o[0] + ii * cell, o[1] + jj * cell, o[2] + kk * cell) : d;
  }
  const vid = new Int32Array(nx * ny * nz).fill(-1), pos = [], idx = [];
  const E = [[0, 1], [0, 2], [0, 4], [1, 3], [1, 5], [2, 3], [2, 6], [3, 7], [4, 5], [4, 6], [5, 7], [6, 7]], v = new Float32Array(8);
  // cells just outside an active block can straddle its border, so widen by one
  const cells = (fn) => { for (const [i, j, k] of act) for (let kk = max(k - 1, 0); kk < min(k + B, nz - 1); kk++) for (let jj = max(j - 1, 0); jj < min(j + B, ny - 1); jj++) for (let ii = max(i - 1, 0); ii < min(i + B, nx - 1); ii++) fn(ii, jj, kk); };
  cells((i, j, k) => {
    const q = id(i, j, k); if (vid[q] >= 0) return; let m = 0;
    for (let e = 0; e < 8; e++) { v[e] = F[id(i + (e & 1), j + ((e >> 1) & 1), k + (e >> 2))]; if (v[e] < 0) m |= 1 << e; }
    if (m === 0 || m === 255) return;
    let x = 0, y = 0, z = 0, c2 = 0;
    for (const [a, b] of E) { if ((v[a] < 0) === (v[b] < 0)) continue; const t = v[a] / (v[a] - v[b]);
      x += (a & 1) + ((b & 1) - (a & 1)) * t; y += ((a >> 1) & 1) + (((b >> 1) & 1) - ((a >> 1) & 1)) * t; z += (a >> 2) + ((b >> 2) - (a >> 2)) * t; c2++; }
    vid[q] = pos.length / 3; pos.push(o[0] + (i + x / c2) * cell, o[1] + (j + y / c2) * cell, o[2] + (k + z / c2) * cell);
  });
  const done = new Uint8Array(nx * ny * nz);
  cells((i, j, k) => {
    const q = id(i, j, k); if (done[q]) return; done[q] = 1; const a = F[q] < 0;
    const quad = (A, B2, C, D, f) => { if (A < 0 || B2 < 0 || C < 0 || D < 0) return; f ? idx.push(A, B2, C, A, C, D) : idx.push(A, C, B2, A, D, C); };
    if (j && k && a !== F[q + 1] < 0) quad(vid[id(i, j - 1, k - 1)], vid[id(i, j, k - 1)], vid[q], vid[id(i, j - 1, k)], a);
    if (i && k && a !== F[q + nx] < 0) quad(vid[id(i - 1, j, k - 1)], vid[id(i - 1, j, k)], vid[q], vid[id(i, j, k - 1)], a);
    if (i && j && a !== F[q + nx * ny] < 0) quad(vid[id(i - 1, j - 1, k)], vid[id(i, j - 1, k)], vid[q], vid[id(i - 1, j, k)], a);
  });
  const N = pos.length / 3, P = new Float32Array(pos), Nn = new Float32Array(N * 3), C = new Float32Array(N * 3), SI = new Uint16Array(N * 4), SW = new Float32Array(N * 4);
  const h = cell * .6, out = [0, 0, 0], occl = (x, y, z) => { let d = dist(x, y, z); if (occ) for (const l of occ) if (l !== layer && l.prims) d = min(d, (l.c || (l.c = compile(l.prims, l.disp, (l.cell || .012) * .8))).dist(x, y, z)); return d; };
  const wp = c.solid.flatMap((p) => p.parts || [p]), names = [...new Set(wp.map((p) => p.bone))], S = layer.soft || .022;
  for (let q = 0; q < N; q++) {
    let x = P[q * 3], y = P[q * 3 + 1], z = P[q * 3 + 2], gx, gy, gz, l;
    for (let it = 0; it < 2; it++) {
      gx = dist(x + h, y, z) - dist(x - h, y, z); gy = dist(x, y + h, z) - dist(x, y - h, z); gz = dist(x, y, z + h) - dist(x, y, z - h); l = sqrt(gx * gx + gy * gy + gz * gz) || 1;
      gx /= l; gy /= l; gz /= l; if (it) break; const d = cl(dist(x, y, z), -cell * .4, cell * .4); x -= gx * d; y -= gy * d; z -= gz * d;
    }
    P[q * 3] = x; P[q * 3 + 1] = y; P[q * 3 + 2] = z; Nn[q * 3] = gx; Nn[q * 3 + 1] = gy; Nn[q * 3 + 2] = gz;
    let a = 0; for (const [s, w] of [[.018, 1.2], [.05, .9], [.11, .55]]) a += w * max(0, s - occl(x + gx * s, y + gy * s, z + gz * s)) / s;
    const ao = 1 - .62 * cl(a * .5); c.color(x, y, z, out);
    // shadowed clay goes warmer/darker rather than grey
    C[q * 3] = out[0] * Math.pow(ao, .85); C[q * 3 + 1] = out[1] * ao; C[q * 3 + 2] = out[2] * Math.pow(ao, .95);
    if (names.length === 1) { SI[q * 4] = boneIndex(names[0]); SW[q * 4] = 1; continue; }
    const D = {}; let dm = 9; for (const p of wp) { const d = p.f(x, y, z); if (!(D[p.bone] < d)) D[p.bone] = d; if (d < dm) dm = d; }
    const W = names.map((b) => [boneIndex(b), exp(-(D[b] - dm) / S)]).sort((A, B3) => B3[1] - A[1]).slice(0, 4), sw = W.reduce((s, w) => s + w[1], 0);
    W.forEach((w, i) => { SI[q * 4 + i] = w[0]; SW[q * 4 + i] = w[1] / sw; });
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.BufferAttribute(Nn, 3)); g.setAttribute('color', new THREE.BufferAttribute(C, 3));
  if (boneIndex.skin) { g.setAttribute('skinIndex', new THREE.BufferAttribute(SI, 4)); g.setAttribute('skinWeight', new THREE.BufferAttribute(SW, 4)); }
  if (layer.fur) { const f = new Float32Array(N).fill(1); for (let q = 0; q < N; q++) for (const b of layer.bald || []) f[q] = min(f[q], cl(b.f(P[q * 3], P[q * 3 + 1], P[q * 3 + 2]) / .03)); g.setAttribute('furLen', new THREE.BufferAttribute(f, 1)); }
  g.setIndex(N > 65535 ? new THREE.BufferAttribute(new Uint32Array(idx), 1) : new THREE.BufferAttribute(new Uint16Array(idx), 1));
  return g;
}

// ---- materials: physical base + rim light + tiny procedural surface relief that sticks to the rest pose
const NOISE = `
float h13(vec3 p){p=fract(p*.1031);p+=dot(p,p.zyx+31.32);return fract((p.x+p.y)*p.z);}
float vn(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
return mix(mix(mix(h13(i),h13(i+vec3(1,0,0)),f.x),mix(h13(i+vec3(0,1,0)),h13(i+vec3(1,1,0)),f.x),f.y),mix(mix(h13(i+vec3(0,0,1)),h13(i+vec3(1,0,1)),f.x),mix(h13(i+vec3(0,1,1)),h13(i+vec3(1,1,1)),f.x),f.y),f.z);}
float cellN(vec3 p){vec3 i=floor(p),f=fract(p);float a=9.,b=9.;for(int x=-1;x<2;x++)for(int y=-1;y<2;y++)for(int z=-1;z<2;z++){vec3 g=vec3(x,y,z);vec3 o=vec3(h13(i+g),h13(i+g+7.7),h13(i+g+3.3));float d=length(g+o-f);if(d<a){b=a;a=d;}else if(d<b)b=d;}return b-a;}
`;
const RELIEF = {
  none: '0.', cloth: 'vn(p*vec3(22.,48.,22.))*.0022',
  fur: 'vn(p*vec3(190.,46.,190.))*.0034+vn(p*vec3(80.,20.,80.))*.003', skin: 'vn(p*70.)*.0009',
  hide: 'smoothstep(0.,.3,cellN(p*30.+vn(p*18.)*1.4))*.0006+vn(p*vec3(12.,34.,12.))*.0034+vn(p*120.)*.0005', leather: 'smoothstep(0.,.4,cellN(p*120.))*.00022+vn(p*30.)*.0012',
  hair: 'vn(p*62.)*.0062+vn(p*150.)*.0026', feather: 'abs(fract(p.y*17.+vn(p*vec3(26.,3.,26.))*1.3)-.5)*.0042+vn(p*vec3(150.,30.,150.))*.0016', slime: 'vn(p*46.)*.0014', wood: 'vn(p*vec3(90.,90.,5.))*.002', paintjob: '0.',
};
const PRESET = {
  fur: { roughness: .92, sheen: .3, sheenRoughness: .5, rim: .55 }, skin: { roughness: .55, rim: .38, sss: 1 }, hide: { roughness: .74, rim: .4 }, cloth: { roughness: .88, sheen: .08, rim: .22 },
  leather: { roughness: .5, rim: .25, clearcoat: .15 }, hair: { roughness: .62, sheen: .12, rim: .22 }, feather: { roughness: .5, sheen: .15, rim: .3 }, slime: { roughness: .4, clearcoat: .55, clearcoatRoughness: .3, rim: .6, sss: 1 },
  gloss: { roughness: .28, clearcoat: .7, rim: .25, relief: 'none' }, metal: { roughness: .26, metalness: 1, rim: .15, relief: 'none' }, rubber: { roughness: .82, rim: .16, relief: 'none' },
  paintjob: { roughness: .34, metalness: .12, clearcoat: 1, clearcoatRoughness: .06, rim: .18 }, wood: { roughness: .55, clearcoat: .35, rim: .2 },
};
export function material(kind, o = {}) {
  const { rim, sss, relief, ...pr } = { ...PRESET[kind], ...o }, m = new THREE.MeshPhysicalMaterial({ vertexColors: true, ...pr });
  if (pr.sheen) m.sheenColor = new THREE.Color(o.sheenColor || '#ffd9b0');
  const u = { uRim: { value: rim || 0 }, uRimC: { value: new THREE.Color('#cfe4ff') }, uSss: { value: sss ? .16 : 0 } }; m.userData.u = u;
  const rel = RELIEF[relief || kind] || RELIEF.none;
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, u);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vRest;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvRest=position;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vRest;uniform float uRim,uSss;uniform vec3 uRimC;${NOISE}\nfloat relief(vec3 p){return ${rel};}`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>\n${rel === '0.' ? '' : `{vec3 P=-vViewPosition,px=dFdx(P),py=dFdy(P),qx=dFdx(vRest),qy=dFdy(vRest);float w=max(length(qx),length(qy));float fade=1.-smoothstep(.0015,.009,w);
      if(fade>0.){float h0=relief(vRest),hx=relief(vRest+qx)-h0,hy=relief(vRest+qy)-h0;vec3 r1=cross(py,normal),r2=cross(normal,px);float det=dot(px,r1);normal=normalize(abs(det)*normal-fade*sign(det)*(hx*r1+hy*r2));}}`}`)
      .replace('#include <opaque_fragment>', `{vec3 Vd=normalize(vViewPosition);float fr=pow(1.-saturate(dot(normal,Vd)),3.);float up=.35+.65*saturate(normal.y*.6+.5);
      outgoingLight+=uRimC*fr*uRim*up*(.35+diffuseColor.rgb);outgoingLight+=diffuseColor.rgb*vec3(1.,.42,.3)*uSss*pow(1.-saturate(dot(normal,Vd)),1.5);}\n#include <opaque_fragment>`);
  };
  m.customProgramCacheKey = () => 'clay' + (relief || kind);
  return m;
}
