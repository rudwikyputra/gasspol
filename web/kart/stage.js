// stage.js: puts a driver and a kart in the garage and moves the camera. No DOM in here, the page does the buttons.
import * as THREE from 'three';
import { Driver } from './rig.js';
import { Kart, KARTS } from './karts.js';
import { ALL_KARTS, SPECIAL_KARTS, findKart } from './karts-special.js';
import { applyLook } from './cosmetics.js';
import { DRIVERS } from './drivers.js';
import { createGarage } from './garage.js';
const { sin, cos, PI, min, max, exp } = Math, damp = (a, b, k, dt) => a + (b - a) * (1 - exp(-k * dt));
const roofed = (id) => id === 'gerobak' || id === 'bajaj' || id === 'angkot' || id === 'pinisi'; // tall karts need the camera further back
const back = (x) => { const c = 1.9; return 1 + (c + 1) * (x - 1) ** 3 + c * (x - 1) ** 2; };

export class Stage {
  constructor({ renderer, makeCanvas, props, quality = 2, still = false }) {
    Object.assign(this, { r: renderer, q: quality, still }); renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap; renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.02;
    this.g = createGarage({ renderer, makeCanvas, props, quality }); this.scene = this.g.scene; this.cam = new THREE.PerspectiveCamera(30, 1, .1, 40); this.geo = {}; this.drivers = {}; this.karts = {}; this.t = 0; this.view = 'badan'; this.yaw = .0; this.tilt = 0; this.zoom = 1; this.spinV = 0; this.pointer = new THREE.Vector2(); this.pos = new THREE.Vector3(.6, 1.2, 6); this.tgt = new THREE.Vector3(0, .8, 1); this.off = [0, 0]; this.idleT = 9; this.table = this.g.table; this.table.rotation.y = -.62;
  }
  give(id, geo) { this.geo[id] = geo; }
  driver(id) { return this.drivers[id] || (this.drivers[id] = new Driver(DRIVERS.find((d) => d.id === id).make(), { geo: this.geo[id], fur: this.q > 1 ? 10 : this.q ? 6 : false, detail: this.geo[id] ? 1 : .8 })); }
  kart(id) { return this.karts[id] || (this.karts[id] = new Kart(findKart(id), { geo: this.geo[id], detail: this.geo[id] ? 1 : .75 })); }
  setDriver(id, quick) { if (this.did === id) return; const o = this.D; if (o) { this.out = o; this.outT = 0; } this.did = id; const d = this.D = this.driver(id); this.def = DRIVERS.find((x) => x.id === id); if (this.out === d) { this.out = null; } this.scene.add(d.group); d.sat = this.view === 'kart' ? 1 : 0; this.inT = quick ? 9 : 0; d.snapPose(d.sat ? 'drive' : 'stand', this.K?.anchors); this.dress(); this.yaw = 0; if (!quick) d.cheer(); }
  setKart(id, quick) { if (this.kid === id) return; if (this.K) this.table.remove(this.K.group); this.kid = id; const k = this.K = this.kart(id); this.dress(); this.table.add(k.group); k.group.position.y = .15; this.kT = quick ? 9 : 0; if (this.D) this.D.anchors = k.anchors; }
  /** try on paint, hat, outfit and glasses: { paint, hat, outfit, glasses }, {} = plain. Stays on when the driver or kart changes. */
  setLook(look) { this.wear = look || {}; this.dress(); }
  dress() { const { K, D, def, wear = {} } = this; if (K) { applyLook({ kart: K }, {}); if (def) K.paint(def.color, def.accent); applyLook({ kart: K }, wear); } if (D) applyLook({ driver: D }, wear); }
  setView(v) { this.view = v; this.zoom = 1; this.tilt = 0; if (v !== 'kart') this.yaw = 0; if (this.D) this.D.setPose(v === 'kart' ? 'drive' : 'stand', this.K?.anchors); }
  /** move the picture's centre: x,y in fractions of the screen, w = share of the height that is free for the picture */
  frameArea(x, y, free) { this.area = [x, y, free]; }
  resize(w, h) { this.w = w; this.h = h; this.cam.aspect = w / h; this.r.setSize(w, h, false); }
  drag(dx, dy) { this.yaw += dx * .008; this.spinV = dx * .008; this.tilt = THREE.MathUtils.clamp(this.tilt + dy * .003, -.25, .5); this.idleT = 0; }
  place(d, p, dt) { // blends between the floor spot and the seat, with a hop
    const T = this.table, a = new THREE.Vector3(-.28, 0, 1.72), b = new THREE.Vector3(.75, .15, -.1), e = p * p * (3 - 2 * p), hop = sin(p * PI) * .75; d.group.position.lerpVectors(a, b, e); d.group.position.y += hop; let ty = T.rotation.y; const sy = (this.did === 'rangga' ? .62 : .12) + this.yaw; let df = (ty - sy) % (2 * PI); if (df > PI) df -= 2 * PI; if (df < -PI) df += 2 * PI; d.group.rotation.y = sy + df * e; }
  frame(dt) {
    dt = min(dt, .05); const mv = this.still ? 0 : 1; this.t += dt * mv; const t = this.t, D = this.D, K = this.K, V = this.view, T = this.table; this.idleT += dt;
    if (V === 'kart') { T.rotation.y += this.yaw - (this.py || 0); if (this.idleT > 2.5) T.rotation.y += dt * .22 * mv; } this.py = V === 'kart' ? this.yaw : 0; if (V === 'kart') { } else { let g = -.62; let df = (g - T.rotation.y) % (2 * PI); if (df > PI) df -= 2 * PI; if (df < -PI) df += 2 * PI; T.rotation.y += df * (1 - exp(-3 * dt)); this.py = 0; }
    if (V === 'kart') this.yaw = this.py = 0;
    else if (this.idleT > 4) this.yaw = damp(this.yaw % (2 * PI), 0, 1.5, dt);
    // kart drop
    if (K) { this.kT += dt / .55; const x = min(this.kT, 1), s = this.kT < 1 ? max(.02, back(x)) : 1, w = this.kT < 2 ? sin(max(0, this.kT - .5) * 13) * exp(-max(0, this.kT - .5) * 4) * .07 : 0; K.group.scale.set(s * (1 - w * .6), s * (1 + w), s * (1 - w * .6)); K.steer = sin(t * .7) * .35 * (V === 'kart' ? 1 : .3); K.update(t, dt); }
    if (D) { D.sat = THREE.MathUtils.clamp(D.sat + (V === 'kart' ? 1 : -1) * dt * 1.55, 0, 1); this.inT += dt / .5; const x = min(this.inT, 1), s = this.inT < 1 ? max(.02, back(x)) : 1; D.group.scale.setScalar(s); this.place(D, D.sat, dt); D.steer = K ? K.steer : 0; D.look = this.look || (this.look = new THREE.Vector3()); this.look.copy(this.cam.position).add(new THREE.Vector3(this.pointer.x * 1.6, this.pointer.y * 1.0, 0)); D.update(t, dt); }
    if (this.out) { this.outT += dt / .22; const s = 1 - min(1, this.outT); this.out.group.scale.setScalar(max(.01, s)); if (s <= 0) { this.scene.remove(this.out.group); this.out = null; } }
    this.g.update(t); if (D) { const q = 1 - D.sat, w = { bimo: .95, guri: 1.15, kelip: .5, komo: .85, uta: .8 }[this.did] || .66; this.g.feet.scale.set(w, w * .8, 1).multiplyScalar(max(.01, q)); this.g.feet.material.opacity = .75 * q; }
    // camera
    const H = D ? D.def.bones.find((b) => b[0] === 'head')[2][1] : .9, top = { nara: 1.24, bimo: 1.42, kelip: .9, rangga: 1.5, baut: 1.36, guri: 1.16, komo: 1.22, uta: 1.14 }[this.did] || 1.3, asp = this.w / this.h, [ax, ay, free] = this.area || [0, 0, .8], narrow = min(1, asp * 1.12);
    let hh, tg, az, el; if (V === 'wajah') { hh = { nara: .68, bimo: .78, kelip: .58, rangga: .74, baut: .74, guri: .72, komo: .72, uta: .64 }[this.did] || .7; tg = [-.28, H + { rangga: .1, guri: .2, kelip: .15, baut: .2 }[this.did] || H + .14, 1.74]; az = .1; el = .05; if (!Number.isFinite(tg[1])) tg[1] = H + .14; hh /= min(1, asp * 1.35); }
    else if (V === 'kart') { const cart = roofed(this.kid); hh = max(cart ? 1.95 : 1.7, 2.35 / asp * free); tg = [.75, cart ? .84 : .68, -.1]; az = -.12; el = .2; } else { hh = max(top * 1.12, 1.25); tg = [asp > 1 ? -.02 : -.24, top * .5, 1.4]; az = .13; el = .1; hh = max(hh, ({ bimo: 1.32, guri: 1.25 }[this.did] || 1.0) / asp * free); }
    this.hh = damp(this.hh || hh, hh, 4, dt); const d = (this.hh / free) / (2 * Math.tan(this.cam.fov * PI / 360)) * this.zoom, E = THREE.MathUtils.clamp(el + this.tilt, -.02, .7); const sway = mv * sin(t * .35) * .035; void narrow;
    this.tgt.lerp(new THREE.Vector3(...tg), 1 - exp(-4 * dt)); const p = new THREE.Vector3(this.tgt.x + sin(az + sway) * cos(E) * d, max(.12, this.tgt.y + sin(E) * d), this.tgt.z + cos(az + sway) * cos(E) * d); this.pos.lerp(p, 1 - exp(-5 * dt)); this.cam.position.copy(this.pos); this.cam.lookAt(this.tgt);
    this.off[0] = damp(this.off[0], ax, 5, dt); this.off[1] = damp(this.off[1], ay, 5, dt); this.cam.setViewOffset(this.w, this.h, -this.off[0] * this.w, -this.off[1] * this.h, this.w, this.h); this.cam.updateProjectionMatrix(); this.cam.updateMatrixWorld();
    this.g.key.target.position.set(V === 'kart' ? .6 : -.1, .5, V === 'kart' ? .1 : 1.2);
  }
  setOutdoors(v) { this.outdoors = !!v; this.g.outdoors(this.outdoors); }
  render() { const pr = this.r.getPixelRatio(); if (this.q > 1 && !this.outdoors) this.g.reflect(this.cam, Math.round(this.w * pr / 2), Math.round(this.h * pr / 2)); else this.g.noReflect(); this.r.render(this.scene, this.cam); }
  setQuality(q) { this.q = q; const g = this.g; if (q < 2) g.noReflect(); if (q < 1) { g.sun.castShadow = false; g.sun.intensity = 1.6; for (const k in this.drivers) this.drivers[k].group.traverse((o) => { if (o.renderOrder > 0) o.visible = false; }); } }
  /** draws one avatar or kart picture into the lower left s x s pixels of the canvas */
  portrait(kind, id, s) {
    const S = this.ps || (this.ps = (() => { const c = new THREE.Scene(); c.environment = this.scene.environment; c.environmentIntensity = .8; const k = new THREE.DirectionalLight('#fff0d8', 3.4); k.position.set(2, 2.6, 3); const r = new THREE.DirectionalLight('#8fdcff', 3); r.position.set(-3, 1.5, -2); c.add(k, r, new THREE.HemisphereLight('#fff', '#a07060', .7)); return c; })()), c = new THREE.PerspectiveCamera(22, 1, .1, 20), r = this.r;
    let o, par, d; if (kind === 'driver') { d = DRIVERS.find((x) => x.id === id); const w = this.driver(id); par = w.group.parent; o = w.group; const was = [o.position.clone(), o.rotation.y, w.look, w.mode, w.target]; w.look = null; o.position.set(0, 0, 0); o.scale.setScalar(1); o.rotation.y = id === 'rangga' ? .75 : .38; S.background = C2(d.color, id); S.add(o); w.lookQ = [-.4, 0]; w.snapPose('stand'); const h = w.def.bones.find((b) => b[0] === 'head')[2][1], f = { nara: [.13, 1.62], bimo: [.14, 1.95], kelip: [.14, 1.42], rangga: [.1, 1.72, .05], baut: [.21, 1.85], guri: [.22, 2.0], komo: [.1, 1.8], uta: [.1, 1.55] }[id]; c.position.set(f[2] || 0, h + f[0] + .1, f[1]); c.lookAt(f[2] || 0, h + f[0], 0); shot(this); par ? par.add(o) : S.remove(o); o.position.copy(was[0]); o.rotation.y = was[1]; w.look = was[2]; if (par) w.snapPose(was[4] ? 'drive' : 'stand', this.K?.anchors); }
    else { const w = this.kart(id); par = w.group.parent; o = w.group; const y = o.position.y; applyLook({ kart: w }, {}); w.paint('#d8452f', '#ffc23a'); o.position.y = 0; o.scale.setScalar(1); const R = new THREE.Group(); R.add(o); R.rotation.y = .75; S.add(R); S.background = new THREE.Color('#1f6d71'); const ta = roofed(id); c.position.set(0, ta ? 1.7 : 1.5, ta ? 6.6 : 5.6); c.lookAt(0, ta ? .78 : .36, 0); w.update(0, 0); shot(this); S.remove(R); if (par) { par.add(o); } o.position.y = y; if (w === this.K) this.dress(); }
    function shot(st) { const sm = r.shadowMap.enabled, sz = st.w ? [st.w, st.h] : [s, s], pr = r.getPixelRatio(); c.updateMatrixWorld(); r.setScissorTest(true); r.setViewport(0, 0, s / pr, s / pr); r.setScissor(0, 0, s / pr, s / pr); r.render(S, c); r.render(S, c); /* twice: the first pass after a light change can miss skinned meshes */ r.setScissorTest(false); r.setViewport(0, 0, ...sz); void sm; }
  }
}
const C2 = (c, id) => new THREE.Color({ nara: '#ffb347', bimo: '#c8372d', kelip: '#17a3b5', rangga: '#e3b04b', baut: '#e8622c', guri: '#1f7f82', komo: '#e8a93a', uta: '#2a6f78' }[id] || c);
export { DRIVERS, KARTS, SPECIAL_KARTS, ALL_KARTS };
