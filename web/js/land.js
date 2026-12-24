import * as THREE from 'three';
import { clamp, lerp, smooth, noise, fbm, ridge, dress, bakeGlow, addLamp, U, LAMPS } from './common.js';
import { curve, N, LEN, HALF, LAKE, PEAK, F, onTrack, nearestS, TUNNEL, BRIDGE, START, rules } from './curve.js';
import { nearCuts } from './path.js';
export { curve, N, LEN, HALF, LAKE, PEAK, F, onTrack, nearestS, TUNNEL, BRIDGE, START };

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const rav = (x, z) => { const ax = -190, az = -44, bx = -36, bz = -60, t = clamp(((x - ax) * (bx - ax) + (z - az) * (bz - az)) / ((bx - ax) ** 2 + (bz - az) ** 2)); return Math.hypot(x - ax - t * (bx - ax), z - az - t * (bz - az)) + noise(x * 0.09, z * 0.09) * 2.5; };
export function trackInfo(x, z) {
  let m = 1e9, w = 0, h = 0;
  for (let i = 0; i < N; i += 3) { const p = F[i].p, d = (p.x - x) ** 2 + (p.z - z) ** 2; if (d < m) m = d; const q = 1 / (d * d + 4); w += q; h += q * p.y; }
  return [Math.sqrt(m), h / w];
}
export function wild(x, z) {
  const R = Math.hypot(x, z);
  let h = lerp(7, 24, smooth(75, -95, z)) + fbm(x * 0.022, z * 0.022, 4) * 11;
  const rp = Math.hypot(x - PEAK.x, (z - PEAK.z) * 1.08), k = clamp(1 - rp / 45);
  if (k > 0) h += k ** 1.55 * 66 * (0.55 + 0.75 * ridge(x * 0.028 + 3, z * 0.028, 5)) + k * 7;
  const o = smooth(112, 330, R + noise(x * 0.012, z * 0.012) * 26);
  h += o * (30 + 175 * ridge(x * 0.0056 + 9.3, z * 0.0056 + 2.1, 6)) * lerp(0.5, 0.86, smooth(120, -160, z));
  return h;
}
export function height(x, z) {
  let h = wild(x, z);
  if (Math.hypot(x, z) < 210) {
    const [d, ty] = trackInfo(x, z);
    h = lerp(ty - 1.7, h, smooth(9.5, 36, d));
    const l = Math.hypot(x - LAKE.x, (z - LAKE.z) * 1.12) + noise(x * 0.07, z * 0.07) * 5;
    h = lerp(LAKE.y - 1.6, h, smooth(LAKE.r - 6, LAKE.r + 9, l));
  }
  const [cd, cy] = nearCuts(rules.cuts, x, z); if (cd < 12) h = lerp(cy - 1.7, h, smooth(5, 12, cd));
  const r = rav(x, z); if (r < 20) h = lerp(h - 25, h, smooth(4, 15, r));
  return h;
}
export const normalAt = (x, z, e = 1.2) => V(height(x - e, z) - height(x + e, z), 2 * e, height(x, z - e) - height(x, z + e)).normalize();

