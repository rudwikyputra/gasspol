// Night sky over the city: deep blue, the orange glow of the streets on the clouds, a moon and a few stars.
import * as THREE from 'three';
import { U } from '../../common.js';

export const MOONDIR = new THREE.Vector3(-0.42, 0.62, -0.66).normalize();
export const HAZE = new THREE.Color(0x2a2150);

function dome(forEnv) {
  return new THREE.Mesh(new THREE.SphereGeometry(2400, 32, 16), new THREE.ShaderMaterial({
    uniforms: { uTime: U.uTime, uNoise: U.uNoise, uMoon: { value: MOONDIR }, uHaze: { value: HAZE }, uSoft: { value: forEnv ? 1 : 0 } }, side: THREE.BackSide, depthWrite: false, fog: false,
    vertexShader: 'varying vec3 vD;void main(){vD=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: `varying vec3 vD;uniform float uTime,uSoft;uniform sampler2D uNoise;uniform vec3 uMoon,uHaze;
    void main(){vec3 d=normalize(vD);float y=max(d.y,0.);
     vec3 c=mix(uHaze,vec3(.030,.030,.115),smoothstep(.02,.34,y));c=mix(c,vec3(.006,.008,.040),smoothstep(.3,.85,y));
     c+=vec3(.30,.11,.06)*pow(1.-min(y*3.6,1.),3.);
     float a=atan(d.x,-d.z+1e-5);
     float cl=texture2D(uNoise,vec2(a*.318+uTime*.0012,d.y*2.4)).r*.7+texture2D(uNoise,vec2(a*.955-uTime*.0018,d.y*5.5)).a*.3;
     float m=smoothstep(.52,.68,cl)*smoothstep(.03,.12,y)*smoothstep(.62,.22,y)*(1.-uSoft);
     c=mix(c,vec3(.16,.09,.14),m*.8);
     vec2 sq=vec2(a*260.,d.y*260.);float h=fract(sin(dot(floor(sq),vec2(12.9898,78.233)))*43758.5453);
     c+=vec3(.8,.85,1.)*step(.993,h)*smoothstep(.45,.1,length(fract(sq)-.5))*smoothstep(.2,.45,y)*(1.-m)*(1.-uSoft);
     float md=dot(d,uMoon);c+=vec3(1.5,1.45,1.25)*smoothstep(.99935,.99955,md)+vec3(.10,.12,.20)*pow(max(md,0.),90.);
     if(d.y<0.)c=mix(c,vec3(.035,.025,.05),smoothstep(0.,-.2,d.y));
     gl_FragColor=vec4(c,1.);
     #include <tonemapping_fragment>
     #include <colorspace_fragment>
    }`,
  }));
}
export function buildSky(scene, renderer) {
  const sky = new THREE.Group(), d = dome(false); d.renderOrder = -10; sky.add(d); scene.add(sky);
  const es = new THREE.Scene(), ed = dome(true), pm = new THREE.PMREMGenerator(renderer); es.add(ed);
  const env = pm.fromScene(es, 0.02, 1, 4000); scene.environment = env.texture; scene.environmentIntensity = 1.6; pm.dispose(); ed.geometry.dispose(); ed.material.dispose();
  scene.fog = new THREE.Fog(HAZE, 90, 520);
  const sun = new THREE.DirectionalLight(new THREE.Color(0.75, 0.80, 1.0), 1.9); sun.position.copy(MOONDIR).multiplyScalar(200); scene.add(sun, sun.target);
  scene.add(new THREE.HemisphereLight(new THREE.Color(0.55, 0.52, 0.95), new THREE.Color(0.55, 0.30, 0.18), 1.5));
  return { sky, sun, env };
}
