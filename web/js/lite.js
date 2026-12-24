// The light look: same scene, but lighting is baked into vertex colours and the costly passes are off.
import * as THREE from 'three';
import { MOON, smooth, noise } from './common.js';
import { START } from './curve.js';
import { patternShader } from '../kart/cosmetics.js';

const lerp = (a, b, t) => a + (b - a) * t, mix = (a, b, t) => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
const SKY = [0.17, 0.31, 0.50], GROUND = [0.07, 0.08, 0.19], MOONLIGHT = [0.50, 0.64, 0.86], BODY = [0.012, 0.030, 0.078];
function light(nx, ny, nz) {
  const m = Math.max(0, nx * MOON.x + ny * MOON.y + nz * MOON.z), h = ny * 0.5 + 0.5, a = mix(GROUND, SKY, h);
  return [a[0] + MOONLIGHT[0] * m, a[1] + MOONLIGHT[1] * m, a[2] + MOONLIGHT[2] * m];
}
/* What each kind of surface is made of, per vertex: [albedo, added glow]. */
const SURFACE = {
  snow(x, y, z, nx, ny) {
    const rock = 1 - smooth(0.60, 0.73, ny + noise(x * 0.11, z * 0.11) * 0.22);
    return [mix(mix([0.74, 0.84, 0.97], [0.90, 0.95, 1], noise(x * 0.05, z * 0.05) + 0.5), [0.09, 0.12, 0.19], rock), mix(BODY, [0, 0, 0], rock * 0.8)];
  },
  ice(x, y, z, nx, ny, nz, o) {
    const body = noise(x * 0.16 + y * 0.11, z * 0.16 + y * 0.07) + 0.5, sn = smooth(0.52, 0.74, ny + (body - 0.5) * 0.5) * o.snow;
    const ice = mix([0.035, 0.15, 0.28], [0.16, 0.48, 0.64], smooth(0.3, 0.72, body));
    return [mix(ice, [0.82, 0.90, 0.99], sn), [0.010 * (1 - sn) * o.deep, 0.062 * (1 - sn) * o.deep + BODY[1] * sn, 0.098 * (1 - sn) * o.deep + BODY[2] * sn]];
  },
};

const stripe = (() => { // road picture: ice in the middle, snow at the sides, red and white kerbs
  const W = 256, H = 128; let tex = null;
  return () => {
    if (tex) return tex;
    const c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d'), px = (x) => ((x + 12.6) / 25.2) * W;
    g.fillStyle = '#dfeafc'; g.fillRect(0, 0, W, H);
    g.fillStyle = '#356b96'; g.fillRect(px(-5.3), 0, px(5.3) - px(-5.3), H);
    for (const [x, w, col] of [[-3.6, 1.1, '#4a85ae'], [-1.0, 0.5, '#2c5c86'], [0.9, 1.4, '#457da8'], [3.3, 0.8, '#2d5f88']]) { g.fillStyle = col; g.fillRect(px(x), 0, px(x + w) - px(x), H); }
    let seed = 5; const r = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    for (let i = 0; i < 260; i++) { const side = r() > 0.5 ? 1 : -1, x = side * (4.2 + r() * 1.3), y = r() * H; g.fillStyle = 'rgba(226,238,255,0.55)'; g.beginPath(); g.ellipse(px(x), y, 2 + r() * 5, 1 + r() * 4, 0, 0, 7); g.fill(); }
    g.strokeStyle = 'rgba(190,230,255,0.22)'; g.lineWidth = 1;
    for (let i = 0; i < 26; i++) { let x = px(-4.5 + r() * 9), y = r() * H; g.beginPath(); g.moveTo(x, y); for (let k = 0; k < 3; k++) { x += (r() - 0.5) * 16; y += r() * 12; g.lineTo(x, y); } g.stroke(); }
    tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; tex.wrapT = THREE.RepeatWrapping; tex.anisotropy = 8; return tex;
  };
})();

