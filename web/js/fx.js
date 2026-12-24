import * as THREE from 'three';
import { U, rng, noise } from './common.js';

const quad = () => new THREE.PlaneGeometry(1, 1);
const billboard = /* glsl */`vec4 mv=modelViewMatrix*vec4(c,1.);`;

/* Soft halo around every light. */
export function halos(list) {
  const g = new THREE.InstancedBufferGeometry().copy(quad()); g.instanceCount = list.length;
  g.setAttribute('iP', new THREE.InstancedBufferAttribute(new Float32Array(list.flatMap((l) => [l.p.x, l.p.y, l.p.z, l.size])), 4));
  g.setAttribute('iC', new THREE.InstancedBufferAttribute(new Float32Array(list.flatMap((l) => l.c)), 3));
  const m = new THREE.Mesh(g, new THREE.ShaderMaterial({
    uniforms: { ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog), uTime: U.uTime }, defines: { FOG_ADD: 1 }, fog: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: `attribute vec4 iP;attribute vec3 iC;varying vec2 q;varying vec3 vC;uniform float uTime;
    #include <fog_pars_vertex>
    void main(){q=position.xy*2.;vec4 mvPosition=modelViewMatrix*vec4(iP.xyz,1.);float s=iP.w;mvPosition.xyz*=1.-min(.6,.5/length(mvPosition.xyz));
    vC=iC*(.93+.07*sin(uTime*3.1+iP.x*4.+iP.z))*smoothstep(1.,6.,-mvPosition.z);
    mvPosition.xy+=position.xy*s;gl_Position=projectionMatrix*mvPosition;
    #include <fog_vertex>
    }`,
    fragmentShader: `varying vec2 q;varying vec3 vC;
    #include <fog_pars_fragment>
    void main(){float r=length(q);float a=max(1.-r,0.);gl_FragColor=vec4(vC*(a*a*.16+a*a*a*a*a*.5+pow(a,18.)*1.4),1.);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
    }`,
  })); m.frustumCulled = false; m.renderOrder = 6; return m;
}

/* Falling snow in a box that wraps around the camera. */
export function snowfall(count) {
  const r = rng(3), g = new THREE.InstancedBufferGeometry().copy(quad()); g.instanceCount = count;
  g.setAttribute('iP', new THREE.InstancedBufferAttribute(new Float32Array(count * 4).map(() => r()), 4));
  const m = new THREE.Mesh(g, new THREE.ShaderMaterial({
    uniforms: { ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog), uTime: U.uTime, uMoon: U.uMoon, uVel: { value: new THREE.Vector3() } }, fog: true, transparent: true, depthWrite: false,
    vertexShader: `attribute vec4 iP;varying vec2 q;varying float vA;uniform float uTime;uniform vec3 uVel;
    #include <fog_pars_vertex>
    void main(){vec3 B=vec3(46.,26.,46.);float t=uTime;vec3 p=iP.xyz*B;p+=vec3(1.7,-2.1-iP.w*1.5,.9)*t;
     p.x+=sin(t*1.1+iP.w*40.)*.7;p.z+=cos(t*.9+iP.w*70.)*.7;
     vec3 c=mod(p-cameraPosition+B*.5,B)-B*.5;vec4 mvPosition=viewMatrix*vec4(c+cameraPosition,1.);
     float d=-mvPosition.z;float s=.035+.055*iP.w*iP.w;
     vec3 sv=mat3(viewMatrix)*uVel;vec2 dir=sv.xy;float l=length(dir);vec2 o=position.xy*s;if(l>.01)o+=dir*(position.x+position.y)*.010;
     mvPosition.xy+=o;q=position.xy*2.;vA=smoothstep(.6,2.5,d)*smoothstep(23.,12.,length(c));gl_Position=projectionMatrix*mvPosition;
     #include <fog_vertex>
    }`,
    fragmentShader: `varying vec2 q;varying float vA;uniform vec3 uMoon;
    #include <fog_pars_fragment>
    #ifndef FOG_EXP2
    const vec3 vFogR=vec3(0.,0.,-1.);
    #endif
    void main(){float a=smoothstep(1.,.15,length(q));float b=pow(max(dot(normalize(vFogR),uMoon),0.),4.);
     gl_FragColor=vec4(mix(vec3(.30,.42,.60),vec3(.85,.93,1.),b),a*vA*(.38+.45*b));
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
    }`,
  })); m.frustumCulled = false; m.renderOrder = 9; return m;
}

