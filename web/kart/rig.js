// rig.js: skeleton, two-bone IK, springy bits (ears, tails, hair) and living eyes for the drivers.
import * as THREE from 'three';
import { mesh, material, V } from './sculpt.js';

const Q = THREE.Quaternion, V3 = THREE.Vector3, { sin, cos, PI } = Math;
const lerp = (a, b, t) => a + (b - a) * t, clamp = THREE.MathUtils.clamp, ease = (t) => t * t * (3 - 2 * t);
const eq = (a) => new Q().setFromEuler(new THREE.Euler(a[0], a[1], a[2], 'YXZ'));
const t1 = new V3(), t2 = new V3(), t3 = new V3(), tq = new Q(), UP = new V3(0, 1, 0);

export function eyeMaterial(o) {
  const m = new THREE.MeshPhysicalMaterial({ color: '#fff', roughness: .08, clearcoat: 1, clearcoatRoughness: .02 });
  const u = { uA: { value: new THREE.Color(o.iris) }, uB: { value: new THREE.Color(o.iris2 || o.iris) }, uS: { value: new THREE.Color(o.white || '#fbf6ee') }, uR: { value: new THREE.Vector4(o.irisR || .62, o.pupil || .3, o.px || 1, o.py || 1) } };
  m.onBeforeCompile = (s) => { Object.assign(s.uniforms, u);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vE;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvE=normalize(position);');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vE;uniform vec3 uA,uB,uS;uniform vec4 uR;')
      .replace('#include <color_fragment>', `vec3 e=normalize(vE);float a=acos(clamp(e.z,-1.,1.));vec2 q=e.xy/max(length(e.xy),1e-4)*a;float aa=fwidth(a)+.012;
      float pr=length(q/uR.zw);float ang=atan(q.y,q.x);float ray=.86+.14*sin(ang*23.)*sin(ang*9.+2.);
      vec3 iris=mix(uB*1.25,uA,smoothstep(-uR.x*.7,uR.x*.75,q.y))*ray;iris=mix(iris,uA*.22,smoothstep(uR.x*.78,uR.x,a));iris=mix(iris*1.25,iris,smoothstep(uR.y,uR.y*1.7,pr));
      vec3 sc=uS*mix(1.,.72,smoothstep(.5,1.5,a));vec3 col=mix(iris,sc,smoothstep(uR.x-aa,uR.x+aa,a));col=mix(vec3(.006,.005,.01),col,smoothstep(uR.y-aa,uR.y+aa,pr));diffuseColor.rgb=col;`)
      .replace('#include <opaque_fragment>', `{vec3 n=normalize(vNormal);float g=smoothstep(.955,.965,dot(n,normalize(vec3(-.36,.46,.82))))+.55*smoothstep(.988,.992,dot(n,normalize(vec3(.34,-.28,.9))));outgoingLight=mix(outgoingLight,vec3(1.6),clamp(g,0.,1.));}\n#include <opaque_fragment>`); };
  m.customProgramCacheKey = () => 'eye'; return m;
}