/* Kerbs on the bends and the chequered start line, added on top of the road picture. */
function roadMarks(mat) {
  mat.onBeforeCompile = (s) => {
    s.uniforms.uStart = { value: START };
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec2 aRoad;attribute float aCurve;varying vec2 vR;varying float vK;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvR=aRoad;vK=aCurve;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 vR;varying float vK;uniform float uStart;').replace('#include <map_fragment>', `#include <map_fragment>
      float ax=abs(vR.x),ds=vR.y-uStart;
      if(vK>.016&&ax>5.05&&ax<6.1)diffuseColor.rgb=(fract(vR.y/3.2)>.5?vec3(.62,.04,.08):vec3(.8,.86,1.))*.8;
      if(ds>0.&&ds<3.&&ax<5.05)diffuseColor.rgb=mod(floor(vR.x+6.)+floor(ds),2.)>.5?vec3(.85):vec3(.02,.03,.06);`);
  };
  mat.customProgramCacheKey = () => 'lite-road';
  return mat;
}
const colorCache = new Map(), shared = new Map();
/** Forget what was made for the last track. */
export const resetLite = () => { colorCache.clear(); shared.clear(); };
function bake(geo, kind, mat) {
  const P = geo.attributes.position, key = P.uuid || (P.uuid = THREE.MathUtils.generateUUID());
  const id = kind + key; let col = colorCache.get(id);
  if (!col) {
    const N = geo.attributes.normal, C = geo.attributes.color, G = geo.attributes.aGlow && !geo.attributes.aGlow.isInstancedBufferAttribute ? geo.attributes.aGlow : null, o = mat.userData, a = new Float32Array(P.count * 3);
    for (let i = 0; i < P.count; i++) {
      const x = P.getX(i), y = P.getY(i), z = P.getZ(i), nx = N.getX(i), ny = N.getY(i), nz = N.getZ(i), L = light(nx, ny, nz);
      let alb, add = [0, 0, 0];
      if (kind === 'road') alb = [1, 1, 1];
      else if (SURFACE[kind]) [alb, add] = SURFACE[kind](x, y, z, nx, ny, nz, o);
      else { alb = C ? [C.getX(i), C.getY(i), C.getZ(i)] : [mat.color.r, mat.color.g, mat.color.b]; const sn = alb[2] > 0.6 && alb[0] > 0.55 ? 1 : 0; add = mix([0, 0, 0], BODY, sn); }
      for (let k = 0; k < 3; k++) a[i * 3 + k] = alb[k] * (L[k] + (G ? G.array[i * 3 + k] : 0)) + add[k];
    }
    col = new THREE.BufferAttribute(a, 3); colorCache.set(id, col);
  }
  const g = new THREE.BufferGeometry(); g.index = geo.index; g.setAttribute('position', P); g.setAttribute('color', col);
  if (geo.attributes.aGlow?.isInstancedBufferAttribute) g.setAttribute('aGlow', geo.attributes.aGlow);
  if (kind === 'road') { g.setAttribute('aRoad', geo.attributes.aRoad); g.setAttribute('aCurve', geo.attributes.aCurve); const R = geo.attributes.aRoad, uv = new Float32Array(P.count * 2); for (let i = 0; i < P.count; i++) { uv[i * 2] = (R.getX(i) + 12.6) / 25.2; uv[i * 2 + 1] = R.getY(i) / 12.8; } g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); }
  if (geo.boundingBox) g.boundingBox = geo.boundingBox; if (geo.boundingSphere) g.boundingSphere = geo.boundingSphere;
  return g;
}
/* Instanced scenery keeps the warm light of nearby lamps. */
function lampTint(mat) {
  mat.onBeforeCompile = (s) => {
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 aGlow;varying vec3 vGlow;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvGlow=aGlow;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vGlow;').replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.rgb*=1.+vGlow*1.6;');
  };
  mat.customProgramCacheKey = () => 'lite-glow';
  return mat;
}
const once = (k, f) => { let v = shared.get(k); if (!v) shared.set(k, (v = f())); return v; };
function sceneryPair(mesh) {
  const mat = mesh.material, kind = mat.userData.kind;
  if (kind === 'lake') return { geo: mesh.geometry, mat: once('lake', () => new THREE.MeshBasicMaterial({ color: new THREE.Color(0.03, 0.115, 0.19) })) };
  if (kind === 'crystal') return { geo: mesh.geometry, mat: once('crystal', () => new THREE.MeshBasicMaterial({ color: new THREE.Color(1.25, 1.25, 1.25) })) };
  const inst = mesh.isInstancedMesh, geo = bake(mesh.geometry, kind, mat);
  const m = once(`${kind}|${!!inst}|${mat.side}`, () => {
    const made = new THREE.MeshBasicMaterial({ vertexColors: true, side: mat.side, map: kind === 'road' ? stripe() : null });
    return kind === 'road' ? roadMarks(made) : inst && mesh.geometry.attributes.aGlow ? lampTint(made) : made;
  });
  return { geo, mat: m };
}
function racerMat(m) {
  if (!m.isMeshStandardMaterial || m.defines?.USE_UV !== undefined || m.customProgramCacheKey?.().startsWith('eye')) return m;
  return once('r' + m.uuid, () => {
    const made = new THREE.MeshLambertMaterial({ color: m.color, vertexColors: m.vertexColors, emissive: m.emissive, emissiveIntensity: m.emissiveIntensity, side: m.side, transparent: m.transparent, opacity: m.opacity }), L = m.userData.look;
    if (L?.pattern) { made.onBeforeCompile = (s) => patternShader(s, L); made.customProgramCacheKey = () => 'lite-pattern|' + L.pattern; } // bought paint and clothes
    return made;
  });
}

const blobTexture = (() => { let t = null; return () => { if (t) return t; const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'), gr = g.createRadialGradient(32, 32, 6, 32, 32, 31); gr.addColorStop(0, 'rgba(0,0,0,.75)'); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gr; g.fillRect(0, 0, 64, 64); return (t = new THREE.CanvasTexture(c)); }; })();
/** Adds the fake round shadow to a racer and remembers both looks on each of its meshes. */
export function prepareRacer(r) {
  if (r.liteReady) return r;
  r.group.traverse((m) => {
    if (!m.isMesh || !m.material) return;
    if (m.material.colorWrite === false) { m.userData.fullOnly = true; return; } // shadow caster stand-in
    m.userData.full = m.material; m.userData.lite = racerMat(m.material);
  });
  const blob = new THREE.Mesh(new THREE.PlaneGeometry(1.45, 2.5).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: blobTexture(), transparent: true, depthWrite: false }));
  blob.position.y = 0.02; blob.userData.liteOnly = true; r.group.add(blob); r.liteReady = true; return r;
}
export function lookRacer(r, on) {
  r.group.traverse((m) => { const u = m.userData; if (u.fullOnly) m.visible = !on; if (u.liteOnly) m.visible = on; if (u.full) m.material = on ? u.lite : u.full; });
}

/* The sky and aurora photographed once, so the light look pays nothing for them. */
export function skyPicture(renderer, sky) {
  const rt = new THREE.WebGLCubeRenderTarget(512, { type: THREE.HalfFloatType }), cam = new THREE.CubeCamera(1, 6000, rt), stage = new THREE.Scene(), home = sky.parent, was = sky.position.clone(), tone = renderer.toneMapping;
  renderer.toneMapping = THREE.NoToneMapping; sky.position.set(0, 0, 0); stage.add(sky); cam.update(renderer, stage); home.add(sky); sky.position.copy(was); renderer.toneMapping = tone;
  return rt;
}

export function createLite(renderer, scene, { sky }) {
  let picture = null, env = null, swaps = null, on = false;
  const FOG = new THREE.Fog(new THREE.Color(0.030, 0.075, 0.150), 45, 320), thick = scene.fog;
  function collect() {
    swaps = [];
    scene.traverse((m) => { if (m.isMesh && m.material?.userData?.kind) swaps.push({ m, fullGeo: m.geometry, fullMat: m.material, ...sceneryPair(m) }); });
  }
  return {
    get on() { return on; },
    dispose() { picture?.dispose(); },
    set(v, reach = 1) {
      if (!swaps) collect();
      if (v && !picture) picture = skyPicture(renderer, sky);
      if (!env) env = scene.environment;
      on = v;
      for (const s of swaps) { s.m.geometry = v ? s.geo : s.fullGeo; s.m.material = v ? s.mat : s.fullMat; }
      sky.visible = !v; scene.background = v ? picture.texture : null; scene.environment = v ? null : env;
      scene.fog = v ? FOG : thick; FOG.far = 150 + 190 * reach;
      renderer.toneMapping = v ? THREE.ACESFilmicToneMapping : THREE.NoToneMapping; renderer.toneMappingExposure = v ? 0.74 : 1;
    },
  };
}