/* Low drifting mist. */
export function mist(spots) {
  const g = new THREE.InstancedBufferGeometry().copy(quad()); g.instanceCount = spots.length;
  g.setAttribute('iP', new THREE.InstancedBufferAttribute(new Float32Array(spots.flatMap((s) => [s.p.x, s.p.y, s.p.z, s.size])), 4));
  g.setAttribute('iC', new THREE.InstancedBufferAttribute(new Float32Array(spots.flatMap((s) => s.c)), 3));
  const m = new THREE.Mesh(g, new THREE.ShaderMaterial({
    uniforms: { ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog), uTime: U.uTime, uNoise: U.uNoise }, defines: { FOG_ADD: 1 }, fog: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: `attribute vec4 iP;attribute vec3 iC;varying vec2 q,n;varying vec3 vC;uniform float uTime;
    #include <fog_pars_vertex>
    void main(){vec3 c=iP.xyz;c.x+=sin(uTime*.05+iP.z)*4.;vec4 mvPosition=viewMatrix*vec4(c,1.);q=position.xy*2.;n=position.xy*.35+iP.xz*.013+vec2(uTime*.006,0.);
     mvPosition.xy+=position.xy*vec2(iP.w,iP.w*.36);vC=iC*smoothstep(8.,34.,-mvPosition.z);gl_Position=projectionMatrix*mvPosition;
     #include <fog_vertex>
    }`,
    fragmentShader: `varying vec2 q,n;varying vec3 vC;uniform sampler2D uNoise;
    #include <fog_pars_fragment>
    void main(){float a=smoothstep(1.,.0,length(q));a*=a*smoothstep(.28,.78,texture2D(uNoise,n).r);gl_FragColor=vec4(vC*a,1.);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
    }`,
  })); m.frustumCulled = false; m.renderOrder = 5; return m;
}

/* Particle pool for snow spray, sparks and chimney smoke. */
export class Puffs {
  constructor(max, additive) {
    this.n = max; this.i = 0; this.live = [];
    const g = new THREE.InstancedBufferGeometry().copy(quad()); g.instanceCount = max;
    this.a = new Float32Array(max * 4); this.b = new Float32Array(max * 4); this.c = new Float32Array(max * 4);
    const at = (k, a) => { const x = new THREE.InstancedBufferAttribute(a, 4); x.setUsage(THREE.DynamicDrawUsage); g.setAttribute(k, x); return x; };
    this.at = [at('iA', this.a), at('iB', this.b), at('iC', this.c)]; this.b.fill(-99);
    this.mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({
      uniforms: { ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog), uTime: U.uTime, uNoise: U.uNoise, uMoon: U.uMoon }, defines: additive ? { FOG_ADD: 1, SPARK: 1 } : {}, fog: true, transparent: true, depthWrite: false, blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending,
      /* iA = start, size   iB = velocity, birth   iC = colour, life */
      vertexShader: `attribute vec4 iA,iB,iC;varying vec2 q,n;varying vec4 vC;uniform float uTime;
      #include <fog_pars_vertex>
      void main(){float age=(uTime-iB.w)/iC.w;if(age<0.||age>1.){gl_Position=vec4(2.,2.,2.,1.);return;}
       float t=age*iC.w;q=position.xy*2.;
       #ifdef SPARK
       vec3 p=iA.xyz+iB.xyz*t+vec3(0.,-7.,0.)*t*t;vec4 mvPosition=viewMatrix*vec4(p,1.);vec2 v=(mat3(viewMatrix)*(iB.xyz-vec3(0.,14.*t,0.))).xy;
       vec2 d=normalize(v+1e-4);mvPosition.xy+=d*position.y*iA.w*(1.5+length(v)*.35)+vec2(-d.y,d.x)*position.x*iA.w;vC=vec4(iC.rgb,1.-age);
       #else
       float dr=1.-exp(-t*2.2);vec3 p=iA.xyz+iB.xyz*dr/2.2+vec3(.4,.0,.2)*t-vec3(0.,.9,0.)*t*t*step(iB.y,99.)*(iB.y>.0&&iC.w>3.?-.02:1.);
       vec4 mvPosition=viewMatrix*vec4(p,1.);float s=iA.w*(.35+1.9*sqrt(age));float r=iB.w*7.+t*.5;vec2 e=mat2(cos(r),sin(r),-sin(r),cos(r))*position.xy;mvPosition.xy+=e*s;
       vC=vec4(iC.rgb,(1.-age)*(1.-age)*smoothstep(0.,.06,age)*smoothstep(.5,2.5,-mvPosition.z));
       #endif
       n=position.xy*.16+fract(iB.w*vec2(3.7,9.1));gl_Position=projectionMatrix*mvPosition;
       #include <fog_vertex>
      }`,
      fragmentShader: `varying vec2 q,n;varying vec4 vC;uniform sampler2D uNoise;uniform vec3 uMoon;
      #include <fog_pars_fragment>
      #ifndef FOG_EXP2
      const vec3 vFogR=vec3(0.,0.,-1.);
      #endif
      void main(){float r=length(q);
      #ifdef SPARK
       gl_FragColor=vec4(vC.rgb*vC.a*pow(max(1.-r,0.),1.6)*3.,1.);
      #else
       vec4 t=texture2D(uNoise,n);float a=smoothstep(1.,.1,r+(t.r-.5)*.9)*smoothstep(.2,.62,t.a+.12);float b=pow(max(dot(normalize(vFogR),uMoon),0.),3.);
       gl_FragColor=vec4(vC.rgb*(.7+b*.9+(t.r-.5)*.6),a*vC.a*.72);
      #endif
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
      }`,
    })); this.mesh.frustumCulled = false; this.mesh.renderOrder = additive ? 8 : 7;
  }
  emit(p, v, size, col, life) {
    const k = (this.i++ % this.n) * 4;
    this.a.set([p.x, p.y, p.z, size], k); this.b.set([v.x, v.y, v.z, U.uTime.value], k); this.c.set([col[0], col[1], col[2], life], k); this.dirty = true;
  }
  flush() { if (this.dirty) { this.at.forEach((a) => { a.needsUpdate = true; }); this.dirty = false; } }
}
export { noise };
