// A wide orange-to-violet sunset over the sea, and grass seed drifting on the wind.
import * as THREE from 'three';
import { CLOUD_GLSL } from '../../street.js';
import { U, rng } from '../../common.js';
import { SUN } from './paint.js';

export const HAZE = new THREE.Color(0xc98a62);

function dome(forEnv) {
  return new THREE.Mesh(new THREE.SphereGeometry(2400, 32, 16), new THREE.ShaderMaterial({
    uniforms: { uTime: U.uTime, uNoise: U.uNoise, uSun: { value: SUN }, uHaze: { value: HAZE }, uSoft: { value: forEnv ? 1 : 0 } }, side: THREE.BackSide, depthWrite: false, fog: false,
    vertexShader: 'varying vec3 vD;void main(){vD=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: `varying vec3 vD;uniform float uTime,uSoft;uniform sampler2D uNoise;uniform vec3 uSun,uHaze;
    ${CLOUD_GLSL}
    void main(){vec3 d=normalize(vD);float y=max(d.y,0.);
     float s=max(dot(normalize(vec3(d.x,0.,d.z)),normalize(vec3(uSun.x,0.,uSun.z))),0.);
     vec3 low=mix(uHaze*.8,vec3(1.25,.55,.10),s*s);vec3 c=mix(low,vec3(.55,.17,.20),smoothstep(.02,.24,y));c=mix(c,vec3(.07,.06,.22),smoothstep(.2,.72,y));
     c=paintClouds(d,c,mix(vec3(.70,.30,.38),vec3(1.65,.68,.20),s),mix(vec3(.13,.07,.22),vec3(.48,.13,.14),s),.95*(1.-uSoft));
     float sun=dot(d,normalize(vec3(uSun.x,uSun.y*.42,uSun.z)));c+=vec3(1.8,1.1,.4)*smoothstep(.9984,.9990,sun)+vec3(.95,.45,.08)*pow(max(sun,0.),48.);
     if(d.y<0.)c=mix(c,vec3(.14,.08,.08),smoothstep(0.,-.2,d.y));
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
  scene.fog = new THREE.Fog(HAZE, 90, 640); // clear air: you can see a long way
  const sun = new THREE.DirectionalLight(new THREE.Color(1.0, 0.70, 0.40), 2.4); sun.position.copy(SUN).multiplyScalar(200); scene.add(sun, sun.target);
  scene.add(new THREE.HemisphereLight(new THREE.Color(0.62, 0.52, 0.76), new THREE.Color(0.34, 0.22, 0.12), 1.0));
  return { sky, sun, env };
}

/* Grass seed drifting past on the wind (full look). */
export function seeds(count) {
  const r = rng(9), g = new THREE.InstancedBufferGeometry().copy(new THREE.PlaneGeometry(1, 1)); g.instanceCount = count;
  g.setAttribute('iP', new THREE.InstancedBufferAttribute(new Float32Array(count * 4).map(() => r()), 4));
  const m = new THREE.Mesh(g, new THREE.ShaderMaterial({
    uniforms: { uTime: U.uTime }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false,
    vertexShader: `attribute vec4 iP;uniform float uTime;varying vec2 q;varying float vA;
    void main(){vec3 B=vec3(46.,9.,46.);vec3 p=iP.xyz*B+vec3(1.,.08,-.5)*uTime*(2.+iP.w*2.)+vec3(0.,sin(uTime*1.3+iP.w*17.)*.6,0.);
     vec3 c=mod(p-cameraPosition+B*.5,B)-B*.5;vec4 mv=viewMatrix*vec4(c+cameraPosition,1.);mv.xy+=position.xy*(.05+.06*iP.w);q=position.xy*2.;
     vA=smoothstep(2.,5.,-mv.z)*smoothstep(23.,10.,length(c))*(.5+.5*iP.w);gl_Position=projectionMatrix*mv;}`,
    fragmentShader: `varying vec2 q;varying float vA;void main(){gl_FragColor=vec4(vec3(1.5,1.0,.45)*.6*smoothstep(1.,.1,length(q))*vA,1.);
     #include <tonemapping_fragment>
     #include <colorspace_fragment>
    }`,
  })); m.frustumCulled = false; m.renderOrder = 9; return m;
}
