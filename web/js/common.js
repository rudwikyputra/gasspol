import * as THREE from 'three';

export const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const lerp = (a, b, t) => a + (b - a) * t;
export const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
export const rng = (s) => () => { s |= 0; s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };

const hash = (x, y) => { let h = Math.imul(x, 374761393) + Math.imul(y, 668265263); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
export function noise(x, y, per = 0) {
  const xi = Math.floor(x), yi = Math.floor(y), fx = x - xi, fy = y - yi;
  const w = (n) => (per ? ((n % per) + per) % per : n);
  const u = fx * fx * fx * (fx * (fx * 6 - 15) + 10), v = fy * fy * fy * (fy * (fy * 6 - 15) + 10);
  const g = (X, Y, dx, dy) => { const a = hash(w(X), w(Y)) * 6.28318; return Math.cos(a) * dx + Math.sin(a) * dy; };
  return 1.4 * lerp(lerp(g(xi, yi, fx, fy), g(xi + 1, yi, fx - 1, fy), u), lerp(g(xi, yi + 1, fx, fy - 1), g(xi + 1, yi + 1, fx - 1, fy - 1), u), v);
}
export const fbm = (x, y, o = 4) => { let s = 0, a = 0.5; for (let i = 0; i < o; i++) { s += a * noise(x, y); x = x * 2.03 + 17.1; y = y * 2.03 + 9.2; a *= 0.5; } return s; };
export const ridge = (x, y, o = 5) => { let s = 0, a = 0.5, p = 1; for (let i = 0; i < o; i++) { let n = 1 - Math.abs(noise(x, y)) * 1.25; n = Math.max(0, n) ** 2; s += a * n * p; p = clamp(n * 1.5); x = x * 2.07 + 31.7; y = y * 2.07 + 11.3; a *= 0.5; } return s; };

/* One tiling texture feeds every surface: soft noise, fine noise, cracks, streaks. */
function noiseTexture() {
  const S = 256, d = new Uint8Array(S * S * 4), r = rng(7), C = 9, pts = [];
  for (let y = 0; y < C; y++) for (let x = 0; x < C; x++) pts.push([(x + 0.15 + r() * 0.7) / C, (y + 0.15 + r() * 0.7) / C]);
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const u = x / S, v = y / S, i = (y * S + x) * 4;
    const f = (p, o) => { let s = 0, a = 0.5; for (let k = 0; k < o; k++) { s += a * noise(u * p, v * p, p); p *= 2; a *= 0.5; } return s; };
    const wx = u + f(6, 3) * 0.05, wy = v + f(7, 3) * 0.05;
    let a = 9, b = 9; const cx = Math.floor(wx * C), cy = Math.floor(wy * C);
    for (let j = -1; j < 2; j++) for (let k = -1; k < 2; k++) {
      const X = cx + k, Y = cy + j, p = pts[(((Y % C) + C) % C) * C + (((X % C) + C) % C)];
      const q = Math.hypot(p[0] + Math.floor(X / C) - wx, p[1] + Math.floor(Y / C) - wy);
      if (q < a) { b = a; a = q; } else if (q < b) b = q;
    }
    d[i] = clamp(f(4, 5) * 0.75 + 0.5) * 255;
    d[i + 1] = clamp(f(24, 3) * 0.8 + 0.5) * 255;
    d[i + 2] = clamp((b - a) * C * 1.6) * 255;
    d[i + 3] = clamp(f(9, 4) * 0.8 + 0.5) * 255;
  }
  const t = new THREE.DataTexture(d, S, S); t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true;
  return t;
}

export const NL = 8;
export const MOON = new THREE.Vector3(0.36, 0.315, -0.86).normalize();
export const U = {
  uTime: { value: 0 }, uNoise: { value: noiseTexture() }, uMoon: { value: MOON },
  uLP: { value: Array.from({ length: NL }, () => new THREE.Vector4(0, -999, 0, 0)) },
  uLN: { value: NL }, uFine: { value: 1 },
  uLC: { value: Array.from({ length: NL }, () => new THREE.Vector3()) },
};

