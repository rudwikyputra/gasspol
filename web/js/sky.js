import * as THREE from 'three';
import { U, AIR, MOON, noise } from './common.js';

const domeFrag = /* glsl */`
varying vec3 vD;uniform float uTime;uniform sampler2D uNoise;uniform vec3 uMoon;uniform float uStars;
${AIR}
float h3(vec3 p){return fract(sin(dot(p,vec3(127.1,311.7,74.7)))*43758.5453);}
vec3 stars(vec3 d,float s,float cut){
  vec3 p=d*s,i=floor(p),f=fract(p)-.5;float r=h3(i);if(r<cut)return vec3(0.);
  vec3 o=(vec3(h3(i+7.),h3(i+13.),h3(i+29.))-.5)*.6;float b=(r-cut)/(1.-cut);
  float tw=.75+.25*sin(uTime*(1.+b*3.)+r*90.);
  return mix(vec3(.65,.78,1.),vec3(1.,.86,.72),h3(i+3.))*smoothstep(.16*(.4+b*.7),.0,length(f-o))*(.25+b*b*2.4)*tw;}
void main(){
  vec3 d=normalize(vD);float y=max(d.y,0.);
  vec3 hz=airColor(normalize(vec3(d.x,0.02,d.z)));
  vec3 c=mix(hz,vec3(.012,.035,.115),smoothstep(0.,.34,y));c=mix(c,vec3(.0045,.0085,.036),smoothstep(.22,.95,y));
  vec3 ax=normalize(vec3(.55,.45,.45));float bd=dot(d,ax);vec2 q=d.xz/(1.+d.y)+.3;
  float mw=exp(-bd*bd*16.)*(.35+1.1*smoothstep(.35,.8,texture2D(uNoise,q*.42).r)*texture2D(uNoise,q*1.1).a);
  c+=mw*vec3(.034,.040,.085)*smoothstep(.03,.4,y);
  float vis=smoothstep(.03,.30,y)*uStars;
  c+=(stars(d,95.,.965)+stars(d,190.,.972)*.55+stars(d,95.,.93)*mw*.5)*vis;
  float m=dot(d,uMoon),R=.99915;
  float disc=smoothstep(R-.00006,R+.00004,m);
  vec3 u=normalize(cross(uMoon,vec3(0.,1.,0.))),v=cross(u,uMoon);vec2 mp=vec2(dot(d,u),dot(d,v))/.0412;
  float cr=texture2D(uNoise,mp*.16+.37).r*.6+texture2D(uNoise,mp*.42+.1).a*.4;
  float lim=sqrt(max(1.-dot(mp,mp),0.));
  vec3 mc=mix(vec3(.62,.72,.92),vec3(1.05,1.04,.98),smoothstep(.36,.62,cr))*(.55+.5*lim)*1.5;
  float a=max(m,0.);
  c+=vec3(.20,.28,.42)*pow(a,900.)*.9+vec3(.11,.18,.31)*pow(a,90.)*.55+vec3(.05,.09,.17)*pow(a,14.)*.5;
  c=mix(c,mc,disc);
  float cl=texture2D(uNoise,vec2(atan(d.x,-d.z)*.42+uTime*.0006,d.y*2.1)).r*.65+texture2D(uNoise,vec2(atan(d.x,-d.z)*1.2-uTime*.0009,d.y*5.)).a*.35;
  float cm=smoothstep(.52,.78,cl)*smoothstep(.02,.10,y)*smoothstep(.42,.16,y);
  c=mix(c,vec3(.022,.045,.095)+vec3(.20,.27,.36)*pow(a,10.),cm*.62);
  gl_FragColor=vec4(c,1.);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

const auroraMat = (seed, tint) => new THREE.ShaderMaterial({
  uniforms: { uTime: U.uTime, uNoise: U.uNoise, uSeed: { value: seed }, uTint: { value: tint } }, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, fog: false,
  vertexShader: 'varying vec2 vUv;varying float vH;uniform float uTime,uSeed;void main(){vUv=uv;vec3 p=position;p.x+=sin(uv.x*9.+uTime*.10+uSeed)*26.*(.4+uv.y);p.z+=cos(uv.x*7.-uTime*.08+uSeed)*22.;p.y+=sin(uv.x*5.+uTime*.07+uSeed*2.)*16.;gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);}',
  fragmentShader: `varying vec2 vUv;uniform float uTime,uSeed;uniform sampler2D uNoise;uniform float uTint;
  void main(){float x=vUv.x,y=vUv.y,t=uTime;
   float big=texture2D(uNoise,vec2(x*.9+t*.0040+uSeed,.13+uSeed)).r;
   float ray=texture2D(uNoise,vec2(x*3.4-t*.009+uSeed,y*.035+t*.004)).a;
   float fine=texture2D(uNoise,vec2(x*9.+t*.013,y*.02+uSeed)).g;
   float lift=texture2D(uNoise,vec2(x*1.6+uSeed*3.-t*.006,.71)).r*.16;
   float yy=y-lift;
   float body=smoothstep(0.,.05,yy)*exp(-max(yy,0.)*(3.0+ray*3.4));
   float r=mix(.30,1.,smoothstep(.34,.70,ray))*mix(.62,1.15,fine);
   float k=body*r*smoothstep(.30,.66,big+.10)*smoothstep(0.,.13,x)*smoothstep(1.,.87,x)*smoothstep(1.,.7,y);
   vec3 lo=mix(vec3(.10,.95,.62),vec3(.08,.80,.85),uTint),hi=mix(vec3(.42,.16,.92),vec3(.90,.18,.62),uTint);
   vec3 c=mix(lo,hi,smoothstep(.07,.52,yy+(ray-.5)*.12));
   c+=vec3(.45,1.,.75)*exp(-max(yy,0.)*26.)*smoothstep(0.,.03,yy)*.7;
   gl_FragColor=vec4(c*k*1.05,1.);
   #include <tonemapping_fragment>
   #include <colorspace_fragment>
  }`,
});

function curtain(r0, r1, a0, a1, y0, h, seed) {
  const n = 90, v = [], uv = [], ix = [];
  for (let i = 0; i <= n; i++) {
    const t = i / n, a = a0 + (a1 - a0) * t, r = r0 + (r1 - r0) * t + noise(t * 4 + seed, seed) * 130;
    const x = Math.sin(a) * r, z = -Math.cos(a) * r, y = y0 + noise(t * 3 + seed * 2, 4) * 45;
    for (let j = 0; j <= 6; j++) { v.push(x + j * 7, y + (h * j) / 6, z); uv.push(t, j / 6); }
    if (i < n) for (let j = 0; j < 6; j++) { const q = i * 7 + j; ix.push(q, q + 1, q + 7, q + 1, q + 8, q + 7); }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(ix); return g;
}

export function buildSky(scene, renderer) {
  const sky = new THREE.Group(), stars = { value: 1 };
  const dome = new THREE.Mesh(new THREE.SphereGeometry(2400, 48, 24), new THREE.ShaderMaterial({
    uniforms: { ...U, uStars: stars }, side: THREE.BackSide, depthWrite: false, fog: false,
    vertexShader: 'varying vec3 vD;void main(){vD=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: domeFrag,
  }));
  dome.renderOrder = -10; sky.add(dome);
  [[1500, 1250, -1.45, 0.45, 250, 860, 0.21, 0], [1350, 1600, -0.75, 1.25, 400, 860, 0.63, 0.75], [1700, 1500, 1.3, 3.6, 380, 700, 0.44, 0.3]].forEach(([a, b, c, d, e, f, s, t]) => { const m = new THREE.Mesh(curtain(a, b, c, d, e, f, s * 10), auroraMat(s, t)); m.renderOrder = -9; m.frustumCulled = false; sky.add(m); });
  scene.add(sky);

  /* The same sky, blurred, lights every surface and shows up in the ice. */
  const es = new THREE.Scene(), pm = new THREE.PMREMGenerator(renderer); stars.value = 0; es.add(sky);
  const ground = new THREE.Mesh(new THREE.CircleGeometry(2300, 24).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: new THREE.Color(0.045, 0.085, 0.16), fog: false })); ground.position.y = -40; es.add(ground);
  const rt = pm.fromScene(es, 0.012, 1, 4000); scene.environment = rt.texture; scene.environmentIntensity = 1.0;
  stars.value = 1; scene.add(sky); pm.dispose();

  scene.fog = new THREE.FogExp2(0x0b1830, 0.0036);
  const moon = new THREE.DirectionalLight(new THREE.Color(0.62, 0.78, 1.0), 2.2);
  moon.position.copy(MOON).multiplyScalar(200); scene.add(moon, moon.target);
  scene.add(new THREE.HemisphereLight(new THREE.Color(0.20, 0.42, 0.62), new THREE.Color(0.10, 0.10, 0.26), 0.55));
  return { sky, moon, env: rt };
}