export class Driver {
  constructor(def, o = {}) {
    this.id = def.id; this.name = def.name; this.def = def; this.o = { detail: 1, fur: true, ...o };
    this.group = new THREE.Group(); this.group.name = 'driver:' + def.id;
    this.bones = {}; this.list = []; this.mode = 0; this.target = 0; this.steer = 0; this.mood = 0; this.blinkT = 1; this.seed = def.id.length * 3.7; this.look = null; this.lookQ = [0, 0];
    this.anchors = { seat: [0, .36, -.2], wheel: [0, .62, .2], wheelR: .12, tilt: .5, pedals: [.13, .22, .62] };
    for (const [n, p, pos] of def.bones) { const b = new THREE.Bone(); b.name = n; const r = { n, b, p: p ? this.bones[p] : null, rest: V(pos), P: V(pos), Q: new Q(), L: new Q() };
      this.bones[n] = r; this.list.push(r); if (r.p) { r.p.b.add(b); b.position.copy(r.rest).sub(r.p.rest); r.off = b.position.clone(); } else { this.group.add(b); b.position.copy(r.rest); } }
    this.group.updateMatrixWorld(true);
    this.skeleton = new THREE.Skeleton(this.list.map((r) => r.b));
    const ix = (n) => { const i = this.list.findIndex((r) => r.n === n); if (i < 0) throw Error('bone ' + n); return i; }; ix.skin = true;
    this.materials = [];
    for (const [li, L] of def.layers.entries()) {
      const g = this.o.geo ? this.o.geo(li) : mesh(L, (L.cell || .012) / this.o.detail, ix, def.layers.filter((l) => !l.noOcc)), m = material(L.mat, L.m || {}); this.materials.push(m);
      const add = (mt, sh) => { const s = new THREE.SkinnedMesh(g, mt); s.bind(this.skeleton, new THREE.Matrix4()); s.castShadow = sh; s.receiveShadow = true; s.frustumCulled = false; this.group.add(s); return s; };
      add(m, true);
      if (L.fur && this.o.fur) { const F = this.o.fur === true ? 10 : this.o.fur; for (let i = 1; i <= F; i++) add(furShell(L, i / F), false).renderOrder = i; }
    }
    this.eyes = (def.eyes || []).map((e) => this.eye(e));
    if (def.screen) this.screen = this.makeScreen(def.screen);
    this.springs = (def.springs || []).map((s) => ({ ...s, bones: s.bones.map((n, i) => { const r = this.bones[n], nx = s.bones[i + 1] ? this.bones[s.bones[i + 1]].rest : V(s.tip);
      return { r, dir: nx.clone().sub(r.rest), tip: nx.clone(), vel: new V3() }; }) }));
    this.last = null; this.update(0, 0); this.settle();
  }
  settle() { for (let i = 0; i < 90; i++) this.update(this.t || 0, 1 / 60); }
  eye(e) {
    const s = e.p[0] < 0 ? -1 : 1, h = this.bones.head, g = new THREE.Group(), R = e.r; g.position.set(...e.p).sub(h.rest); g.scale.set(...(e.s || [1, 1, 1])); g.rotation.set(e.pitch || 0, s * (e.yaw || 0), s * (e.roll || 0));
    const ball = new THREE.Mesh(new THREE.SphereGeometry(R, 40, 28), this.eyeMat || (this.eyeMat = eyeMaterial(e))); g.add(ball);
    const lm = this.lidMat || (this.lidMat = new THREE.MeshPhysicalMaterial({ color: e.lid, roughness: .7, side: THREE.DoubleSide }));
    const half = new THREE.SphereGeometry(R * 1.07, 32, 12, 0, PI * 2, 0, PI / 2); const up = new THREE.Mesh(half, lm), lo = new THREE.Mesh(half, lm); g.add(up, lo); lo.rotation.x = PI;
    if (e.lash) { const l = new THREE.Mesh(new THREE.TorusGeometry(R * 1.08, R * .085, 8, 30, PI * .86), new THREE.MeshStandardMaterial({ color: '#1a1012', roughness: .7 })); l.rotation.set(PI / 2, 0, PI * .07); up.add(l); }
    h.b.add(g); return { g, ball, up, lo, e, s };
  }
  makeScreen(d) {
    const g = new THREE.SphereGeometry(1, 40, 28, PI * 1.5 - .62, 1.24, PI / 2 - .5, 1.0), p = g.attributes.position; // slightly bulged glass
    const w = Math.sin(.62), hh = Math.sin(.5); g.computeBoundingBox();
    for (let i = 0; i < p.count; i++) { const ux = g.attributes.uv.getX(i) * 2 - 1, uy = g.attributes.uv.getY(i) * 2 - 1; const a = Math.pow(Math.pow(Math.abs(ux), 6) + Math.pow(Math.abs(uy), 6), 1 / 6), m = Math.max(Math.abs(ux), Math.abs(uy)) || 1, k = m / (a || 1); p.setXYZ(i, ux * k * d.w, uy * k * d.h, (1 - (ux * ux + uy * uy) * .5) * d.bulge); }
    g.computeVertexNormals();
    const u = { uT: { value: 0 }, uBlink: { value: 0 }, uLook: { value: new THREE.Vector2() }, uMood: { value: 0 }, uC: { value: new THREE.Color(d.color) } };
    const m = new THREE.MeshPhysicalMaterial({ color: '#04110f', roughness: .12, clearcoat: 1, side: THREE.DoubleSide }); m.onBeforeCompile = (s) => { Object.assign(s.uniforms, u);
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vS;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvS=uv*2.-1.;');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec2 vS;uniform float uT,uBlink,uMood;uniform vec2 uLook;uniform vec3 uC;float rb(vec2 p,vec2 b,float r){vec2 q=abs(p)-b+r;return length(max(q,0.))+min(max(q.x,q.y),0.)-r;}`)
        .replace('#include <emissivemap_fragment>', `{vec2 p=vS*vec2(${(d.w / d.h).toFixed(3)},1.);vec2 l=uLook*.2;float o=1.-uBlink*.9;float e=min(rb(p-vec2(-.5,.16)-l,vec2(.17,.3*o),.13*min(o+.1,1.)),rb(p-vec2(.5,.16)-l,vec2(.17,.3*o),.13*min(o+.1,1.)));
        vec2 q=p-vec2(0.,-.32)-l*.6;float mo=abs(length(q*vec2(1.,1.15))-.26)-.05;mo=max(mo,q.y+.02);float f=min(e,mo);float on=smoothstep(.02,-.02,f);float glow=exp(-max(f,0.)*7.)*.35;
        float sl=.82+.18*sin(vS.y*150.+uT*4.);totalEmissiveRadiance+=uC*(on*2.3+glow)*sl+uC*.05*sl*(1.-dot(vS,vS)*.4);}`); };
    m.defines = { USE_UV: '' }; const s = new THREE.Mesh(g, m), h = this.bones.head; s.position.set(...d.p).sub(h.rest); h.b.add(s); s.userData.u = u; return s;
  }
  /** 0 = standing, 1 = sitting in a kart. anchors come from kart.anchors */
  setPose(p, anchors) { if (anchors) this.anchors = anchors; this.target = p === 'drive' ? 1 : p === 'stand' ? 0 : p; return this; }
  snapPose(p, anchors) { this.setPose(p, anchors); this.mode = this.target; this.last = null; this.update(this.t || 0, 0); this.settle(); return this; }
  cheer() { this.cheerT = 0; }
  ik(A, B, C, tgt, pole, par) { // upper A, lower B, end C in rig space
    const a = A.rest.distanceTo(B.rest), b = B.rest.distanceTo(C.rest), d = t1.copy(tgt).sub(A.P), L = clamp(d.length(), Math.abs(a - b) + .01, (a + b) * .995); d.normalize();
    const ca = clamp((a * a + L * L - b * b) / (2 * a * L), -1, 1), sa = Math.sqrt(1 - ca * ca); const pl = t2.copy(pole).addScaledVector(d, -pole.dot(d)).normalize();
    const u = new V3().copy(d).multiplyScalar(ca).addScaledVector(pl, sa); B.P.copy(A.P).addScaledVector(u, a); const e = new V3().copy(A.P).addScaledVector(d, L), w = e.clone().sub(B.P).normalize(); C.P.copy(e);
    t3.copy(B.rest).sub(A.rest).normalize().applyQuaternion(par.Q); A.Q.copy(tq.setFromUnitVectors(t3, u)).multiply(par.Q);
    t3.copy(C.rest).sub(B.rest).normalize().applyQuaternion(A.Q); B.Q.copy(tq.setFromUnitVectors(t3, w)).multiply(A.Q);
  }
  fk(r, rot) { r.Q.copy(r.p ? r.p.Q : tq.identity()); r.P.copy(r.off || r.rest); if (r.p) r.P.applyQuaternion(r.p.Q).add(r.p.P); if (rot) r.Q.multiply(rot); }
  update(t, dt) {
    dt = Math.min(dt, 1 / 20); this.t = t; const B = this.bones, D = this.def, A = this.anchors, S = this.seed; this.mode += clamp(this.target - this.mode, -dt * 1.9, dt * 1.9); const m = ease(this.mode), T = t + S;
    const st = D.idle(T, this), wr = A.wheelR, W = A.wheel, scl = D.sit || {};
    if (this.cheerT !== undefined) { this.cheerT += dt; if (this.cheerT > 1.5) this.cheerT = undefined; } const ch = this.cheerT === undefined ? 0 : sin(clamp(this.cheerT / 1.5, 0, 1) * PI) ** .6;
    // hips
    const hop = ch * Math.abs(sin((this.cheerT || 0) * 8.4)) * .09, vib = m * sin(T * 47) * .0012, seat = [A.seat[0], A.seat[1] + (scl.y || 0), A.seat[2] + (scl.z || 0)];
    const H = B.hips, hp = st.hips || [0, 0, 0]; this.fk(H); H.P.set(lerp(H.rest.x + hp[0], seat[0], m), lerp(H.rest.y + hp[1] + hop, seat[1], m) + vib + hop * m * .4, lerp(H.rest.z + hp[2], seat[2], m));
    const mix = (a, b) => [lerp(a[0], b[0], m), lerp(a[1], b[1], m), lerp(a[2], b[2], m)], sr = this.steer * m;
    const br = sin(T * 1.9) * .012;
    H.Q.copy(eq(mix(st.hipsR || [0, 0, 0], [scl.lean || -.08, 0, sr * -.05])));
    this.fk(B.chest, eq(mix(st.chestR || [0, 0, 0], [(scl.chest || .1) + br, sr * .1, -sr * .14])));
    this.fk(B.neck, eq([br, 0, 0]));
    // look
    let ly = 0, lx = 0; if (this.look) { this.group.updateWorldMatrix(true, false); t1.copy(this.look); this.group.worldToLocal(t1); t1.y -= B.head.P.y + .08; ly = clamp(Math.atan2(t1.x, t1.z), -1.5, 1.5); lx = clamp(-Math.atan2(t1.y, Math.hypot(t1.x, t1.z)), -.6, .6); if (Math.abs(ly) > 1.45) ly = lx = 0; }
    const k = 1 - Math.exp(-dt * 5); this.lookQ[0] += (ly - this.lookQ[0]) * k; this.lookQ[1] += (lx - this.lookQ[1]) * k;
    const hr = st.headR || [0, 0, 0], hy = clamp(this.lookQ[0] * .6, -.7, .7), hx = this.lookQ[1] * .5; this.fk(B.head, eq([hr[0] + hx - ch * .15 + (scl.head || 0) * m, lerp(hr[1] + hy, hy * .8 + sr * .3, m), hr[2] + ch * sin(T * 9) * .08]));
    // arms
    const side = (s, a, f, h) => { if (!B[a]) return; this.fk(B[a]); const o = s > 0 ? st.handL : st.handR, th = sr * 1.1 + (s > 0 ? .2 : PI - .2);
      const w = new V3(cos(th) * wr, sin(th) * wr * cos(A.tilt), sin(th) * wr * sin(A.tilt)); const drv = new V3(W[0] + w.x * 1.12, W[1] + w.y, W[2] + w.z); const back = B[h].rest.distanceTo(B[f].rest) * .12; drv.z -= back;
      const tg = new V3(...o).lerp(drv, m); if (ch) tg.lerp(new V3(s * (B[a].rest.x + .12), B.head.P.y + .16 + sin(T * 17 + s) * .03, .1), ch * (m > .5 ? (s > 0 ? 1 : 0) : 1));
      const p0 = (s > 0 ? st.poleL : st.poleR) || [s, -.3, -.6], pole = new V3(...p0).lerp(new V3(s * .9, -.7, -.25), m); if (ch) pole.lerp(new V3(s, -.4, -.2), ch);
      this.ik(B[a], B[f], B[h], tg, pole, B.chest); const ho = (s > 0 ? st.handLR : st.handRR) || [0, 0, 0]; B[h].Q.copy(B[f].Q).multiply(eq([ho[0] * (1 - m) + m * .15, ho[1] * (1 - m), ho[2] * (1 - m)])); };
    side(1, 'armL', 'foreL', 'handL'); side(-1, 'armR', 'foreR', 'handR');
    const leg = (s, a, f, h) => { if (!B[a]) return; this.fk(B[a]); const g = (s > 0 ? st.footL : st.footR) || [0, 0, 0], r = B[h].rest, pd = A.pedals;
      const tg = new V3(r.x + g[0], r.y + g[1] + hop, r.z + g[2]).lerp(new V3(s * pd[0], pd[1], pd[2]), m); this.ik(B[a], B[f], B[h], tg, new V3(s * lerp(.18, .5, m), .25 + m * .6, 1), H); B[h].Q.copy(eq([lerp((g[1] || 0) * 3, -.75, m), s * lerp(D.toe ?? .22, .12, m), 0])); };
    leg(1, 'legL', 'shinL', 'footL'); leg(-1, 'legR', 'shinR', 'footR');
    // springs
    this.group.updateWorldMatrix(true, false); const wp = t1.setFromMatrixPosition(this.group.matrixWorld).clone(), wq = new Q().setFromRotationMatrix(this.group.matrixWorld).invert(); const mv = this.last ? this.last.sub(wp).applyQuaternion(wq) : new V3(); if (mv.length() > .5) mv.set(0, 0, 0); this.last = wp;
    for (const s of this.springs) s.bones.forEach((n, i) => { const r = n.r; this.fk(r); const an = s.anim ? s.anim(T, i, m, this) : null; if (an) r.Q.multiply(eq(an));
      const want = t2.copy(n.dir).applyQuaternion(r.Q).add(r.P); if (dt > 0) { n.tip.add(t3.copy(mv).multiplyScalar(s.drag ?? .8)); const K = s.k || 120, c = s.c || 9, h = dt / 2; for (let q = 0; q < 2; q++) { n.vel.addScaledVector(t3.copy(want).sub(n.tip), K * h).multiplyScalar(Math.exp(-c * h)); if (s.g) n.vel.y -= s.g * h; n.tip.addScaledVector(n.vel, h); } } else n.tip.copy(want);
      t3.copy(n.tip).sub(r.P); const a = t2.copy(n.dir).applyQuaternion(r.Q).normalize(), b = t3.normalize(); if (a.dot(b) < .2) { b.lerp(a, .7).normalize(); } r.Q.premultiply(tq.setFromUnitVectors(a, b)); n.tip.copy(r.P).addScaledVector(b, n.dir.length()); });
    for (const r of this.list) if (!r.used) { if (r.used === undefined) r.used = /^(hips|chest|neck|head|arm|fore|hand|leg|shin|foot)[LR]?$/.test(r.n) || this.springs.some((s) => s.bones.some((x) => x.r === r)); if (!r.used) this.fk(r); }
    for (const r of this.list) { if (r.p) { tq.copy(r.p.Q).invert(); r.b.position.copy(r.P).sub(r.p.P).applyQuaternion(tq); r.b.quaternion.copy(tq).multiply(r.Q); } else { r.b.position.copy(r.P); r.b.quaternion.copy(r.Q); } }
    // eyes
    this.blinkT -= dt; if (this.blinkT < -.16) this.blinkT = 1.4 + (sin(T * 13.7) * .5 + .5) * 3.2; const bl = this.blinkT < 0 ? sin(clamp(-this.blinkT / .16, 0, 1) * PI) : 0;
    const ey = clamp(this.lookQ[0] - hy, -.45, .45) + sin(T * .7) * .03, ex = clamp(this.lookQ[1] - hx, -.35, .35);
    for (const e of this.eyes) { const o = e.e, yaw = o.yaw || 0; e.ball.rotation.set(ex - (o.pitch || 0) * .8, ey - e.s * yaw * .82, 0); const op = (o.open ?? .8) + ch * -.0, lw = o.low ?? .75; // lid opening angle above / below centre, in radians
      e.up.rotation.set(lerp(-op, .3, bl) + ex * .4 + ch * .12, 0, e.s * (o.tilt || 0)); e.lo.rotation.set(PI + lerp(lw, -.28, bl) - ch * .3, 0, 0); }
    if (this.screen) { const u = this.screen.userData.u; u.uT.value = T; u.uBlink.value = bl; u.uLook.value.set(clamp(this.lookQ[0], -.8, .8), -this.lookQ[1]); }
  }
}

function furShell(L, h) {
  const m = material('fur', { ...(L.m || {}), relief: 'none', sheen: .3 }), base = m.onBeforeCompile; m.side = THREE.FrontSide;
  m.onBeforeCompile = (s) => { base(s); s.uniforms.uH = { value: h }; s.uniforms.uLen = { value: L.fur }; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform float uH,uLen;attribute float furLen;varying float vFur;')
    .replace('#include <begin_vertex>', '#include <begin_vertex>\nvRest=position;vFur=furLen;transformed+=normalize(objectNormal+vec3(0.,-.55,-.25)*uH)*uLen*uH*furLen;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uH;varying float vFur;').replace('#include <color_fragment>', '#include <color_fragment>\nfloat hz=vn(vRest*430.)*.75+vn(vRest*170.)*.35;if(vFur<.12||hz<.28+uH*.62)discard;diffuseColor.rgb*=.72+.5*uH;'); };
  m.customProgramCacheKey = () => 'fur'; return m;
}
