import * as THREE from 'three';
import { DRIVERS } from '../kart/drivers.js';
import { Kart } from '../kart/karts.js';
import { findKart } from '../kart/karts-special.js';
import { applyLook } from '../kart/cosmetics.js';
import { Driver } from '../kart/rig.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { unpack } from '../kart/baked.js';
import { LAMPS, U, clamp, lerp, noise } from './common.js';

/* Drivers and karts come from the shared set. Here they pick up this scene's light: nearby lamps, moon rim and settled snow. */
export const CAST = ['nara', 'bimo', 'kelip', 'rangga'];
const PIPES = { kancil: [0.24, 0.47, -0.95], badai: [0.20, 0.24, -0.92], gerobak: [0.24, 0.40, -0.86], ombak: [0.15, 0.20, -0.96], bajaj: [0.47, 0.60, -0.96], becak: [0.29, 0.93, -0.92], angkot: [0.22, 0.30, -0.93], pinisi: [0.25, 0.32, -0.98] };
const SCALE = 1.5;
let loadJson = async (p) => (await fetch(new URL(p, import.meta.url))).json();
export const setLoader = (f) => { loadJson = f; };

function light(m, snow) {
  const base = m.onBeforeCompile, own = base && base.length > 0, first = m.customProgramCacheKey?.() ?? '', keyOf = own ? m.customProgramCacheKey : () => first, rest = /clay|fur/.test(first);
  m.onBeforeCompile = (s, r) => {
    if (own) base.call(m, s, r); Object.assign(s.uniforms, { uLP: U.uLP, uLC: U.uLC, uNoise: U.uNoise });
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\n${LAMPS}\nuniform sampler2D uNoise;`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
      {mat3 iv=transpose(mat3(viewMatrix));vec3 Pw=cameraPosition-iv*vViewPosition,Nw=normalize(iv*normal),Vw=normalize(iv*vViewPosition);
      ${snow && rest ? 'float sn=smoothstep(.55,.92,Nw.y)*smoothstep(.50,.62,texture2D(uNoise,vRest.xz*.55+vRest.y*.3).a+.10*(texture2D(uNoise,vRest.xz*2.3).g-.5))*.85;diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.80,.88,.98),sn);roughnessFactor=mix(roughnessFactor,.9,sn);' : ''}
      totalEmissiveRadiance+=lampDiffuse(Pw,Nw)*diffuseColor.rgb+lampStreak(Pw,Nw,Vw,60.)*.35*(1.-roughnessFactor);
      totalEmissiveRadiance+=pow(1.-max(dot(Nw,Vw),0.),3.)*vec3(.05,.10,.16);totalEmissiveRadiance+=diffuseColor.rgb*(.25+.75*max(dot(Nw,Vw),0.))*vec3(.13,.15,.20);}`);
  };
  m.customProgramCacheKey = () => keyOf.call(m) + (snow ? '|lit-snow' : '|lit'); m.needsUpdate = true;
}

