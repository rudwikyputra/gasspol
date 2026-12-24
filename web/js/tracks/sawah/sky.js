// A misty morning: sky with two rows of blue mountains painted on it, drifting mist and a flock of egrets.
import * as THREE from 'three';
import { U, rng } from '../../common.js';
import { SUN } from './paint.js';

export const HAZE = new THREE.Color(0xd9c3bd);

function dome(forEnv) {
  return new THREE.Mesh(new THREE.SphereGeometry(2400, 48, 24), new THREE.ShaderMaterial({
    uniforms: { uTime: U.uTime, uNoise: U.uNoise, uSun: { value: SUN }, uHaze: { value: HAZE }, uSoft: { value: forEnv ? 1 : 0 } }, side: THREE.BackSide, depthWrite: false, fog: false,
    vertexShader: 'varying vec3 vD;void main(){vD=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: `varying vec3 vD;uniform float uTime,uSoft;uniform sampler2D uNoise;uniform vec3 uSun,uHaze;
    void main(){vec3 d=normalize(vD);float y=max(d.y,0.);float az=atan(d.x,-d.z)/6.28318;
     float s=max(dot(normalize(vec3(d.x,0.,d.z)),normalize(vec3(uSun.x,0.,uSun.z))),0.);
     vec3 low=mix(uHaze,vec3(1.0,.62,.30),s*s*s);vec3 c=mix(low,vec3(.45,.60,.76),smoothstep(.03,.28,y));c=mix(c,vec3(.14,.30,.62),smoothstep(.25,.8,y));
     float cl=texture2D(uNoise,vec2(az*2.+uTime*.001,d.y*3.1)).r*.7+texture2D(uNoise,vec2(az*5.-uTime*.0012,d.y*7.)).a*.3;
     float m=smoothstep(.55,.70,cl)*smoothstep(.10,.18,y)*smoothstep(.55,.25,y)*(1.-uSoft);
     c=mix(c,mix(vec3(.93,.78,.78),vec3(1.1,.80,.52),s),m*.8);
     float sun=dot(d,normalize(vec3(uSun.x,uSun.y*.55,uSun.z)));c+=vec3(1.4,1.0,.55)*smoothstep(.9985,.9991,sun)+vec3(.55,.30,.10)*pow(max(sun,0.),40.);
     for(int i=0;i<2;i++){float f=float(i);
       float h=.045+f*-.014+.11*texture2D(uNoise,vec2(az*(2.+f*2.)+f*.37,.31+f*.4)).r*texture2D(uNoise,vec2(az*(3.+f)+.11,.7)).r*(2.2-f*.6);
       float e=smoothstep(h+.002,h-.002,d.y);vec3 hill=mix(vec3(.30,.40,.56),vec3(.20,.32,.38),f);hill=mix(uHaze,hill,smoothstep(-.01,h,d.y)*.75+.15);
       hill=mix(hill,low,s*s*.35);c=mix(c,hill,e);}
     if(d.y<0.)c=mix(c,vec3(.20,.30,.16),smoothstep(-.02,-.25,d.y));
     gl_FragColor=vec4(c,1.);
     #include <tonemapping_fragment>
     #include <colorspace_fragment>
    }`,
  }));
}
export function buildSky(scene, renderer) {
  const sky = new THREE.Group(), d = dome(false); d.renderOrder = -10; sky.add(d); scene.add(sky);
  const es = new THREE.Scene(), ed = dome(true), pm = new THREE.PMREMGenerator(renderer); es.add(ed);
  const env = pm.fromScene(es, 0.02, 1, 4000); scene.environment = env.texture; scene.environmentIntensity = 0.75; pm.dispose(); ed.geometry.dispose(); ed.material.dispose();
  scene.fog = new THREE.Fog(HAZE, 80, 560);
  const sun = new THREE.DirectionalLight(new THREE.Color(1.0, 0.82, 0.55), 2.6); sun.position.copy(SUN).multiplyScalar(200); scene.add(sun, sun.target);
  scene.add(new THREE.HemisphereLight(new THREE.Color(0.66, 0.76, 1.0), new THREE.Color(0.30, 0.28, 0.16), 1.1));
  return { sky, sun, env };
}

/* Soft banks of mist lying over the paddies. */
export function mist(spots) {
  const r = rng(41), g = new THREE.InstancedBufferGeometry().copy(new THREE.PlaneGeometry(1, 1)); g.instanceCount = spots.length;
  const at = new Float32Array(spots.length * 4); spots.forEach((p, i) => at.set([p.x, p.y, p.z, r()], i * 4));
  g.setAttribute('iP', new THREE.InstancedBufferAttribute(at, 4));
  const m = new THREE.Mesh(g, new THREE.ShaderMaterial({
    uniforms: { uTime: U.uTime, uNoise: U.uNoise }, transparent: true, depthWrite: false, fog: false,
    vertexShader: `attribute vec4 iP;uniform float uTime;varying vec2 q,n;varying float vA;
    void main(){vec3 p=iP.xyz;p.x+=sin(uTime*.07+iP.w*20.)*4.;vec4 mv=viewMatrix*vec4(p,1.);q=position.xy*2.;n=position.xy*vec2(.6,.25)+iP.w+vec2(uTime*.006,0.);
     mv.xy+=position.xy*vec2(26.+iP.w*18.,5.+iP.w*3.);vA=smoothstep(14.,40.,-mv.z)*smoothstep(260.,140.,-mv.z);gl_Position=projectionMatrix*mv;}`,
    fragmentShader: `varying vec2 q,n;varying float vA;uniform sampler2D uNoise;
    void main(){float a=smoothstep(1.,.1,length(q))*smoothstep(.3,.7,texture2D(uNoise,n).r)*vA*.5;if(a<.01)discard;gl_FragColor=vec4(.88,.76,.74,a);
     #include <tonemapping_fragment>
     #include <colorspace_fragment>
    }`,
  })); m.frustumCulled = false; m.renderOrder = 5; return m;
}
