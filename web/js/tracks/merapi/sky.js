// Evening sky, the smoke from the crater and the embers in the air.
import * as THREE from 'three';
import { U, rng } from '../../common.js';
import { SUN } from './paint.js';
import { VOLCANO } from './path.js';
import { wild } from './land.js';

export const HAZE = new THREE.Color(0x9a6272);

function dome(forEnv) {
  return new THREE.Mesh(new THREE.SphereGeometry(2400, 32, 16), new THREE.ShaderMaterial({
    uniforms: { uTime: U.uTime, uNoise: U.uNoise, uSun: { value: SUN }, uHaze: { value: HAZE }, uSoft: { value: forEnv ? 1 : 0 } }, side: THREE.BackSide, depthWrite: false, fog: false,
    vertexShader: 'varying vec3 vD;void main(){vD=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: `varying vec3 vD;uniform float uTime,uSoft;uniform sampler2D uNoise;uniform vec3 uSun,uHaze;
    void main(){vec3 d=normalize(vD);float y=max(d.y,0.);
     float s=max(dot(normalize(vec3(d.x,0.,d.z)),normalize(vec3(uSun.x,0.,uSun.z))),0.);
     vec3 low=mix(uHaze,vec3(.95,.36,.10),s*s);vec3 c=mix(low,vec3(.34,.12,.24),smoothstep(.02,.22,y));c=mix(c,vec3(.035,.035,.13),smoothstep(.2,.75,y));
     float cl=texture2D(uNoise,vec2(atan(d.x,-d.z)*.5+uTime*.001,d.y*2.6)).r*.7+texture2D(uNoise,vec2(atan(d.x,-d.z)*1.4-uTime*.0015,d.y*6.)).a*.3;
     float m=smoothstep(.56,.66,cl)*smoothstep(.02,.09,y)*smoothstep(.5,.2,y)*(1.-uSoft);
     c=mix(c,mix(vec3(.24,.09,.17),vec3(1.25,.55,.22),s*.8+.2*smoothstep(.62,.8,cl)),m*.85);
     float sun=dot(d,normalize(vec3(uSun.x,uSun.y*.45,uSun.z)));c+=vec3(1.6,.95,.4)*smoothstep(.9988,.9992,sun)+vec3(.8,.35,.10)*pow(max(sun,0.),60.);
     if(d.y<0.)c=mix(c,vec3(.12,.07,.07),smoothstep(0.,-.2,d.y));
     gl_FragColor=vec4(c,1.);
     #include <tonemapping_fragment>
     #include <colorspace_fragment>
    }`,
  }));
}
export function buildSky(scene, renderer) {
  const sky = new THREE.Group(), d = dome(false); d.renderOrder = -10; sky.add(d); scene.add(sky);
  const es = new THREE.Scene(), ed = dome(true), pm = new THREE.PMREMGenerator(renderer); es.add(ed);
  const env = pm.fromScene(es, 0.02, 1, 4000); scene.environment = env.texture; scene.environmentIntensity = 0.8; pm.dispose(); ed.geometry.dispose(); ed.material.dispose();
  scene.fog = new THREE.Fog(HAZE, 70, 560);
  const sun = new THREE.DirectionalLight(new THREE.Color(1.0, 0.72, 0.45), 2.3); sun.position.copy(SUN).multiplyScalar(200); scene.add(sun, sun.target);
  scene.add(new THREE.HemisphereLight(new THREE.Color(0.55, 0.45, 0.75), new THREE.Color(0.28, 0.17, 0.14), 1.0));
  return { sky, sun, env };
}

/* Round cartoon puffs that rise from one spot, grow and drift away. All the motion happens on the graphics card. */
export function smoke(at, { count = 40, rise = 120, size = 26, drift = 70, rate = 0.035, glow = 1, far = true }) {
  const r = rng(Math.round(at.x * 7 + at.z) || 1), g = new THREE.InstancedBufferGeometry().copy(new THREE.PlaneGeometry(1, 1)); g.instanceCount = count;
  const seed = new Float32Array(count * 4); for (let i = 0; i < count; i++) seed.set([(i + r()) / count, r() - 0.5, r() - 0.5, r()], i * 4);
  g.setAttribute('iS', new THREE.InstancedBufferAttribute(seed, 4));
  const m = new THREE.Mesh(g, new THREE.ShaderMaterial({
    uniforms: { uTime: U.uTime, uNoise: U.uNoise, uAt: { value: at }, uP: { value: new THREE.Vector4(rise, size, drift, rate) }, uGlow: { value: glow }, uHaze: { value: HAZE }, uFar: { value: far ? 0.22 : 0.0 } },
    transparent: true, depthWrite: false, fog: false,
    vertexShader: `attribute vec4 iS;uniform float uTime;uniform vec3 uAt;uniform vec4 uP;varying vec2 q,n;varying float vT,vA;
    void main(){float t=fract(iS.x+uTime*uP.w);vT=t;vec3 p=uAt+vec3(uP.z*t*t+iS.y*uP.y*(.35+t),uP.x*pow(t,.75),iS.z*uP.y*(.35+t));
     vec4 mv=viewMatrix*vec4(p,1.);float s=uP.y*(.45+1.3*sqrt(t));mv.xy+=position.xy*s;q=position.xy*2.;n=position.xy*.4+iS.wy;
     vA=smoothstep(0.,.05,t)*(1.-smoothstep(.55,1.,t));gl_Position=projectionMatrix*mv;}`,
    fragmentShader: `varying vec2 q,n;varying float vT,vA;uniform sampler2D uNoise;uniform float uGlow,uFar;uniform vec3 uHaze;
    void main(){vec4 t=texture2D(uNoise,n);float a=smoothstep(1.,.72,length(q)+(t.r-.5)*.8)*vA;if(a<.01)discard;
     vec3 c=mix(vec3(.19,.11,.15),vec3(.50,.33,.36),clamp(q.y*.6+.3-q.x*.35+(t.a-.5),0.,1.));
     c+=vec3(1.5,.36,.04)*uGlow*(1.-smoothstep(.0,.2,vT))*(1.-q.y*.6);c=mix(c,uHaze,uFar);
     gl_FragColor=vec4(c,a*.93);
     #include <tonemapping_fragment>
     #include <colorspace_fragment>
    }`,
  })); m.frustumCulled = false; m.renderOrder = 4; return m;
}
export const crater = () => new THREE.Vector3(VOLCANO.x, wild(VOLCANO.x, VOLCANO.z) + 8, VOLCANO.z);

/* Sparks of ash around the camera (full look mostly). */
export function embers(count) {
  const r = rng(5), g = new THREE.InstancedBufferGeometry().copy(new THREE.PlaneGeometry(1, 1)); g.instanceCount = count;
  g.setAttribute('iP', new THREE.InstancedBufferAttribute(new Float32Array(count * 4).map(() => r()), 4));
  const m = new THREE.Mesh(g, new THREE.ShaderMaterial({
    uniforms: { uTime: U.uTime }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false,
    vertexShader: `attribute vec4 iP;uniform float uTime;varying vec2 q;varying float vA;
    void main(){vec3 B=vec3(44.,18.,44.);vec3 p=iP.xyz*B+vec3(.8,.9+iP.w,.3)*uTime;p.x+=sin(uTime*.9+iP.w*40.)*.8;
     vec3 c=mod(p-cameraPosition+B*.5,B)-B*.5;vec4 mv=viewMatrix*vec4(c+cameraPosition,1.);mv.xy+=position.xy*(.03+.05*iP.w*iP.w);q=position.xy*2.;
     vA=smoothstep(1.,3.,-mv.z)*smoothstep(22.,10.,length(c))*(.5+.5*sin(uTime*5.+iP.w*60.));gl_Position=projectionMatrix*mv;}`,
    fragmentShader: `varying vec2 q;varying float vA;void main(){gl_FragColor=vec4(vec3(2.2,.62,.10)*smoothstep(1.,.2,length(q))*vA,1.);
     #include <tonemapping_fragment>
     #include <colorspace_fragment>
    }`,
  })); m.frustumCulled = false; m.renderOrder = 9; return m;
}