/* Air: haze sits low in the valley and glows toward the moon. The sky uses the same colours, so hills melt into it. */
export const AIR = /* glsl */`
vec3 airColor(vec3 d){
  float m=max(dot(d,normalize(vec3(.36,.20,-.86))),0.);
  vec3 c=mix(vec3(.018,.050,.125),vec3(.030,.110,.185),smoothstep(.5,-.9,d.z));
  c+=vec3(.085,.150,.230)*pow(m,5.)+vec3(.16,.21,.27)*pow(m,34.);
  c+=vec3(.040,.012,.070)*smoothstep(.2,-1.,d.x)*smoothstep(.3,-.2,d.z);
  return c;
}`;
const SC = THREE.ShaderChunk;
// The night air replaces exponential fog only; scenes with linear fog (the garage) keep three.js's own.
const stock = (name, ours) => { SC[name] = `#ifdef FOG_EXP2\n${ours}\n#else\n${SC[name]}\n#endif`; };
stock('fog_pars_vertex', 'varying vec3 vFogR;');
stock('fog_vertex', 'vFogR=transpose(mat3(viewMatrix))*mvPosition.xyz;');
stock('fog_pars_fragment', `uniform vec3 fogColor;uniform float fogDensity;varying vec3 vFogR;\n${AIR}\n
float fogAmount(){float d=length(vFogR);float k=.035;float dy=vFogR.y*k;
 float h=exp(-max(cameraPosition.y-4.,-2.)*k);float s=abs(dy)<.001?1.:(1.-exp(-dy))/dy;
 return 1.-exp(-fogDensity*d*(h*s*1.15+.16));}`);
stock('fog_fragment', '');
SC.tonemapping_fragment = `#ifdef FOG_EXP2\n#ifdef FOG_ADD\ngl_FragColor.rgb*=1.-fogAmount();\n#else\ngl_FragColor.rgb=mix(gl_FragColor.rgb,airColor(normalize(vFogR)),fogAmount());\n#endif\n#endif\n` + SC.tonemapping_fragment;

export const LAMPS = /* glsl */`
uniform vec4 uLP[${NL}];uniform vec3 uLC[${NL}];uniform int uLN;
vec3 lampStreak(vec3 P,vec3 N,vec3 V,float k){vec3 R=reflect(-V,N),s=vec3(0.);
 for(int i=0;i<${NL};i++){if(i>=uLN)break;vec3 L=uLP[i].xyz-P;float d=length(L);L/=d;vec3 e=R-L;e.y*=.30;
  s+=uLC[i]*uLP[i].w*exp(-dot(e,e)*k)*(9./(9.+d));}return s;}
vec3 lampDiffuse(vec3 P,vec3 N){vec3 s=vec3(0.);
 for(int i=0;i<${NL};i++){if(i>=uLN)break;vec3 L=uLP[i].xyz-P;float d2=dot(L,L);
  s+=uLC[i]*uLP[i].w*max(dot(N,L*inversesqrt(d2))*.7+.3,0.)*(5./(4.+d2));}return s;}`;

/* Adds world-space detail, baked lamp light and moving lamp reflections to a standard material. */
let key = 0;
export function dress(mat, o = {}) {
  const id = 'dress' + key++;
  mat.customProgramCacheKey = () => id;
  mat.userData.kind = o.kind || 'solid';
  mat.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, U, o.uniforms || {});
    const g = o.glow ? 1 : 0;
    s.vertexShader = s.vertexShader
      .replace('#include <common>', `#include <common>\nvarying vec3 vWP,vWN;uniform float uTime;${g ? 'attribute vec3 aGlow;varying vec3 vGlow;' : ''}${o.vpars || ''}`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>\n${o.vert || ''}`)
      .replace('#include <project_vertex>', `#include <project_vertex>
 vec4 wp_=vec4(transformed,1.);vec3 wn_=objectNormal;
 #ifdef USE_INSTANCING
 wp_=instanceMatrix*wp_;wn_=mat3(instanceMatrix)*wn_;
 #endif
 vWP=(modelMatrix*wp_).xyz;vWN=normalize(mat3(modelMatrix)*wn_);${g ? 'vGlow=aGlow;' : ''}`);
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', `#include <common>\nvarying vec3 vWP,vWN;uniform float uTime;uniform sampler2D uNoise;uniform vec3 uMoon;${g ? 'varying vec3 vGlow;' : ''}${LAMPS}${o.fpars || ''}`)
      .replace('#include <color_fragment>', `#include <color_fragment>\nvec3 V_=normalize(cameraPosition-vWP);vec3 N_=normalize(vWN)${o.twoSided ? '*(gl_FrontFacing?1.:-1.)' : ''};float dist_=distance(cameraPosition,vWP);vec3 add_=vec3(0.);float rough_=-1.;\n${o.color || ''}`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nif(rough_>=0.)roughnessFactor=rough_;')
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>\n${o.bump ? 'normal=normalize((viewMatrix*vec4(N_,0.)).xyz);' : ''}`)
      .replace('#include <lights_fragment_end>', '#include <lights_fragment_end>\nreflectedLight.directSpecular/=1.+reflectedLight.directSpecular*vec3(1.9,1.6,1.25);')
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>\n${g ? 'totalEmissiveRadiance+=vGlow*diffuseColor.rgb;' : ''}totalEmissiveRadiance+=add_;\n${o.lamps ? 'totalEmissiveRadiance+=lampDiffuse(vWP,normalize(vWN))*diffuseColor.rgb+lampStreak(vWP,normalize(vWN),V_,60.)*.35*(1.-roughnessFactor);' : ''}${o.emit || ''}`);
  };
  return mat;
}

