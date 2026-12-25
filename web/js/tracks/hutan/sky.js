// A wet gold-and-teal evening over the forest, and the fireflies coming out.
import * as THREE from 'three';
import { CLOUD_GLSL } from '../../street.js';
import { U, rng } from '../../common.js';
import { SUN } from './paint.js';

export const HAZE = new THREE.Color(0x6f8f7a);

function dome(forEnv) {
  return new THREE.Mesh(new THREE.SphereGeometry(2400, 32, 16), new THREE.ShaderMaterial({
    uniforms: { uTime: U.uTime, uNoise: U.uNoise, uSun: { value: SUN }, uHaze: { value: HAZE }, uSoft: { value: forEnv ? 1 : 0 } }, side: THREE.BackSide, depthWrite: false, fog: false,
    vertexShader: 'varying vec3 vD;void main(){vD=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: `varying vec3 vD;uniform float uTime,uSoft;uniform sampler2D uNoise;uniform vec3 uSun,uHaze;
    ${CLOUD_GLSL}
    void main(){vec3 d=normalize(vD);float y=max(d.y,0.);
     float s=max(dot(normalize(vec3(d.x,0.,d.z)),normalize(vec3(uSun.x,0.,uSun.z))),0.);
     vec3 low=mix(uHaze,vec3(1.05,.60,.14),s*s*.8+.12);vec3 c=mix(low,vec3(.10,.30,.27),smoothstep(.02,.26,y));c=mix(c,vec3(.02,.08,.14),smoothstep(.22,.78,y));
     c=paintClouds(d,c,mix(vec3(.22,.44,.36),vec3(1.5,.82,.24),s),mix(vec3(.03,.11,.13),vec3(.36,.22,.08),s),.92*(1.-uSoft));
     float sun=dot(d,normalize(vec3(uSun.x,uSun.y*.42,uSun.z)));c+=vec3(1.7,1.25,.5)*smoothstep(.9988,.9992,sun)+vec3(.8,.55,.12)*pow(max(sun,0.),60.);
     if(d.y<0.)c=mix(c,vec3(.04,.10,.06),smoothstep(0.,-.2,d.y));
     gl_FragColor=vec4(c,1.);
     #include <tonemapping_fragment>
     #include <colorspace_fragment>
    }`,
  }));
}
export function buildSky(scene, renderer) {
  const sky = new THREE.Group(), d = dome(false); d.renderOrder = -10; sky.add(d); scene.add(sky);
  const es = new THREE.Scene(), ed = dome(true), pm = new THREE.PMREMGenerator(renderer); es.add(ed);
  const env = pm.fromScene(es, 0.02, 1, 4000); scene.environment = env.texture; scene.environmentIntensity = 0.85; pm.dispose(); ed.geometry.dispose(); ed.material.dispose();
  scene.fog = new THREE.Fog(HAZE, 55, 430); // the air is thick under the trees
  const sun = new THREE.DirectionalLight(new THREE.Color(1.0, 0.82, 0.48), 2.3); sun.position.copy(SUN).multiplyScalar(200); scene.add(sun, sun.target);
  scene.add(new THREE.HemisphereLight(new THREE.Color(0.48, 0.66, 0.66), new THREE.Color(0.14, 0.2, 0.12), 1.05));
  return { sky, sun, env };
}

/* Fireflies drifting around the camera (full look). */
export function fireflies(count) {
  const r = rng(9), g = new THREE.InstancedBufferGeometry().copy(new THREE.PlaneGeometry(1, 1)); g.instanceCount = count;
  g.setAttribute('iP', new THREE.InstancedBufferAttribute(new Float32Array(count * 4).map(() => r()), 4));
  const m = new THREE.Mesh(g, new THREE.ShaderMaterial({
    uniforms: { uTime: U.uTime }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false,
    vertexShader: `attribute vec4 iP;uniform float uTime;varying vec2 q;varying float vA;
    void main(){vec3 B=vec3(46.,9.,46.);vec3 p=iP.xyz*B+vec3(sin(uTime*.5+iP.w*31.),sin(uTime*.8+iP.w*17.)*.5,cos(uTime*.4+iP.w*23.))*1.4;
     vec3 c=mod(p-cameraPosition+B*.5,B)-B*.5;vec4 mv=viewMatrix*vec4(c+cameraPosition,1.);mv.xy+=position.xy*(.07+.07*iP.w);q=position.xy*2.;
     vA=smoothstep(2.,5.,-mv.z)*smoothstep(23.,10.,length(c))*smoothstep(.2,1.,sin(uTime*2.+iP.w*60.));gl_Position=projectionMatrix*mv;}`,
    fragmentShader: `varying vec2 q;varying float vA;void main(){gl_FragColor=vec4(vec3(1.3,2.2,.35)*smoothstep(1.,.1,length(q))*vA,1.);
     #include <tonemapping_fragment>
     #include <colorspace_fragment>
    }`,
  })); m.frustumCulled = false; m.renderOrder = 9; return m;
}