const SNOW = /* glsl */`
uniform float uFine;
vec3 snowBump(vec3 p,vec3 n,float d){if(uFine<.5||d>170.)return n;
  vec2 q=p.xz;float e=1./256.;vec2 a=q*.055+vec2(q.y,-q.x)*.012;
  float h=texture2D(uNoise,a).r,hx=texture2D(uNoise,a+vec2(e*2.,0.)).r,hy=texture2D(uNoise,a+vec2(0.,e*2.)).r;
  vec2 b=vec2(q.x*.16+q.y*.05,q.y*.42);float g=texture2D(uNoise,b).g,gx=texture2D(uNoise,b+vec2(e*2.,0.)).g,gy=texture2D(uNoise,b+vec2(0.,e*2.)).g;
  float f=1./(1.+d*.03);
  return normalize(n+vec3(h-hx,0.,h-hy)*2.4*f+vec3(g-gx,0.,g-gy)*.42/(1.+d*.12));}
float glint(vec3 p,vec3 V,float d){if(uFine<.5||d>60.)return 0.;
  vec2 c=p.xz*9.;vec2 i=floor(c);vec3 r=fract(sin(vec3(dot(i,vec2(127.1,311.7)),dot(i,vec2(269.5,183.3)),dot(i,vec2(419.2,371.9))))*43758.5);
  float s=smoothstep(.42,.0,length(fract(c)-.3-r.xy*.4));
  vec3 m=normalize(vec3(r.x-.5,.9,r.y-.5));
  return s*pow(max(dot(m,normalize(uMoon+V)),0.),220.)*smoothstep(60.,8.,d)*step(.72,r.z);}
vec3 snowBody(vec3 n,vec3 V){float f=pow(1.-max(dot(n,V),0.),3.);float back=pow(max(dot(-V,uMoon),0.),3.);
  return vec3(.010,.028,.075)+vec3(.05,.10,.17)*f*(.25+back*1.6);}`;

export const snowMat = () => dress(new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.82, envMapIntensity: 0.55 }), {
  kind: 'snow', glow: 1, bump: 1, fpars: SNOW, color: `
  vec4 t1=texture2D(uNoise,vWP.xz*.013);float far_=smoothstep(60.,220.,dist_);vec3 w_=abs(N_);w_/=w_.x+w_.y+w_.z;
  vec4 t3=texture2D(uNoise,vWP.zy*vec2(.0052,.0032))*w_.x+texture2D(uNoise,vWP.xz*.0052)*w_.y+texture2D(uNoise,vWP.xy*vec2(.0052,.0032))*w_.z;
  vec4 t2=mix(texture2D(uNoise,vWP.zy*vec2(.030,.021))*w_.x+texture2D(uNoise,vWP.xz*.030)*w_.y+texture2D(uNoise,vWP.xy*vec2(.030,.021))*w_.z,t3,.35+far_*.65);
  float slope=N_.y+(t1.r-.5)*.30*(1.-far_*.6)+(t2.a-.5)*.34;float rock=1.-smoothstep(.60,.72,slope);
  N_=snowBump(vWP,N_,dist_);N_=normalize(N_+rock*(vec3(t2.r,t2.a,t2.g)-.5)*(.9-far_*.3));
  vec3 snow=mix(vec3(.74,.84,.97),vec3(.90,.95,1.),t1.r);
  float iceband=smoothstep(.55,.8,t2.a)*rock;
  vec3 stone=mix(vec3(.060,.078,.125),vec3(.15,.18,.25),t2.r);stone=mix(stone,vec3(.13,.36,.52),iceband*.7);
  diffuseColor.rgb=mix(snow,stone,rock);rough_=mix(.82,mix(.7,.25,iceband),rock);
  add_=snowBody(N_,V_)*(1.-rock*.8)+vec3(.8,.93,1.)*glint(vWP,V_,dist_)*(1.-rock)*2.2;` });

function terrain() {
  const n = 190, size = 380, c = 1.55, g = new THREE.PlaneGeometry(2, 2, n, n); g.rotateX(-Math.PI / 2);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) { // denser toward the middle, where the track is
    const f = (u) => Math.sign(u) * Math.abs(u) ** c * 0.45 * size / 2 * 1 + u * 0.55 * size / 2;
    const x = f(p.getX(i)), z = f(p.getZ(i)); p.setXYZ(i, x, height(x, z), z);
  }
  g.computeVertexNormals(); return g;
}
function far() {
  const a = 220, r = 46, v = [], ix = [];
  for (let j = 0; j <= r; j++) { const R = 172 + 1050 * (j / r) ** 1.7; for (let i = 0; i <= a; i++) { const t = (i / a) * 6.28319, x = Math.cos(t) * R, z = Math.sin(t) * R; v.push(x, height(x, z) - (j < 1 ? 8 : 0), z); } }
  for (let j = 0; j < r; j++) for (let i = 0; i < a; i++) { const q = j * (a + 1) + i; ix.push(q, q + 1, q + a + 1, q + 1, q + a + 2, q + a + 1); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); g.setIndex(ix); g.computeVertexNormals(); return g;
}