/** o = { id, kart, look, full, fur, snow, name }. The look is fixed for this racer: build another one for another look (see lookKey). */
export async function makeRacer(i, o = {}) {
  const D = DRIVERS.find((d) => d.id === (o.id || CAST[i])), K = findKart(o.kart || D.kart), load = async (id) => unpack(await loadJson(`../kart/${o.full ? 'baked' : 'lite'}/${id}.json`));
  const [kg, dg] = await Promise.all([load(K.id), load(D.id)]), kart = new Kart(K, { geo: kg }).paint(D.color, D.accent), driver = new Driver(D.make(), { geo: dg, fur: o.fur || false }); applyLook({ kart, driver }, o.look);
  const G = new THREE.Group(), tilt = new THREE.Group(); G.scale.setScalar(SCALE); G.add(tilt); tilt.add(kart.group, driver.group); driver.snapPose('drive', kart.anchors);
  const seen = new Set(), glow = []; G.traverse((m) => { if (!m.material || seen.has(m.material)) return; seen.add(m.material); const inKart = kart.materials.includes(m.material); if (m.material.emissiveIntensity === 0.75 && inKart) { m.material.emissiveIntensity = 5; glow.push(m.material); return; } if (m.material.isMeshStandardMaterial) light(m.material, inKart && o.snow !== false); });
  G.traverse((m) => { if (m.isMesh) { m.frustumCulled = false; m.castShadow = false; } });
  { // a handful of simple shapes throws the shadow for the whole racer
    const [tf, yf, zf, tr, yr, zr] = kart.def.track, wh = (x, y, z, w) => new THREE.CylinderGeometry(y * 0.94, y * 0.94, w, 12).rotateZ(Math.PI / 2).translate(x, y, z), sh = [new THREE.BoxGeometry(0.42, 0.20, 1.55).translate(0, 0.28, 0.05), new THREE.BoxGeometry(0.62, 0.05, 0.16).translate(0, 0.70, -0.74), new THREE.CapsuleGeometry(0.15, 0.28, 3, 8).translate(0, 0.60, -0.2), new THREE.SphereGeometry(0.19, 10, 8).translate(0, 0.96, -0.14)]; for (const s of [-1, 1]) sh.push(wh(s * tf, yf, zf, 0.13), wh(s * tr, yr, zr, 0.18)); if (K.id === 'gerobak' || K.id === 'bajaj') sh.push(new THREE.BoxGeometry(0.9, 0.05, K.id === 'bajaj' ? 1 : 1.25).translate(0, K.id === 'bajaj' ? 1.58 : 1.48, K.id === 'bajaj' ? -0.2 : -0.05));
    const p = new THREE.Mesh(mergeGeometries(sh.map((g) => g.toNonIndexed())), new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false })); p.castShadow = true; p.frustumCulled = false; tilt.add(p); }
  const [tf, , zf, tr, , zr] = kart.def.track;

  const box = new THREE.Box3().setFromObject(kart.group), nose = box.max.z / SCALE, back = box.min.z / SCALE;
  const fg = new THREE.ConeGeometry(0.055, 0.42, 12, 6, true).translate(0, 0.21, 0).rotateX(-Math.PI / 2 + 0.12), flames = [-1, 1].map((s) => { const m = new THREE.Mesh(fg, new THREE.ShaderMaterial({ uniforms: { uTime: U.uTime, k: { value: 0 }, s: { value: s * 3 + i } }, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, vertexShader: 'varying float h;uniform float uTime,k,s;void main(){h=clamp(-position.z/.42,0.,1.);vec3 p=position;p.xy*=1.+.25*sin(uTime*50.+s+h*9.);p.z*=.2+k*1.5+.10*sin(uTime*63.+s);gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);}', fragmentShader: 'varying float h;uniform float k;void main(){vec3 c=mix(vec3(.35,1.6,3.4),vec3(1.5,.35,2.2),smoothstep(.2,.8,h));gl_FragColor=vec4(c*pow(1.-h,1.6)*k,1.);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}' })); const [px, py, pz] = PIPES[K.id]; m.position.set(s * px, py, pz); if (K.id === 'bajaj') m.scale.set(1.7, 1.7, 1.4); m.renderOrder = 6; tilt.add(m); return m.material.uniforms.k; });
  if (K.id === 'kancil') for (const s of [-1, 1]) { // the open-wheeler gets a pair of night lamps
    const shell = new THREE.Mesh(new THREE.SphereGeometry(0.062, 18, 12).scale(1, 1, 1.3), new THREE.MeshStandardMaterial({ color: 0xd5dade, metalness: 1, roughness: 0.25 })), lens = new THREE.Mesh(new THREE.SphereGeometry(0.052, 16, 10).scale(1, 1, 0.5), new THREE.MeshBasicMaterial({ color: new THREE.Color(7, 5.4, 3.2) })); shell.position.set(s * 0.215, 0.375, 0.60); lens.position.set(s * 0.215, 0.375, 0.665); shell.castShadow = true; light(shell.material, false); tilt.add(shell, lens);
  }
  const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 1.25, 6, 20, 1, true).rotateX(-Math.PI / 2).translate(0, 0, 3), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, vertexShader: 'varying float h;varying vec3 n,v;void main(){h=position.z/6.;n=normalMatrix*normal;vec4 m=modelViewMatrix*vec4(position,1.);v=-m.xyz;gl_Position=projectionMatrix*m;}', fragmentShader: 'varying float h;varying vec3 n,v;void main(){float f=abs(dot(normalize(n),normalize(v)));gl_FragColor=vec4(vec3(1.,.82,.52)*pow(1.-h,2.2)*f*f*.08,1.);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}' })); beam.position.set(0, 0.36, nose - 0.06); beam.rotation.x = 0.05; beam.renderOrder = 6; tilt.add(beam);

  /* Weight shift on springs: the body rolls out of the corner and settles late, bumps travel through the seat. */
  const st = { roll: 0, rv: 0, y: 0, yv: 0, p: 0, pv: 0, steer: 0 }, wp = new THREE.Vector3(), fw = new THREE.Vector3(), rt = new THREE.Vector3(); driver.look = new THREE.Vector3();
  const spring = (k, v, to, s, d, dt) => { st[v] += ((to - st[k]) * s - st[v] * d) * dt; st[k] += st[v] * dt; };
  function update(dt, m) {
    const n = Math.max(1, Math.ceil(dt / 0.02)), h = dt / n, bump = noise(m.t * 4.4 + i * 9, i) * 0.6 + noise(m.t * 11 + i * 5, 3) * 0.35;
    for (let q = 0; q < n; q++) { spring('roll', 'rv', clamp(-m.k * 1.9 - m.drift * 0.05, -0.12, 0.12), 60, 8, h); spring('y', 'yv', bump * 0.022, 190, 13, h); spring('p', 'pv', -m.boost * 0.05 + bump * 0.012, 80, 10, h); }
    st.steer += (clamp(m.k * 13 - m.drift * 1.5, -1, 1) - st.steer) * Math.min(1, dt * 7);
    tilt.position.y = Math.max(0, st.y); tilt.rotation.set(st.p, 0, -st.roll); kart.speed = m.speed / SCALE; kart.steer = driver.steer = st.steer; kart.update(m.t, dt);
    kart.parts.b.position.y += st.y * 0.6; for (const w of kart.wheels) w.y.position.y = w.R + bump * 0.008 * Math.sign(w.y.position.x);
    G.updateWorldMatrix(true, true); wp.setFromMatrixPosition(driver.group.matrixWorld); fw.set(0, 0, 1).transformDirection(G.matrixWorld); rt.set(1, 0, 0).transformDirection(G.matrixWorld);
    const gust = 0.030 + 0.016 * noise(m.t * 2.3, i + 4) + 0.012 * noise(m.t * 9, i); if (driver.last) driver.last.copy(wp).addScaledVector(fw, -gust * clamp(m.speed / 22, 0, 1.4)).addScaledVector(rt, clamp(-m.drift * 0.035 + st.rv * 0.01, -0.04, 0.04));
    driver.look.copy(m.lookAt); driver.update(m.t, dt); flames.forEach((f) => { f.value = Math.abs(m.drift) * 0.35 + m.boost * 0.9; });
  }
  return { group: G, tilt, kart, driver, update, rear: { x: tr * SCALE, z: zr * SCALE }, front: { x: tf * SCALE, z: zf * SCALE }, nose: nose * SCALE, name: o.name || D.name };
}
