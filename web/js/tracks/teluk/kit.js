// Loads the sculpted meshes in assets.js and gives them one shared painted material.
import * as THREE from 'three';
const bytes = s => { const b = atob(s), a = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) a[i] = b.charCodeAt(i); return a.buffer; };

export function unpack(m) {
  const g = new THREE.BufferGeometry(), q = new Uint16Array(bytes(m.p)), p = new Float32Array(m.n * 3), nr = new Int8Array(bytes(m.nr));
  const n = new Float32Array(m.n * 3);
  for (let i = 0; i < m.n; i++) for (let k = 0; k < 3; k++) { p[i * 3 + k] = m.lo[k] + q[i * 4 + k] / 65535 * m.s[k]; n[i * 3 + k] = nr[i * 4 + k] / 127; }
  g.setAttribute('position', new THREE.BufferAttribute(p, 3));
  g.setAttribute('normal', new THREE.BufferAttribute(n, 3));
  g.setAttribute('paint', new THREE.BufferAttribute(new Uint8Array(bytes(m.c)), 4, true));
  g.setAttribute('surf', new THREE.BufferAttribute(new Uint8Array(bytes(m.m)), 4, true));
  g.setIndex(new THREE.BufferAttribute(m.w === 2 ? new Uint16Array(bytes(m.i)) : new Uint32Array(bytes(m.i)), 1));
  return g;
}

// paint = colour + baked occlusion, surf = roughness, metalness, clearcoat, tint mask
export function sculptMaterial({ tint = '#ffffff', coat = false, rim = 0.35, instTint = false } = {}) {
  const M = coat ? THREE.MeshPhysicalMaterial : THREE.MeshStandardMaterial;
  const mat = new M({ color: 0xffffff, roughness: 1, metalness: 1, ...(coat ? { clearcoat: 1, clearcoatRoughness: .06 } : {}) });
  mat.userData.u = { uTint: { value: new THREE.Color(tint) }, uRim: { value: rim } };
  mat.onBeforeCompile = s => {
    Object.assign(s.uniforms, mat.userData.u);
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>
      attribute vec4 paint; attribute vec4 surf; varying vec4 vPaint; varying vec4 vSurf; varying vec3 vObj;`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
      vPaint = paint; vSurf = surf; vObj = position;`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
      varying vec4 vPaint; varying vec4 vSurf; varying vec3 vObj; uniform vec3 uTint; uniform float uRim;`)
      .replace('#include <color_fragment>', `
      vec3 alb = pow(vPaint.rgb, vec3(2.2));
      vec3 tintC = uTint;
      #if defined(USE_INSTANCING_COLOR)
        tintC *= vColor.rgb;
      #endif
      alb *= mix(vec3(1.), tintC, vSurf.a);
      float ao = vPaint.a;
      diffuseColor.rgb *= alb * mix(vec3(.62,.50,.55), vec3(1.), smoothstep(.0,.85,ao));`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = clamp(vSurf.r, .04, 1.);')
      .replace('#include <metalnessmap_fragment>', 'float metalnessFactor = vSurf.g;')
      .replace('#include <lights_physical_fragment>', `#include <lights_physical_fragment>
      #ifdef USE_CLEARCOAT
        material.clearcoat *= vSurf.b;
      #endif`)
      .replace('#include <aomap_fragment>', `
      reflectedLight.indirectDiffuse *= ao; reflectedLight.indirectSpecular *= ao * ao;
      #ifdef USE_CLEARCOAT
        clearcoatSpecularIndirect *= ao * ao;
      #endif
      float fres = pow(1. - clamp(dot(normal, normalize(vViewPosition)), 0., 1.), 3.);
      reflectedLight.indirectDiffuse += uRim * fres * ao * vec3(.55,.80,1.) * (diffuseColor.rgb + .06) * (1. - metalnessFactor);`);
  };
  mat.customProgramCacheKey = () => 'sculpt' + coat;
  return mat;
}