/* Road cross-section: polished ice, kerb, then a ploughed snow bank that sinks into the ground. */
const SEC = [[-12.6, -3.2], [-10.4, -0.5], [-9.2, 0.75], [-8.2, 1.15], [-7.3, 0.85], [-6.6, 0.22], [-6.1, 0.1], [-5.95, 0.1], [-5.1, 0.02], [-3.4, 0], [-1.7, 0], [0, 0], [1.7, 0], [3.4, 0], [5.1, 0.02], [5.95, 0.1], [6.1, 0.1], [6.6, 0.22], [7.3, 0.85], [8.2, 1.15], [9.2, 0.75], [10.4, -0.5], [12.6, -3.2]];
function road() {
  const v = [], uv = [], kv = [], ix = [], m = SEC.length, p = V(0, 0, 0);
  for (let i = 0; i <= N; i++) {
    const f = F[i % N], s = (i / N) * LEN, br = Math.abs(s - BRIDGE), b = smooth(17, 13, br);
    SEC.forEach(([x, y], j) => {
      const e = clamp((Math.abs(x) - 6.6) / 1.5); let X = x, Y = y;
      if (e > 0) { Y += e * (noise(s * 0.11 + (x > 0 ? 50 : 0), x * 0.4) * 0.75 + noise(s * 0.45, x) * 0.22); X = lerp(x, Math.sign(x) * (6.6 + (Math.abs(x) - 6.6) * 0.32), b); Y = lerp(Y, Math.abs(x) > 9.5 ? -1.5 - (Math.abs(x) - 10.4) * 0.3 : y * 0.75, b); }
      p.copy(f.p).addScaledVector(f.r, X).addScaledVector(f.u, Y); v.push(p.x, p.y, p.z); uv.push(x, s); kv.push(Math.abs(f.k));
      if (i < N && j < m - 1) { const q = i * m + j; ix.push(q, q + 1, q + m, q + 1, q + m + 1, q + m); }
    });
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); g.setAttribute('aRoad', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('aCurve', new THREE.Float32BufferAttribute(kv, 1)); g.setIndex(ix); g.computeVertexNormals();
  const nr = g.attributes.normal; for (let j = 0; j < m; j++) { const e = N * m + j; const x = nr.getX(j) + nr.getX(e), y = nr.getY(j) + nr.getY(e), z = nr.getZ(j) + nr.getZ(e), l = Math.hypot(x, y, z); nr.setXYZ(j, x / l, y / l, z / l); nr.setXYZ(e, x / l, y / l, z / l); }
  return g;
}
const roadMat = () => dress(new THREE.MeshStandardMaterial({ roughness: 0.2, envMapIntensity: 1.15 }), {
  kind: 'road', glow: 1, bump: 1, uniforms: { uStart: { value: START } },
  vpars: 'attribute vec2 aRoad;attribute float aCurve;varying vec2 vR;varying float vK;', vert: 'vR=aRoad;vK=aCurve;',
  fpars: SNOW + 'varying vec2 vR;varying float vK;uniform float uStart;', color: `
  float ax=abs(vR.x);vec4 a=texture2D(uNoise,vWP.xz*.030);vec4 b=texture2D(uNoise,vWP.xz*.115);vec4 st=texture2D(uNoise,vec2(vR.x*.13,vR.y*.006));
  float groove=smoothstep(.46,.62,st.g)*smoothstep(5.6,3.8,ax);
  float snow=smoothstep(-.16,.24,(ax-4.4)*.26+(a.r-.52)*1.7+(b.g-.5)*.55-groove*.28);
  snow=max(snow,smoothstep(6.05,6.35,ax));
  float crack=smoothstep(.10,.0,texture2D(uNoise,vWP.xz*.024+b.rg*.012).b)*(1.-snow);
  float fine=smoothstep(.09,.0,texture2D(uNoise,vWP.xz*.083).b)*(1.-snow)*.45;
  vec3 deep=mix(vec3(.018,.075,.150),vec3(.060,.225,.345),a.a);
  vec3 ice=deep+vec3(.20,.38,.48)*(crack*.75+fine*.5)+vec3(.10,.17,.22)*groove*.7;
  vec3 sn=mix(vec3(.70,.81,.95),vec3(.90,.95,1.),b.r);
  float kz=smoothstep(5.02,5.10,ax)*smoothstep(6.12,6.02,ax)*smoothstep(.012,.020,vK);
  vec3 kc=mix(vec3(.86,.92,1.),vec3(.88,.10,.15),step(.5,fract(vR.y/3.2)));
  float frost=smoothstep(.40,.75,b.r+a.r*.35);
  diffuseColor.rgb=mix(ice,sn,snow);diffuseColor.rgb=mix(diffuseColor.rgb,mix(kc,sn,frost*.75),kz);
  float ds=vR.y-uStart;vec2 cq=floor(vec2(vR.x+6.,ds)/1.);float chk=mod(cq.x+cq.y,2.)*step(0.,ds)*step(ds,3.)*step(ax,5.05);
  float bx=step(0.,ds)*step(ds,3.)*step(ax,5.05);diffuseColor.rgb=mix(diffuseColor.rgb,mix(vec3(.03,.05,.09),vec3(.92),chk),bx*(1.-snow*.55));
  float is=(1.-snow)*(1.-kz*.6);
  N_=normalize(mix(snowBump(vWP,N_,dist_),N_+vec3(b.r-.5,0.,b.a-.5)*.05+vec3(st.g-.5,0.,0.)*.05,is));
  rough_=mix(.80,.15+b.r*.14+groove*.2,is);
  add_=snowBody(N_,V_)*(1.-is)+vec3(.8,.93,1.)*glint(vWP,V_,dist_)*(1.-is)*2.;
  float fr=.10+.90*pow(1.-max(dot(N_,V_),0.),4.);
  add_+=lampStreak(vWP,N_,V_,95.)*fr*is*1.5;`,
});

/* Ice: dark blue body with veins under the surface, bright edges, snow lying on top. */
export const iceMat = (o = {}) => Object.assign(dress(new THREE.MeshStandardMaterial({ roughness: 0.16, envMapIntensity: 1.25, side: o.side || THREE.FrontSide }), {
  glow: 1, bump: 1, twoSided: o.side === THREE.DoubleSide, uniforms: { uSnow: { value: o.snow ?? 1 }, uDeep: { value: o.deep ?? 1 } }, fpars: SNOW + 'uniform float uSnow,uDeep;', color: `
  vec3 w=abs(N_);w/=w.x+w.y+w.z;vec3 q=vWP-V_*.8;
  #define TRI(s,ch) (texture2D(uNoise,q.zy*s).ch*w.x+texture2D(uNoise,q.xz*s).ch*w.y+texture2D(uNoise,q.xy*s).ch*w.z)
  float vein=smoothstep(.16,.0,TRI(.03,b)),body=TRI(.045,r),fn=TRI(.17,g);
  float fr=pow(1.-max(dot(N_,V_),0.),2.6);
  float sn=smoothstep(.52,.74,N_.y+(body-.5)*.5)*uSnow;
  vec3 ice=mix(vec3(.030,.13,.25),vec3(.13,.42,.58),smoothstep(.3,.72,body));ice+=vein*vec3(.24,.42,.50)*.6;
  float back=pow(max(dot(-V_,uMoon),0.),2.);
  add_=(1.-sn)*(vec3(.010,.055,.095)*uDeep*(body*1.6)+vec3(.09,.27,.36)*fr*(.35+back*.9)+vec3(.02,.09,.12)*back*body);
  diffuseColor.rgb=mix(ice,mix(vec3(.74,.84,.97),vec3(.92,.96,1.),body),sn);
  N_=normalize(N_+(vec3(fn,body,TRI(.11,a))-.5)*mix(.22,.35,sn));rough_=mix(.10+fn*.22,.82,sn);
  add_+=sn*snowBody(N_,V_)+(1.-sn)*lampStreak(vWP,N_,V_,34.)*(.12+fr*.5);`,
}), { userData: { kind: 'ice', snow: o.snow ?? 1, deep: o.deep ?? 1 } });

function tunnel() {
  const [a, b] = TUNNEL, L = b - a, M = 40, K = 17, out = [], inn = [], q = {};
  for (let i = 0; i <= M; i++) {
    const s = a + (L * i) / M, e = Math.min(i, M - i), f = onTrack(s, 0, 0, q), ro = [], ri = [];
    for (let j = 0; j <= K; j++) {
      const t = (j / K) * Math.PI, c = -Math.cos(t), sn = Math.sin(t), n1 = noise(s * 0.075, j * 0.55), n2 = noise(s * 0.16 + 40, j * 0.8 + 9), n3 = noise(s * 0.33, j * 1.7 + 70);
      const w = 14.5 + n1 * 4.5 + n2 * 2.5, hh = 13.5 + noise(s * 0.05 + 7, 3) * 5 + n3 * 3.2 + (e < 2 ? (2 - e) * -1.4 : 0), lean = e < 3 ? (i < M / 2 ? -1 : 1) * (3 - e) * sn * (1.7 + n1 * 2) : 0;
      ro.push(f.p.clone().addScaledVector(f.r, c * w).addScaledVector(f.t, lean + n3 * 1.5).add(V(0, sn ** 0.8 * hh - (1 - sn) * 4, 0)));
      const wi = 9.4 + n2 * 1.1 + n3 * 0.5, hi = 9.2 + n1 * 1.6 + n3 * 1.0;
      ri.push(f.p.clone().addScaledVector(f.r, Math.sign(c) * Math.abs(c) ** 0.75 * wi).addScaledVector(f.t, lean * 0.8).add(V(0, sn ** 0.7 * hi - (1 - sn) * 1.3, 0)));
    }
    out.push(ro); inn.push(ri);
  }
  const v = [], quad = (A, B, C, D) => { for (const p of [A, B, C, B, D, C]) v.push(p.x, p.y, p.z); };
  for (let i = 0; i < M; i++) for (let j = 0; j < K; j++) { quad(out[i][j], out[i][j + 1], out[i + 1][j], out[i + 1][j + 1]); quad(inn[i][j + 1], inn[i][j], inn[i + 1][j + 1], inn[i + 1][j]); }
  for (let j = 0; j < K; j++) { quad(out[0][j + 1], out[0][j], inn[0][j + 1], inn[0][j]); quad(out[M][j], out[M][j + 1], inn[M][j], inn[M][j + 1]); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); g.computeVertexNormals();
  return { g, inn };
}


export function buildLand(scene, Q) {
  const out = { inner: null, bake: [] };
  const add = (g, m, sh = 3, cast = false) => { const k = new THREE.Mesh(g, m); k.receiveShadow = true; k.castShadow = cast; k.frustumCulled = sh !== 0; scene.add(k); out.bake.push(k); return k; };
  const sm = snowMat();
  out.terrain = add(terrain(), sm, 3, true); const fm = (out.far = add(far(), sm)); fm.receiveShadow = false;
  out.road = add(road(), roadMat(), 3, false);
  const T = tunnel(); out.inner = T.inn; out.tunnel = add(T.g, iceMat({ side: THREE.DoubleSide }), 3, true);
  return out;
}
export { SNOW, LAMPS };