/* Static lamps: collected while building, then baked into vertices and streamed to the nearest-lamp uniforms. */
export const lamps = [];
export const addLamp = (p, c, power = 1, reach = 11) => lamps.push({ p: p.clone(), c: new THREE.Color(...c).multiplyScalar(power), reach, w: 0 });
export function glowAt(p, n, out) {
  let r = 0, g = 0, b = 0;
  for (const l of lamps) {
    const dx = l.p.x - p.x, dy = l.p.y - p.y, dz = l.p.z - p.z, d2 = dx * dx + dy * dy + dz * dz, R = l.reach * 2.6;
    if (d2 > R * R) continue;
    const d = Math.sqrt(d2), k = n ? Math.max(0, ((dx * n.x + dy * n.y + dz * n.z) / d) * 0.75 + 0.25) : 0.6;
    const f = (k * l.reach) / (l.reach * 0.35 + d2 * 0.55) * (1 - d2 / (R * R)) ** 2;
    r += l.c.r * f; g += l.c.g * f; b += l.c.b * f;
  }
  out[0] = r; out[1] = g; out[2] = b; return out;
}
export function bakeGlow(geo, matrix) {
  const P = geo.attributes.position, N = geo.attributes.normal, a = new Float32Array(P.count * 3), p = new THREE.Vector3(), n = new THREE.Vector3(), o = [0, 0, 0];
  for (let i = 0; i < P.count; i++) { p.fromBufferAttribute(P, i); n.fromBufferAttribute(N, i); if (matrix) { p.applyMatrix4(matrix); n.transformDirection(matrix); } glowAt(p, n, o); a.set(o, i * 3); }
  geo.setAttribute('aGlow', new THREE.BufferAttribute(a, 3)); return geo;
}
export function streamLamps(focus) {
  for (const l of lamps) l.d = l.p.distanceTo(focus);
  const near = lamps.slice().sort((a, b) => a.d - b.d), cut = near[NL]?.d ?? 60;
  for (let i = 0; i < NL; i++) {
    const l = near[i], w = l ? smooth(cut, cut * 0.72, l.d) : 0;
    if (l) { U.uLP.value[i].set(l.p.x, l.p.y, l.p.z, w); U.uLC.value[i].set(l.c.r, l.c.g, l.c.b); }
  }
}
export const paint = (geo, fn) => { const P = geo.attributes.position, N = geo.attributes.normal, a = new Float32Array(P.count * 3); for (let i = 0; i < P.count; i++) a.set(fn(P.getX(i), P.getY(i), P.getZ(i), N.getX(i), N.getY(i), N.getZ(i)), i * 3); geo.setAttribute('color', new THREE.BufferAttribute(a, 3)); return geo; };
export const plain = (g) => { const k = g.index ? g.toNonIndexed() : g; for (const n of Object.keys(k.attributes)) if (!['position', 'normal', 'color'].includes(n)) k.deleteAttribute(n); return k; };

/* Splits a big baked mesh into tiles, so only the part in view is drawn. Tiles share one set of vertices. */
export function tile(mesh, key) {
  const g = mesh.geometry, P = g.attributes.position, ix = g.index ? g.index.array : Uint32Array.from({ length: P.count }, (_, i) => i), M = new Map();
  for (let i = 0; i < ix.length; i += 3) { const a = ix[i], b = ix[i + 1], c = ix[i + 2], k = key((P.getX(a) + P.getX(b) + P.getX(c)) / 3, (P.getZ(a) + P.getZ(b) + P.getZ(c)) / 3); let l = M.get(k); if (!l) M.set(k, (l = [])); l.push(a, b, c); }
  const G = new THREE.Group(), box = new THREE.Box3(), p = new THREE.Vector3();
  for (const l of M.values()) { const q = new THREE.BufferGeometry(); for (const [n, a] of Object.entries(g.attributes)) q.setAttribute(n, a); q.setIndex(l); box.makeEmpty(); for (const i of l) box.expandByPoint(p.fromBufferAttribute(P, i)); q.boundingBox = box.clone(); q.boundingSphere = box.getBoundingSphere(new THREE.Sphere()); const m = new THREE.Mesh(q, mesh.material); m.castShadow = mesh.castShadow; m.receiveShadow = mesh.receiveShadow; G.add(m); }
  mesh.parent.add(G); mesh.parent.remove(mesh); return G;
}

/* Instances that only draw what the camera can see, with a simple model beyond a distance. */
export class Scatter {
  constructor(list, near, far, mat, o) {
    this.o = { swap: 40, end: 400, r: 6, near: true, far: true, ...o }; this.list = list; const e = new THREE.Quaternion(), M = new THREE.Matrix4(), out = [0, 0, 0], Y = new THREE.Vector3(0, 1, 0), pp = new THREE.Vector3();
    this.items = list.map((l, i) => { e.setFromAxisAngle(Y, l.ry || 0); if (l.q) e.premultiply(l.q); M.compose(l.p, e, typeof l.s === 'number' ? new THREE.Vector3(l.s, l.s, l.s) : l.s || new THREE.Vector3(1, 1, 1)); glowAt(pp.set(l.p.x, l.p.y + (l.gy ?? 1.5), l.p.z), null, out); return { p: l.p, m: M.toArray(), g: out.map((x) => x * (l.gk ?? 1)), c: l.c, u: ((i * 0.618034) % 1) }; });
    const mk = (geo, cast) => { if (!geo) return null; const g = geo.clone(), m = new THREE.InstancedMesh(g, mat, list.length); m.glow = new THREE.InstancedBufferAttribute(new Float32Array(list.length * 3), 3); if (o.glow !== false) g.setAttribute('aGlow', m.glow); if (list[0]?.c) m.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(list.length * 3), 3); m.castShadow = cast; m.receiveShadow = true; m.frustumCulled = false; m.count = 0; return m; };
    this.a = mk(near, !!this.o.near); this.b = mk(far, !!this.o.far); this.meshes = [this.a, this.b].filter(Boolean);
  }
  update(cam, dir, cos, keep = 1, reach = 1) {
    const { swap, end, r } = this.o, A = this.a, B = this.b; let na = 0, nb = 0; const lim = (end * reach) ** 2, sw = B ? (swap * Math.min(1, reach + 0.15)) ** 2 : Infinity;
    for (const it of this.items) { if (it.u > keep) continue; const dx = it.p.x - cam.x, dy = it.p.y + 2 - cam.y, dz = it.p.z - cam.z, d2 = dx * dx + dy * dy + dz * dz; if (d2 > lim) continue; if (d2 > r * r * 2) { const d = Math.sqrt(d2), al = (dx * dir.x + dy * dir.y + dz * dir.z) / d, slack = r / d; if (al < cos - slack) continue; }
      const m = d2 < sw ? A : B, i = d2 < sw ? na++ : nb++; m.instanceMatrix.array.set(it.m, i * 16); m.glow.array.set(it.g, i * 3); if (it.c) m.instanceColor.array.set(it.c, i * 3); }
    for (const [m, n] of [[A, na], [B, nb]]) if (m) { m.count = n; m.visible = n > 0; m.instanceMatrix.needsUpdate = m.glow.needsUpdate = true; if (m.instanceColor) m.instanceColor.needsUpdate = true; }
  }
}
