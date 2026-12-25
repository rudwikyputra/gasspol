// Teluk Layang: a small island in the afternoon sun, grown around the road in track.js. Everything here
// is original. See docs/lintasan.md for what a scenery gives back.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { rng } from '../../common.js';
import { unpack, sculptMaterial } from './kit.js';
import { path, rules, HALF, START, TOWN } from './track.js';
import { buildRoad, buildGround, HILL, hillRaw, noise, smooth } from './island.js';
import { palm, leafy, bigLeaf, grassTuft, featherFlag, plantMaterial, wind, Geo } from './plants.js';
import { drawBanner } from './banner.js';
import { buildTown } from './town.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), C = h => new THREE.Color(h);
const SUN = V(.76, .34, .55).normalize(); // low, ahead of the start straight and out over the sea: long shadows
// noise comes from one small repeating picture made at start-up, so each lookup is a single read
const NOISE = `
  uniform sampler2D uN;
  float h21(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
  float vn(vec2 p){ return texture2D(uN, p * .03125).r; }
  float fbm(vec2 p){ return texture2D(uN, p * .03125).g; }`;
const lattice = (n, seed) => { const R = rng(seed), a = new Float32Array(n * n); for (let i = 0; i < a.length; i++) a[i] = R(); return (x, y) => { const i = Math.floor(x), j = Math.floor(y); let u = x - i, v = y - j; u = u * u * (3 - 2 * u); v = v * v * (3 - 2 * v); const g = (p, q) => a[((q % n + n) % n) * n + (p % n + n) % n]; return (g(i, j) * (1 - u) + g(i + 1, j) * u) * (1 - v) + (g(i, j + 1) * (1 - u) + g(i + 1, j + 1) * u) * v; }; };
const picture = (n, px) => { const d = new Uint8Array(n * n * 4); for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const c = px(i / n, j / n), o = (j * n + i) * 4; for (let k = 0; k < 4; k++) d[o + k] = Math.max(0, Math.min(255, Math.round((c[k] ?? 1) * 255))); } const t = new THREE.DataTexture(d, n, n); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.needsUpdate = true; return t; };
const NT = { value: null }, SHADE = { value: null };
function makeNoise() { const a = lattice(32, 11), b = [lattice(32, 5), lattice(64, 6), lattice(128, 7), lattice(256, 8)]; NT.value = picture(512, (u, v) => [a(u * 32, v * 32), .5 * b[0](u * 32, v * 32) + .28 * b[1](u * 64, v * 64) + .15 * b[2](u * 128, v * 128) + .07 * b[3](u * 256, v * 256)]); NT.value.anisotropy = 2; }
function makeWaves() { const a = lattice(12, 21), b = lattice(28, 22), c = lattice(64, 23), h = (u, v) => a(u * 12, v * 12) + .5 * b(u * 28, v * 28) + .22 * c(u * 64, v * 64), e = 1 / 256; return picture(256, (u, v) => { const q = h(u, v); return [.5 + (h(u + e, v) - q) * 2.6, .5 + (h(u, v + e) - q) * 2.6, q / 1.72]; }); }
const SKY = `
  uniform vec3 uSun;
  vec3 skyCol(vec3 d){
    float y = max(d.y, 0.); vec2 a = normalize(d.xz + vec2(1.3e-4, 1e-4)), b = normalize(uSun.xz); float toSun = clamp(.5 + .5 * dot(a, b), 0., 1.);
    vec3 zen = vec3(.040, .200, .540), mid = vec3(.200, .490, .790), hor = mix(vec3(.64, .72, .86), vec3(1.16, .70, .38), pow(toSun, 1.5));
    vec3 c = mix(hor, mid, smoothstep(0., .24, y)); c = mix(c, zen, smoothstep(.20, .80, y));
    c = mix(c, vec3(1.08, .80, .50), pow(toSun, 3.) * (1. - smoothstep(0., .40, y)) * .6);
    float s = clamp(dot(d, uSun), 0., 1.); c += vec3(1., .55, .22) * (.30 * pow(s, 6.) + .55 * pow(s, 50.)); return c; }`;
/* Painted clouds, only on the sky itself: flat lit and shaded faces with a brushed edge, a bank of
   big ones on the horizon and hazy far islands under them. 5.093 = one turn of the noise picture. */
const CLOUDS = `
  vec3 clouds(vec3 d, vec3 c){
    if (d.y < 0.) return c;
    vec2 a = normalize(d.xz + vec2(1.3e-4, 1e-4)), b = normalize(uSun.xz); float toSun = clamp(.5 + .5 * dot(a, b), 0., 1.), az = atan(d.z, d.x) * 5.0930;
    vec3 lit = mix(vec3(1.06, .98, .94), vec3(1.45, 1.00, .60), pow(toSun, 2.)), shade = mix(vec3(.46, .52, .78), vec3(.86, .60, .60), pow(toSun, 2.));
    // high brushed clouds
    vec2 p = d.xz / (d.y + .20); float w = fbm(p * 3.1) - .5;
    vec2 q = p * vec2(1.25, 2.1) + vec2(w * 1.3, w * .8);
    float n = fbm(q) * .72 + vn(q * .55 + 9.) * .28, edge = fbm(q * 4.3) - .5, m = smoothstep(.555, .600, n + edge * .14);
    float n2 = fbm(q - b * .16) * .72 + vn((q - b * .16) * .55 + 9.) * .28;
    vec3 cc = mix(shade, lit, smoothstep(-.015, .035, n - n2));
    c = mix(c, cc, m * .93 * smoothstep(.035, .16, d.y));
    c = mix(c, lit, smoothstep(.60, .80, fbm(p * vec2(.5, 3.6) + 17.)) * .30 * smoothstep(.05, .25, d.y) * (1. - m));
    // big cumulus standing on the horizon
    float puff = fbm(vec2(az * 3., d.y * 26.)) - .5, hill = vn(vec2(az, 2.5));
    float top = .030 + .20 * smoothstep(.40, .80, hill) + .055 * fbm(vec2(az * 4., 7.5));
    float bank = smoothstep(.006, -.006, d.y - top - puff * .075);
    float face = smoothstep(-.02, .05, d.y - top * .55 + puff * .09);
    c = mix(c, mix(shade, lit, face), bank * .88 * smoothstep(.0, .035, d.y));
    // far islands in the haze
    float ridge = .058 * smoothstep(.46, .78, vn(vec2(az * 2., 11.5))) + .010 * fbm(vec2(az * 9., 3.));
    c = mix(c, mix(vec3(.46, .50, .72), vec3(.82, .54, .46), pow(toSun, 2.)), smoothstep(.002, -.002, d.y - ridge) * .82);
    return c; }`;
// soft sky light for matte things: the sky averaged once into four colours, in place of reading the sky picture per pixel
const AMB = { value: [V(), V(), V(), V()] };
function averageSky() {
  const mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t), sm = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); }, n = 6000, out = AMB.value; out.forEach(v => v.set(0, 0, 0)); const sl = Math.hypot(SUN.x, SUN.z);
  for (let i = 0; i < n; i++) { const y = 1 - 2 * (i + .5) / n, q = Math.sqrt(1 - y * y), a = i * 2.399963, x = q * Math.cos(a), z = q * Math.sin(a), yy = Math.max(y, 0), l = Math.hypot(x, z) || 1, ts = Math.min(1, Math.max(0, .5 + .5 * (x * SUN.x + z * SUN.z) / l / sl)), sd = Math.min(1, Math.max(0, x * SUN.x + y * SUN.y + z * SUN.z));
    let c = mix(mix([.64, .72, .86], [1.16, .70, .38], ts ** 1.5), [.20, .49, .79], sm(0, .24, yy)); c = mix(c, [.040, .200, .540], sm(.20, .80, yy)); const g = .30 * sd ** 6 + .55 * sd ** 50, k = sd ** 260; c = [c[0] + g + 5 * k, c[1] + .55 * g + 3.2 * k, c[2] + .22 * g + 1.6 * k]; c = mix([.34, .28, .22], c, sm(-.10, .02, y));
    [1, 2 * x, 2 * y, 2 * z].forEach((w, m) => { out[m].x += c[0] * w / n; out[m].y += c[1] * w / n; out[m].z += c[2] * w / n; }); }
}
function softSky(m) { const f = m.onBeforeCompile, key = m.customProgramCacheKey(); m.onBeforeCompile = (s, r) => { f.call(m, s, r); s.uniforms.uAmb = AMB; s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform vec3 uAmb[4];').replace('#include <lights_fragment_maps>', `
    #if defined( USE_ENVMAP )
      { vec3 wn = inverseTransformDirection( geometryNormal, viewMatrix ); vec3 am = max( uAmb[0] + uAmb[1] * wn.x + uAmb[2] * wn.y + uAmb[3] * wn.z, vec3( 0. ) ) * envMapIntensity; iblIrradiance += PI * am; radiance += am; }
    #endif`); }; m.customProgramCacheKey = () => key + 'soft'; return m; }
const hook = (m, key, fn) => { m.onBeforeCompile = s => { s.uniforms.uN = NT; fn(s); }; m.customProgramCacheKey = () => key; return m; };


// ground, road and planks read the still shadow from a picture taken from above
function groundShade(m, half) {
  const f = m.onBeforeCompile, key = m.customProgramCacheKey();
  m.onBeforeCompile = (s, r) => {
    f.call(m, s, r); s.uniforms.uShade = SHADE;
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vGS;').replace('#include <project_vertex>', `#include <project_vertex>
      { vec4 gw = vec4(transformed, 1.);
      #ifdef USE_INSTANCING
        gw = instanceMatrix * gw;
      #endif
      gw = modelMatrix * gw; vGS = vec2(gw.x, -gw.z) / ${(half * 2).toFixed(1)} + .5; }`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 vGS; uniform sampler2D uShade;')
      .replace('#include <lights_fragment_end>', '#include <lights_fragment_end>\n{ float lit = texture2D(uShade, vGS).r; reflectedLight.directDiffuse *= lit; reflectedLight.directSpecular *= lit; }');
  };
  m.customProgramCacheKey = () => key + 'shade'; return m;
}
/* The ground in the light look covers most of the screen, so it takes no lamps from three.js: the same
   sun, still shadow and sky light are added here in one line. */
function sunlit(m, half) {
  const shaded = groundShade(m, half), f = shaded.onBeforeCompile, key = shaded.customProgramCacheKey();
  const sunLight = new THREE.Color('#ffb766').multiplyScalar(6.2 / Math.PI), skyLight = new THREE.Color(0.60, 0.62, 0.98).multiplyScalar(1.0 / Math.PI);
  m.onBeforeCompile = (s, r) => {
    f.call(m, s, r); Object.assign(s.uniforms, { uLit: { value: sunLight }, uFill: { value: skyLight }, uTo: { value: SUN } });
    const up = s.vertexShader.includes('varying vec3 vN2') ? 'normalize(vN2)' : 'vec3(0., 1., 0.)';
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform vec3 uLit, uFill, uTo;')
      .replace('#include <specularmap_fragment>', `diffuseColor.rgb *= uFill + uLit * max(dot(${up}, uTo), 0.) * texture2D(uShade, vGS).r;\n#include <specularmap_fragment>`);
  };
  m.customProgramCacheKey = () => key + 'sunlit'; return m;
}

export async function createScenery({ scene, renderer, q, progress, wait }) {
  const small = q !== 'high', HALFMAP = 122, time = { value: 0 }, lods = [], floors = [], shapes = [], hidden = [], textures = [];
  const swap = new Map(); // full material -> the one the light look draws it with
  progress(0.06, 'Menunggu matahari sore'); await wait();
  const assets = await (await fetch(new URL('./assets.json', import.meta.url))).json();
  const bannerCanvas = document.createElement('canvas'); bannerCanvas.width = 1640; bannerCanvas.height = 200;
  if (document.fonts) await Promise.race([document.fonts.load('60px "Lilita One"').catch(() => 0), new Promise((r) => setTimeout(r, 1500))]);
  drawBanner(bannerCanvas);
  makeNoise(); averageSky(); textures.push(NT.value);
  scene.fog = new THREE.Fog('#e4bfa6', 60, 640); // warm haze

  const pair = (key, params, fn) => {
    const full = softSky(groundShade(hook(new THREE.MeshStandardMaterial(params), key, fn), HALFMAP));
    swap.set(full, sunlit(hook(new THREE.MeshBasicMaterial(), key + '-light', fn), HALFMAP));
    return full;
  };
  const plant = (o) => { const full = softSky(plantMaterial(o)); swap.set(full, plantMaterial({ ...o, light: true })); return full; };

  /* ---- sky, light ---- */
  /* The painted sky doesn't move, so it is painted once into a picture at the start; drawing the sky is
     then one read per pixel. Across = the compass, up = height, with most rows near the horizon. */
  const skyPic = new THREE.WebGLRenderTarget(small ? 1536 : 2048, small ? 512 : 768, { type: THREE.HalfFloatType, depthBuffer: false });
  skyPic.texture.wrapS = THREE.RepeatWrapping;
  {
    const paint = new THREE.ShaderMaterial({ uniforms: { uSun: { value: SUN }, uN: NT }, depthTest: false,
      vertexShader: 'varying vec2 vU; void main(){ vU = uv; gl_Position = vec4(position.xy, 0., 1.); }',
      fragmentShader: `varying vec2 vU; ${NOISE} ${SKY} ${CLOUDS}
        void main(){ float a = (vU.x - .5) * 6.2831853, y = vU.y * vU.y * 1.06 - .06; vec3 d = vec3(cos(a) * sqrt(1. - y * y), y, sin(a) * sqrt(1. - y * y));
          vec3 c = clouds(d, skyCol(d)); float s = dot(d, uSun); c += vec3(6., 4.2, 2.2) * smoothstep(.9984, .9992, s); gl_FragColor = vec4(c, 1.); }` });
    const flat = new THREE.Scene(), quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), paint); quad.frustumCulled = false; flat.add(quad);
    const tone = renderer.toneMapping; renderer.toneMapping = THREE.NoToneMapping;
    renderer.setRenderTarget(skyPic); renderer.render(flat, new THREE.Camera()); renderer.setRenderTarget(null); renderer.toneMapping = tone;
    paint.dispose(); quad.geometry.dispose(); textures.push(skyPic);
  }
  const skyMat = new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false, uniforms: { uSky: { value: skyPic.texture } },
    vertexShader: 'varying vec3 vD; void main(){ vD = position; vec4 p = projectionMatrix * vec4(mat3(modelViewMatrix) * position, 1.); gl_Position = p.xyww; }',
    fragmentShader: `varying vec3 vD; uniform sampler2D uSky; void main(){ vec3 d = normalize(vD); vec2 u = vec2(atan(d.z, d.x) / 6.2831853 + .5, sqrt(clamp((d.y + .06) / 1.06, 0., 1.))); gl_FragColor = vec4(texture2D(uSky, u).rgb, 1.);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }` });
  const sky = new THREE.Mesh(new THREE.SphereGeometry(1, 48, 24), skyMat); sky.frustumCulled = false; sky.renderOrder = 10; scene.add(sky); hidden.push(sky);
  let env;
  {
    const es = new THREE.Scene(), em = new THREE.ShaderMaterial({ side: THREE.BackSide, uniforms: { uSun: { value: SUN } }, vertexShader: 'varying vec3 vD; void main(){ vD = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
      fragmentShader: `varying vec3 vD; ${SKY} void main(){ vec3 d = normalize(vD); vec3 c = skyCol(d) + vec3(5., 3.6, 2.) * pow(clamp(dot(d, uSun), 0., 1.), 260.); vec3 g = vec3(.36, .29, .21); gl_FragColor = vec4(mix(g, c, smoothstep(-.10, .02, d.y)), 1.); }` });
    const ball = new THREE.Mesh(new THREE.SphereGeometry(10, 32, 16), em); es.add(ball);
    const pm = new THREE.PMREMGenerator(renderer); env = pm.fromScene(es, .03); scene.environment = env.texture; scene.environmentIntensity = .95; pm.dispose(); ball.geometry.dispose(); em.dispose();
  }
  const sun = new THREE.DirectionalLight('#ffb766', 6.2); // shadows from this one are only the karts'
  sun.position.copy(SUN).multiplyScalar(200); Object.assign(sun.shadow.camera, { left: -26, right: 26, top: 26, bottom: -26, near: 120, far: 280 }); sun.shadow.bias = -.0008; sun.shadow.normalBias = .03; sun.shadow.radius = 2.5;
  scene.add(sun, sun.target);
  progress(0.2, 'Membentuk pulau'); await wait();

  /* Sculpted models carry colour, gloss and shading per point; this bakes one plain colour for the light look. */
  const cache = new Map(), white = new THREE.Color(1, 1, 1);
  function painted(name, tint = white) {
    const key = name + tint.getHexString(); let g = cache.get(key); if (g) return g;
    const from = A[name], P = from.attributes.paint, U = from.attributes.surf, col = new Float32Array(P.count * 3), t = [tint.r, tint.g, tint.b], shade = [.62, .50, .55];
    for (let i = 0; i < P.count; i++) {
      const rgb = [P.getX(i), P.getY(i), P.getZ(i)], ao = smooth(0, .85, P.getW(i)), mask = U.getW(i);
      for (let k = 0; k < 3; k++) col[i * 3 + k] = Math.pow(rgb[k], 2.2) * (1 + (t[k] - 1) * mask) * (shade[k] + (1 - shade[k]) * ao);
    }
    g = new THREE.BufferGeometry(); g.index = from.index; for (const [n, a] of Object.entries(from.attributes)) g.setAttribute(n, a); g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    cache.set(key, g); return g;
  }

  /* ---- ground ---- */
  const track = buildRoad(), ground = buildGround(track), { S, N, L } = track, R = rng(77);
  {
    const { W, step, SIZE, H, D } = ground, g = new THREE.BufferGeometry(), p = new Float32Array(W * W * 3), rd = new Float32Array(W * W * 2), ix = [], tiles = [], coarse = [];
    const wanted = (q, n) => Math.max(H[q], H[q + n], H[q + n * W], H[q + n * W + n]) > -.7 && Math.min(ground.T[q], ground.T[q + n], ground.T[q + n * W], ground.T[q + n * W + n]) < 1;
    // the light look draws every second point
    for (let j = 0; j < W - 2; j += 2) for (let i = 0; i < W - 2; i += 2) { const q = j * W + i; if (wanted(q, 2) || wanted(q, 1)) (coarse[Math.floor(j / 50) * 6 + Math.floor(i / 50)] ??= []).push(q, q + 2 * W, q + 2, q + 2, q + 2 * W, q + 2 * W + 2); }
    for (let j = 0; j < W; j++) for (let i = 0; i < W; i++) { const q = j * W + i; p.set([i * step - SIZE / 2, H[q] - 2.2 * ground.T[q], j * step - SIZE / 2], q * 3); rd[q * 2] = D[q];  if (i < W - 1 && j < W - 1 && Math.max(H[q], H[q + 1], H[q + W], H[q + W + 1]) > -.7 && Math.min(ground.T[q], ground.T[q + 1], ground.T[q + W], ground.T[q + W + 1]) < 1) (tiles[Math.floor(j / 50) * 6 + Math.floor(i / 50)] ??= []).push(q, q + W, q + 1, q + 1, q + W, q + W + 1); ix.push(...(i < W - 1 && j < W - 1 ? [q, q + W, q + 1, q + 1, q + W, q + W + 1] : [])); }
    g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('rd', new THREE.BufferAttribute(rd, 2)); g.setIndex(ix); g.computeVertexNormals();
    const groundHook = s => {
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec2 rd; varying float vRd, vTq; varying vec3 vP; varying vec3 vN2;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvRd = rd.x; vTq = rd.y; vP = position; vN2 = normal;');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying float vRd, vTq; varying vec3 vP; varying vec3 vN2; ${NOISE}`)
        .replace('#include <color_fragment>', `
        vec3 gn = normalize(vN2); float n1 = fbm(vP.xz * .11), n2 = fbm(vP.xz * .9), n3 = vn(vP.xz * 7.), up = gn.y;
        vec3 gA = vec3(.085, .30, .055), gB = vec3(.30, .55, .075), gC = vec3(.56, .68, .13);
        vec3 grass = mix(gA, gB, smoothstep(.25, .62, n1 * .6 + n2 * .5)); grass = mix(grass, gC, smoothstep(.52, .78, n1 * .55 + n2 * .45) * .6); grass *= .86 + .28 * n3;
        float bl = vn(vP.xz * vec2(22., 9.)); grass *= .9 + .2 * bl;
        vec3 sand = mix(vec3(.78, .56, .33), vec3(.93, .74, .48), n2 + .2) * (.94 + .10 * n3); sand *= 1. - .05 * smoothstep(.4, .6, sin(vP.x * 2.2 + vP.z * 1.1 + n1 * 14.) * .5 + .5);
        float wet = smoothstep(1.0, .35, vP.y + .25 * n2); sand = mix(sand, vec3(.44, .33, .21), wet * .8);
        float strata = sin(vP.y * 2.6 + n1 * 5. + n2 * 1.5); vec3 rock = mix(vec3(.46, .27, .16), vec3(.76, .52, .34), smoothstep(-.5, .6, strata) * .7 + .3 * n2); rock *= .78 + .35 * vn(vec2(vP.x + vP.z, vP.y * .6) * 2.3);
        vec3 c = mix(sand, grass, smoothstep(2.0, 2.75, vP.y + 1.3 * (n1 - .5) + .7 * (n2 - .5)));
        float steep = smoothstep(.80, .62, up + .10 * (n2 - .5)); vec3 riser = mix(vec3(.12, .30, .06), rock, .35 + .5 * n1);
        c = mix(c, mix(rock, riser, smoothstep(2., 9., vP.y) * step(24., vRd)), steep);
        if (vTq > 1.0) { float fr = fract(vTq), id = floor(vTq) + floor(atan(vP.z - 6., vP.x - 2.) * 2.2 + 3.) * 7.; float hh = h21(vec2(id, 3.7)); vec3 f = mix(vec3(.30, .56, .07), vec3(.62, .70, .14), hh); f = mix(f, vec3(.12, .42, .10), step(.72, hh));
          f *= .80 + .30 * smoothstep(.2, .8, sin(vTq * 75.) * .5 + .5) + .1 * n3; float ri = smoothstep(.56, .60, fr) * smoothstep(1.0, .93, fr); vec3 rc = mix(vec3(.10, .24, .05), vec3(.40, .25, .12), smoothstep(.3, .75, n2 + .25 * n3)); f = mix(f, rc, ri); f = mix(f, vec3(.72, .78, .25), smoothstep(.50, .53, fr) * smoothstep(.585, .565, fr)); c = mix(c, f, smoothstep(1.0, 1.5, vTq)); }
        c = mix(c, mix(vec3(.60, .40, .24), vec3(.80, .60, .38), n2) * (.85 + .25 * n3), smoothstep(7.4, 6.2, vRd + 1.3 * (n2 - .5)) * (1. - steep) * .92);
        c = mix(c, vec3(.13, .42, .36), smoothstep(.1, -2.5, vP.y));
        diffuseColor.rgb = c;`)
        .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = mix(.95, .42, wet * step(vP.y, 1.));')
        .replace('#include <aomap_fragment>', 'reflectedLight.indirectDiffuse *= mix(.72, 1., smoothstep(5.6, 9., vRd)) ;');
    };
    const m = pair('ground', { roughness: .95 }, groundHook);
    for (let n = 0; n < tiles.length; n++) { const t = tiles[n]; if (!t) continue; const tg = new THREE.BufferGeometry(); for (const k of ['position', 'normal', 'rd']) tg.setAttribute(k, g.attributes[k]); tg.setIndex(t); const b = new THREE.Box3(), v = V(); for (const q of t) b.expandByPoint(v.fromArray(p, q * 3)); tg.boundingBox = b; tg.boundingSphere = b.getBoundingSphere(new THREE.Sphere()); const mesh = new THREE.Mesh(tg, m); mesh.receiveShadow = true; scene.add(mesh); floors.push(mesh); if (coarse[n]) { const small_ = tg.clone(); small_.setIndex(coarse[n]); shapes.push({ m: mesh, full: tg, lite: small_ }); } }
    // rice terraces: a separate mesh whose edges follow the contour lines, so the steps stay clean
    const RAY = small ? 180 : 240, st = HILL.st, knots = [[0, 0], [.10, 0], [.50, 0], [.56, .10], [.60, .16], [.66, .55], [.84, 2.55], [.92, 2.98]], lv = []; for (let k = 1; k < 13; k++) for (const [f, y] of knots) lv.push([k + f, k * st + .25 + y]);
    const hp = [], ha = [], hi = [], low = [], K = lv.length + 1;
    for (let a = 0; a <= RAY; a++) { const t = a / RAY * Math.PI * 2, dx = Math.cos(t), dz = Math.sin(t), at = r => [HILL.x + dx * r, HILL.z + dz * r], q = r => hillRaw(...at(r)) / st; let end = 10; while (end < 80 && ground.road(...at(end)) > 22.5) end += .4; const ye = ground.height(...at(end));
      const rs = lv.map(([l]) => { let r = end; while (r > 0 && q(r) < l) r -= .5; if (r >= end) return end; if (r <= 0) return 0; let lo = r, up = r + .5; for (let i = 0; i < 8; i++) { const m = (lo + up) / 2; q(m) < l ? up = m : lo = m; } return lo; });
      const top = q(0), tk = Math.floor(top), tf = top - tk, ty = tk * st + .25 + (tf > .92 ? st : 0); hp.push(HILL.x, ty, HILL.z); ha.push(99, tk + .2);
      for (let i = lv.length - 1; i >= 0; i--) { const [x, z] = at(rs[i]); const y = rs[i] >= end ? ye - .5 : rs[i] <= 0 ? ty : lv[i][1]; hp.push(x, y, z); ha.push(ground.road(x, z), rs[i] <= 0 ? tk + .2 : lv[i][0]); }
      if (a < RAY) for (let i = 0; i < K - 1; i++) { const u = a * K + i; hi.push(u, u + K, u + 1, u + 1, u + K, u + K + 1); }
      if (a % 3 === 0 && a < RAY) for (let i = 0; i < K - 1; i++) { const u = a * K + i; low.push(u, u + 3 * K, u + 1, u + 1, u + 3 * K, u + 3 * K + 1); } }
    const hg = new THREE.BufferGeometry(); hg.setAttribute('position', new THREE.Float32BufferAttribute(hp, 3)); hg.setAttribute('rd', new THREE.Float32BufferAttribute(ha, 2)); hg.setIndex(hi); hg.computeVertexNormals();
    const hm = new THREE.Mesh(hg, m); hm.receiveShadow = true; scene.add(hm); floors.push(hm);
    const hl = hg.clone(); hl.setIndex(low); shapes.push({ m: hm, full: hg, lite: hl });
  }

  /* ---- road ---- */
  const roadHook = s => {
    s.uniforms.uL = { value: L };
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vR; attribute vec2 ruv;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvR = ruv;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec2 vR; uniform float uL; ${NOISE}`)
      .replace('#include <color_fragment>', `
      float ax = abs(vR.x), a1 = fbm(vR * vec2(.5, .13)), a2 = fbm(vR * 1.7), a3 = vn(vR * 16.), a4 = vn(vR * 34.);
      vec3 c = mix(vec3(.100, .103, .128), vec3(.185, .172, .188), a1 * .7 + a2 * .45); c *= .86 + .16 * a3 + .12 * a4;
      float rut = exp(-pow((ax - 1.25 - .25 * sin(vR.y * .05)) / .42, 2.)); c *= 1. - .26 * rut * (.5 + .7 * a1);
      float skid = smoothstep(.62, .74, vn(vec2(vR.x * 2.4 + sin(vR.y * .07) * 1.6, vR.y * .035))) * smoothstep(.35, .6, vn(vec2(vR.x * 9., vR.y * .3))); c *= 1. - .34 * skid;
      float wear = smoothstep(.30, .50, a2 + .25 * a3); vec3 paint = vec3(1., .90, .70);
      float mid = smoothstep(.02, 0., abs(ax - .17) - .065); float edge = smoothstep(.02, 0., abs(ax - 4.72) - .09); c = mix(c, vec3(1., .60, .05), mid * (.55 + .45 * wear)); c = mix(c, paint, edge * wear * .80);
      float sd = mod(vR.y - 1.2 + 6., uL) - 6.; if (sd > -.9 && sd < .9) { float ck = mod(floor(vR.x / .6) + floor((sd + .9) / .6), 2.); c = mix(c, mix(vec3(.05, .045, .06), vec3(1., .95, .84), ck), .94 * smoothstep(.12, .3, a2 + .3)); }
            float dust = smoothstep(4.2, 5.8, ax + 1.5 * (a2 - .5)); c = mix(c, vec3(.72, .52, .34) * (.86 + .2 * a3), dust * .62);
      float wet = smoothstep(.50, .68, fbm(vR * vec2(.20, .045) + 7.)) * (1. - dust); c *= 1. - .30 * wet;
      diffuseColor.rgb = c; float gl = a1;`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = mix(.74 - .12 * gl + .1 * a3, .20, wet);')
      .replace('#include <normal_fragment_maps>', `
      { vec3 dpx = dFdx(-vViewPosition), dpy = dFdy(-vViewPosition); float hh = a3 * .004 + a4 * .003; float fade = smoothstep(26., 4., length(vViewPosition)); vec3 r1 = cross(dpy, normal), r2 = cross(normal, dpx); float det = dot(dpx, r1);
        vec3 gr = sign(det) * (dFdx(hh) * r1 + dFdy(hh) * r2); normal = normalize(abs(det) * normal - gr * fade * .6); }`);
  };
  const roadMat = pair('road', { roughness: .82 }, roadHook);
  const plankTone = C('#b98a5a');
  {
    const g = new THREE.BufferGeometry(), p = [], uv = [], ix = [], X = [-HALF, -3.6, -1.8, 0, 1.8, 3.6, HALF];
    for (let i = 0; i <= N; i++) { const s = S[i % N]; X.forEach(x => { p.push(s.p.x + s.r.x * x, s.p.y + x * s.bank + .05 * (1 - (x / HALF) ** 2), s.p.z + s.r.z * x); uv.push(x, i / N * L); }); if (i < N && !s.bridge) for (let k = 0; k < 6; k++) { const a = i * 7 + k; ix.push(a, a + 1, a + 7, a + 1, a + 8, a + 7); } }
    g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('ruv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(ix); g.computeVertexNormals();
    const m = new THREE.Mesh(g, roadMat); m.receiveShadow = true; scene.add(m); floors.push(m);
    // raised kerbs
    const k = new Geo(), prof = [[0, 0], [.07, .13], [.50, .17], [.62, .10], [.64, -.25]], seg = 3;
    for (const side of [-1, 1]) for (let i = 0; i < N; i += seg) { if (S[i].bridge || S[(i + seg) % N].bridge) continue; const c = (i / seg | 0) % 2 ? C('#ff5a3c') : C('#fff0d2'), rows = [];
      for (const q of [i + .03 * seg, i + seg * .97]) { const f = track.at(q / N * L), n = []; for (const [x, y] of prof) { const lat = side * (HALF - .12 + x); n.push(V(f.p.x + f.r.x * lat, f.p.y + lat * f.bank + y, f.p.z + f.r.z * lat)); } rows.push([n, f.r.clone().multiplyScalar(side)]); }
      const nn = [[-.8, .6], [-.4, .9], [.2, .98], [.7, .7], [1, .1]], a = rows.map(([n, o]) => n.map((v, j) => k.v(v, o.clone().multiplyScalar(nn[j][0]).add(V(0, nn[j][1], 0)).normalize(), c.clone().multiplyScalar(j === 4 ? .5 : 1))));
      for (let j = 0; j < 4; j++) side > 0 ? k.quad(a[0][j], a[0][j + 1], a[1][j + 1], a[1][j]) : k.quad(a[0][j + 1], a[0][j], a[1][j], a[1][j + 1]); }
    const km = new THREE.Mesh(k.done(), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .5 })); km.receiveShadow = true; scene.add(km);
  }
  const inst = (geo, mat, list, { cast = true, recv = true, colors = null } = {}) => { const m = new THREE.InstancedMesh(geo, mat, list.length); list.forEach((x, i) => { m.setMatrixAt(i, x); if (colors) m.setColorAt(i, colors[i]); }); m.castShadow = cast; m.receiveShadow = recv; m.frustumCulled = false; scene.add(m); return m; };
  // plants are grouped by area: groups off screen are skipped, far groups use a lighter shape
  const chunks = [], chunk = (hi, lo, mat, list, { near = 34, far = 1e9, cast = true, colors = null, cell = 64, grass = false } = {}) => { const B = new Map(); list.forEach((x, i) => { const k = Math.floor((x.elements[12] + 150) / cell) * 99 + Math.floor((x.elements[14] + 150) / cell); if (!B.has(k)) B.set(k, []); B.get(k).push(i); });
    for (const ids of B.values()) { const m = inst(hi, mat, ids.map(i => list[i]), { cast, colors: colors && ids.map(i => colors[i]) }); m.frustumCulled = true; m.computeBoundingSphere(); m.boundingSphere.radius += .8; chunks.push({ m, hi, lo: lo || hi, near, far, grass, count: ids.length, c: m.boundingSphere.center, r: m.boundingSphere.radius }); } };
  const M = (p, ry = 0, s = 1, rx = 0, rz = 0) => new THREE.Matrix4().compose(p, new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz, 'YXZ')), typeof s === 'number' ? V(s, s, s) : s);
  // meshes that carry their own colours; the light look shades those and nothing else
  const A = Object.fromEntries(Object.entries(assets).map(([k, v]) => [k, unpack(v)]));
  const sculpted = softSky(sculptMaterial({ rim: .22 })), rockMat = softSky(sculptMaterial({ rim: .16 }));
  const paintLite = new THREE.MeshLambertMaterial({ vertexColors: true });

  progress(0.55, 'Membangun kampung nelayan'); await wait();
  /* ---- wooden bridge ---- */
  /* ---- wooden bridge ---- */
  {
    const pl = [], pc = [], posts = [], caps = [], a = S.findIndex((s, i) => s.bridge && !S[(i - 1 + N) % N].bridge), n = S.filter(s => s.bridge).length, wood = new THREE.MeshStandardMaterial({ roughness: .8 });
    const d0 = a / N * L, d1 = (a + n) / N * L; const rope = [];
    for (let d = d0 - .4; d < d1 + .6; d += .46) { const f = track.at(d); const x = V(f.r.x, f.bank, f.r.z).normalize(), y = V(0, 1, 0).addScaledVector(x, -x.y).normalize(), z = x.clone().cross(y), q = new THREE.Matrix4().makeBasis(x.clone().multiplyScalar(13.3 + R() * .7), y.clone().multiplyScalar(.13), z.clone().multiplyScalar(.415)); q.setPosition(f.p.clone().add(V(f.r.x * (R() - .5) * .3, -.03 + (R() - .5) * .03, f.r.z * (R() - .5) * .3))); pl.push(q); pc.push(plankTone.clone().multiplyScalar(.70 + R() * .55).lerp(C('#8f7a78'), R() * .45)); }
    const planks = softSky(groundShade(wood.clone(), HALFMAP)); swap.set(planks, groundShade(new THREE.MeshLambertMaterial(), HALFMAP)); floors.push(inst(new THREE.BoxGeometry(1, 1, 1), planks, pl, { colors: pc, cast: false }));
    const post = new THREE.CylinderGeometry(.17, .23, 1, 8), top = new THREE.SphereGeometry(.24, 12, 8), pcs = [];
    let k = 0; for (let d = d0; d < d1 + .1; d += (d1 - d0) / 12, k++) for (const s of [-1, 1]) { const b = track.point(d, s * 6.75, 1.15), h = 9; posts.push(M(b.clone().add(V(0, -h / 2, 0)), 0, V(1, h, 1))); pcs.push(C('#8c5f3f').multiplyScalar(.85 + R() * .3)); caps.push(M(b, 0, 1)); }
    inst(post, wood, posts, { colors: pcs }); inst(top, new THREE.MeshStandardMaterial({ roughness: .4 }), caps, { colors: caps.map((_, i) => C((i >> 1) % 2 ? '#fff0d2' : '#ff5a3c')) });
    for (const s of [-1, 1]) { const pts = []; for (let i = 0; i <= 96; i++) { const d = d0 + (d1 - d0) * i / 96, u = (i % 8) / 8; pts.push(track.point(d, s * 6.75, .95 - .34 * 4 * u * (1 - u))); } const m = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 260, .06, 6), new THREE.MeshStandardMaterial({ color: '#e6cf9c', roughness: .9 })); m.castShadow = true; scene.add(m); }
  }

  /* ---- the beach street ---- */
  const townWalk = (m) => { const full = softSky(groundShade(m, HALFMAP)); swap.set(full, groundShade(new THREE.MeshLambertMaterial({ map: m.map }), HALFMAP)); return full; };
  const town = buildTown({ scene, road: track, L, start: START, ground, sunWall: townWalk });
  floors.push(...town.floors); textures.push(...town.textures);

  /* ---- landmarks ---- */
  const place = (g, mat, p, ry, s = 1, shadow = true) => { const tint = mat.userData.u.uTint.value, m = new THREE.Mesh(painted(g, tint), mat); swap.set(mat, paintLite); m.position.copy(p); m.rotation.y = ry; typeof s === 'number' ? m.scale.setScalar(s) : m.scale.copy(s); m.castShadow = shadow; scene.add(m); if (A[g + '_lo']) lods.push({ m, hi: m.geometry, lo: painted(g + '_lo', tint), d: 34 }); return m; };
  const heading = d => { const f = track.at(d); return Math.atan2(f.t.x, f.t.z); };
  const blocked = [...town.blocked]; const keep = (p, r) => blocked.push([p.x, p.z, r]);
  { const p = track.point(1.2, 0, 0); place('gate', sculpted, p, heading(1.2) + Math.PI);
    if (bannerCanvas) { const t = new THREE.CanvasTexture(bannerCanvas); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; for (const s of [1, -1]) { const b = new THREE.Mesh(new THREE.PlaneGeometry(9.68, 1.18), new THREE.MeshStandardMaterial({ map: t, roughness: .6, emissive: '#ffffff', emissiveMap: t, emissiveIntensity: .38 })); b.position.copy(track.point(1.2, 0, 6.95)).addScaledVector(track.at(1.2).t, s > 0 ? -.215 : .065); b.rotation.y = heading(1.2) + (s > 0 ? Math.PI : 0); scene.add(b); } } }
  const archD = L * .565; { const p = track.point(archD, 0, -.6); place('arch', rockMat, p, heading(archD), V(1.16, .95, 1.25)); for (const s of [-1, 1]) keep(track.point(archD, s * 11, 0), 6); }
  const huts = [[150, 16, 'house1', '#25b3ad'], [128, 17, 'house2', '#ff8a3c'], [L - 112, 16, 'house2', '#e8587a']];
  huts.forEach(([d, lat, g, tint], i) => { const p = track.point(d, -lat, 0); p.y = Math.max(ground.height(p.x, p.z), 1.5) + .15; place(g, softSky(sculptMaterial({ tint, rim: .22 })), p, heading(d) - Math.PI / 2 + (i % 2 ? .22 : -.18), 1.18); keep(p, 5.2); });
  // jukung with patterned sails
  const boats = [[-52, 98, 1.9, '#25b3ad'], [8, 104, 1.2, '#ffc531'], [-116, 34, 2.7, '#ffc531'], [-104, -50, 2.2, '#3f7fe0'], [-112, -8, .5, '#ff5a3c'], [96, 66, .4, '#e8587a']].map(([x, z, ry, tint]) => {
    const g = new THREE.Group(), paintwork = softSky(sculptMaterial({ tint, rim: .2 })), h = new THREE.Mesh(painted('boat_lo', paintwork.userData.u.uTint.value), paintwork); swap.set(paintwork, paintLite); g.add(h);
    const sh = new Geo(), a = C(tint), b = C('#fff3d8'); for (let i = 0; i <= 14; i++) for (let j = 0; j <= 48; j++) { const u = i / 14, v = j / 48, w = u * (1 - v * .93); sh.v(V(.10 + .75 * Math.sin(Math.PI * Math.min(1, w * 1.1)) * (1 - v * .4), .95 + v * 4.3 + u * .7 * (1 - v), 1.7 - w * 4.3 - v * 1.2), V(1, 0, -.4 + w).normalize(), (Math.floor(v * 7.99) % 2 ? a : b).clone()); }
    for (let i = 0; i < 14; i++) for (let j = 0; j < 48; j++) { const q = i * 49 + j; sh.quad(q, q + 49, q + 50, q + 1); } const sg = sh.done(); sg.computeVertexNormals();
    g.add(new THREE.Mesh(sg, new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, roughness: .8, emissive: '#5a3a18', emissiveIntensity: .35 }))); g.position.set(x, 0, z); g.rotation.y = ry; g.scale.setScalar(1.7); scene.add(g); return g; });
  // karst islands far out at sea, and clouds
  const far = [[-250, -120, 2.6, 1.9], [-215, -170, 1.7, 1.3], [-300, -30, 3.4, 2.2], [150, -270, 3, 2.4], [215, -215, 2, 1.5], [60, -330, 3.6, 2], [290, 40, 3, 2.2], [255, 95, 1.8, 1.2], [-190, 230, 2.8, 1.8], [-120, 290, 3.6, 2.1], [70, 320, 3, 1.7], [190, 260, 2, 1.7], [-140, -96, 1, 1], [128, -118, 1.2, 1.25], [-126, 78, .8, .85], [140, 96, 1, .9]];
  const crown = [], stacks = []; far.forEach(([x, z, w, h], i) => { stacks.push(M(V(x, -1.5, z), i * 1.7, V(w * 1.5, h * 1.35, w * 1.5))); for (let q = 0; q < 5; q++) { const a = R() * 6.283, u = Math.sqrt(R()) * 2.3 * w * 1.5; crown.push(M(V(x + Math.cos(a) * u, -1.5 + 12.6 * h * 1.35 - u * u / (w * w) * .16 * h, z + Math.sin(a) * u), a, 1.5 + w * (.6 + R() * .5))); } if (w > 1.5) stacks.push(M(V(x + w * 9, -3, z + w * 5), i * 2.9, V(w * 1.2, h * .7, w * 1.2))); });
  swap.set(rockMat, paintLite); inst(painted('stack_lo'), rockMat, stacks, { cast: false, recv: false });
  { const rg = new THREE.PlaneGeometry(2, 2); rg.rotateX(-Math.PI / 2); const rm = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { uT: time, uN: NT }, vertexShader: 'varying vec2 vU; varying vec3 vW; void main(){ vU = position.xz; vec4 w = instanceMatrix * vec4(position, 1.); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
      fragmentShader: `varying vec2 vU; varying vec3 vW; uniform float uT; ${NOISE} void main(){ float r = length(vU), n = fbm(vW.xz * .16 + uT * .03); float reef = smoothstep(1., .45, r + (n - .5) * .5); float fo = smoothstep(.62, .50, r + (n - .45) * .28 + .015 * sin(uT + vW.x)); vec3 c = mix(vec3(.12, .70, .66), vec3(1., .97, .90), fo); float fg = exp(-dot(cameraPosition - vW, cameraPosition - vW) * .0000036); gl_FragColor = vec4(c, max(reef * .5, fo * .9) * fg);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }` });
    const ls = []; far.forEach(([x, z, w]) => { ls.push(M(V(x, .06, z), 0, w * 1.5 * 8.2)); if (w > 1.5) ls.push(M(V(x + w * 9, .07, z + w * 5), 0, w * 1.2 * 8.2)); }); inst(rg, rm, ls, { cast: false, recv: false }).renderOrder = 1; }
  progress(0.7, 'Menanam pohon kelapa'); await wait();
  /* ---- greenery ---- */
  const small1 = small ? .6 : 1, free = (x, z, r) => blocked.every(([a, b, q]) => (a - x) ** 2 + (b - z) ** 2 > (q + r) ** 2);
  const slope = (x, z) => Math.hypot(ground.height(x + 1, z) - ground.height(x - 1, z), ground.height(x, z + 1) - ground.height(x, z - 1)) / 2;
  const scatter = (n, { rmin, rmax = 99, ymin = 1.2, ymax = 99, sl = .8, gap = 0, s = [.8, 1.3], tilt = .08, pick = null, sink = .1 }) => { const out = []; for (let t = 0; t < n * 30 && out.length < n; t++) { let x, z; if (rmax < 40) { const q = track.point(R() * L, (R() < .5 ? -1 : 1) * (rmin + R() * (rmax - rmin)), 0); x = q.x; z = q.z; } else { x = (R() - .5) * 230; z = (R() - .5) * 230; } const d = ground.road(x, z), y = ground.height(x, z); if (d < rmin || d > rmax || y < ymin || y > ymax || slope(x, z) > sl || !free(x, z, gap)) continue; if (pick && !pick(x, z)) continue; out.push(M(V(x, y - sink, z), R() * 6.283, s[0] + R() * (s[1] - s[0]), (R() - .5) * tilt, (R() - .5) * tilt)); if (gap) blocked.push([x, z, gap]); } return out; };
  const pm = plant({ amp: .22, glow: .55, sun: SUN }), lm = plant({ amp: .07, glow: .45, sun: SUN }), gm = plant({ amp: .16, glow: .55, sun: SUN });
  chunk(palm(9), palm(9, true), pm, town.palms.map((p, i) => M(p.clone().add(V(0, -.1, 0)), i * 2.4, .95 + (i % 3) * .12)));
  for (let i = 0; i < 3; i++) chunk(palm(i + 3), palm(i + 3, true), pm, scatter(34, { rmin: 9.3, rmax: i < 2 ? 21 : 99, ymin: 1.3, ymax: 13, sl: .7, gap: 1.7, s: [.85, 1.3] }));
  const P1 = ['#145f45', '#3d9a3c', '#b5d64c'], P2 = ['#1c6b34', '#6aae35', '#e2d650'];
  chunk(leafy(20, { pal: P1, leaves: 170, size: .66 }), null, lm, crown, { cast: false, cell: 400 });
  [P1, P2].forEach((pal, i) => chunk(leafy(20 + i, { pal, leaves: small ? 480 : 820, size: .42 }), leafy(20 + i, { pal, leaves: 230, size: .74 }), lm, scatter(30, { rmin: 11.2, ymin: 3.4, sl: 1.1, gap: 2.0, s: [1.0, 1.75] })));
  { const o = { trunk: 1.7, r: 1.5, pal: ['#1c6b46', '#4c9c3e', '#8fc045'], flowers: ['#ff4f7b', '#ff7fa0', '#ffd0d8'] }; chunk(leafy(31, { ...o, leaves: small ? 480 : 780, size: .27 }), leafy(31, { ...o, leaves: 220, size: .48 }), lm, scatter(20, { rmin: 10.1, rmax: 24, ymin: 2.6, sl: .9, gap: 1.7, s: [.9, 1.5] })); }
  chunk(leafy(41, { trunk: 0, r: .75, blobs: 4, leaves: 230, size: .24, pal: P1 }), leafy(41, { trunk: 0, r: .75, blobs: 4, leaves: 70, size: .42, pal: P1 }), lm, scatter(95 * small1, { rmin: 8.6, rmax: 22, ymin: 2.3, sl: 1.2, gap: .7, s: [.8, 1.6] }));
  for (const o of [{ trunk: 0, r: .7, blobs: 4, pal: ['#1c6b46', '#4c9c3e', '#8fc045'], flowers: ['#ff6a45', '#ffb52e', '#ff4f7b'] }]) chunk(leafy(42, { ...o, leaves: 230, size: .22 }), leafy(42, { ...o, leaves: 70, size: .40 }), lm, scatter(70 * small1, { rmin: 8.4, rmax: 16, ymin: 2.2, sl: 1.1, gap: .6, s: [.75, 1.35] }));
  chunk(bigLeaf(5), bigLeaf(5, undefined, undefined, 3), lm, scatter(120 * small1, { rmin: 8.2, rmax: 18, ymin: 2.0, sl: 1.1, gap: .5, s: [.7, 1.35] })); chunk(bigLeaf(9, '#5e1e4a', '#ef6b6a'), bigLeaf(9, '#5e1e4a', '#ef6b6a', 3), lm, scatter(46 * small1, { rmin: 8.3, rmax: 14, ymin: 2.2, sl: 1, gap: .5, s: [.6, 1.0] }));
  chunk(grassTuft(3), grassTuft(3, 3), gm, scatter(small ? 2600 : 5200, { rmin: 7.0, rmax: 19, ymin: 2.25, sl: 1, s: [.7, 1.5], tilt: .3, sink: .03, pick: (x, z) => noise(x * .35, z * .35) > .36 }), { cast: false, near: 20, far: 62, cell: 40, grass: true });
  chunk(painted('rock1'), painted('rock1_lo'), rockMat, scatter(46, { rmin: 8.7, ymin: -.6, sl: 2, gap: .8, s: [.35, 1.5], sink: .35 })); chunk(painted('rock2'), painted('rock2_lo'), rockMat, scatter(46, { rmin: 8.7, ymin: -.6, sl: 2, gap: .8, s: [.35, 1.7], sink: .35 }));


  /* ---- festival: feather flags, bunting, kites ---- */
  const pal = ['#ff5a3c', '#ffc02e', '#18a8a6', '#ec4f86', '#3f7fe0', '#8dc63f'].map(C);
  { const fm = [], fc = []; for (let i = 0; i < 46; i++) { const d = i < 26 ? -58 + Math.floor(i / 2) * 11.5 : 118 + (i - 26) * 21, side = i < 26 ? (i % 2 ? 1 : -1) : (i % 2 ? 1 : -1), f = track.at(d); if (f.bridge || Math.abs(((d % L) + L) % L - archD) < 12 || Math.abs(d - 1.2) < 3) continue; if (side < 0 && town.rel(d) > TOWN[0] && town.rel(d) < TOWN[1]) continue; const p = track.point(d, side * 7.7, 0); p.y = ground.height(p.x, p.z) - .1; fm.push(M(p, heading(d) + (side > 0 ? 0 : Math.PI) + .35 * side, 1)); fc.push(pal[(i * 5 + (i >> 1)) % 6]); }
    chunk(featherFlag(), null, plant({ amp: .10, glow: .7, cloth: true, sun: SUN }), fm, { colors: fc }); }
  { const tri = new THREE.BufferGeometry(); tri.setAttribute('position', new THREE.Float32BufferAttribute([-.24, 0, 0, .24, 0, 0, 0, -.58, 0], 3)); tri.setAttribute('normal', new THREE.Float32BufferAttribute([0, 0, 1, 0, 0, 1, 0, 0, 1], 3)); tri.setAttribute('color', new THREE.Float32BufferAttribute([1, 1, 1, 1, 1, 1, 1, 1, 1], 3)); tri.setAttribute('sway', new THREE.Float32BufferAttribute([0, 0, 1], 1));
    const ms = [], cs = [], posts = [], strings = [], rp = new THREE.MeshStandardMaterial({ color: '#e6cf9c', roughness: .9 });
    for (const d of [18, 40, 63, 88, L - 16, L - 36, L - 58, L * .335, L * .40]) { const a = track.point(d - 2, -8.2, 6.4), b = track.point(d + 3, 8.2, 6.1), pts = [], q = Math.atan2(b.x - a.x, b.z - a.z) - Math.PI / 2; for (let i = 0; i <= 24; i++) { const u = i / 24, p = a.clone().lerp(b, u); p.y -= 1.5 * 4 * u * (1 - u); pts.push(p); if (i && i < 24) { ms.push(M(p, q, 1.25)); cs.push(pal[i % 6]); } } strings.push(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 24, .025, 4)); for (const e of [a, b]) { const g = ground.height(e.x, e.z); posts.push(M(V(e.x, (e.y + g) / 2, e.z), 0, V(1, e.y - g + .5, 1))); } }
    scene.add(new THREE.Mesh(mergeGeometries(strings), rp)); inst(tri, plant({ amp: .16, glow: .6, sun: SUN }), ms, { colors: cs, cast: false }); inst(new THREE.CylinderGeometry(.07, .10, 1, 8), new THREE.MeshStandardMaterial({ color: '#d9b552', roughness: .5 }), posts); }
  const kites = [[-18, 27, 104, 0, 1.6], [62, 36, 96, 2, 1.9], [-84, 33, 92, 3, 1.5], [122, 40, 34, 4, 1.8], [96, 52, -44, 1, 2.0], [34, 52, -118, 5, 1.8], [-118, 38, -34, 0, 1.7], [26, 42, 132, 1, 1.9], [-66, 44, -112, 2, 1.8]].map(([x, y, z, c, s]) => {
    const g = new THREE.Group(), a = pal[c], b = pal[(c + 1) % 6], cr = C('#fff3d8'), k = new Geo();
    // bird-fish body: long wings, belly, forked fin
    const out = [[0, 2.0], [.35, 1.5], [.55, .95], [1.5, 1.05], [2.7, .55], [3.4, -.35], [2.4, -.10], [1.5, -.12], [.62, -.30], [.45, -1.1], [.95, -2.1], [.35, -1.8], [0, -1.55]];
    const put = (pts, sc, z, f) => { const c0 = k.v(V(0, 0, z + .12), V(0, 0, 1), f(1)); const all = [...pts, ...pts.slice(1, -1).reverse().map(([X, Y]) => [-X, Y])], ids = all.map(([X, Y]) => k.v(V(X * sc[0], Y * sc[1], z - .10 * Math.abs(X)), V(X * .1, 0, 1).normalize(), f(1))); ids.forEach((q, i) => k.tri(c0, ids[(i + 1) % ids.length], q)); };
    put(out, [1, 1], 0, () => a); put(out, [.80, .80], .03, () => cr); put(out, [.68, .68], .06, t => t ? b : a);
    for (const s2 of [-1, 1]) for (const [r, cc, zz] of [[.20, cr, .17], [.12, C('#1c1430'), .20]]) { const ce = k.v(V(s2 * .24, 1.05, zz), V(0, 0, 1), cc), ring = []; for (let i = 0; i < 14; i++) ring.push(k.v(V(s2 * .24 + r * Math.cos(i / 14 * 6.283), 1.05 + r * Math.sin(i / 14 * 6.283), zz), V(0, 0, 1), cc)); ring.forEach((q, i) => k.tri(ce, q, ring[(i + 1) % 14])); }
    for (const off of [-.55, 0, .55]) { let pr; const len = off ? 9 : 15; for (let i = 0; i <= 40; i++) { const t = i / 40, w = (off ? .16 : .26) * (1 - t * .5), y = -1.7 - t * len, cc = (i >> 1) % 2 ? cr : a, r = [k.v(V(off - w, y, 0), V(0, 0, 1), cc, 1 + t * 8), k.v(V(off + w, y, 0), V(0, 0, 1), cc, 1 + t * 8)]; if (pr) k.quad(pr[0], r[0], r[1], pr[1]); pr = r; } }
    const m = plant({ amp: .17, glow: .9, sun: SUN }); const me = new THREE.Mesh(k.done(), m); me.frustumCulled = false; g.add(me); g.position.set(x, y, z); g.scale.setScalar(s); g.userData = { x, y, z, ph: x * .3 }; scene.add(g); return g; });

  /* ---- sea ---- */
  {
    const n = 256, d = new Uint8Array(n * n * 4), sz = ground.SIZE; for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const h = ground.height((i + .5) / n * sz - sz / 2, (j + .5) / n * sz - sz / 2); d[(j * n + i) * 4] = Math.max(0, Math.min(255, (h + 6) / 8 * 255)); d[(j * n + i) * 4 + 3] = 255; }
    const t = new THREE.DataTexture(d, n, n); t.magFilter = t.minFilter = THREE.LinearFilter; t.needsUpdate = true;
    const m = new THREE.ShaderMaterial({ uniforms: { uSun: { value: SUN }, uT: time, uH: { value: t }, uSz: { value: sz }, uN: NT, uWv: { value: makeWaves() } },
      vertexShader: 'varying vec3 vP; void main(){ vP = position; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.); }',
      fragmentShader: `varying vec3 vP; uniform float uT, uSz; uniform sampler2D uH; ${NOISE} ${SKY}
      uniform sampler2D uWv;
      void main(){
        vec2 uv = vP.xz / uSz + .5; float ins = step(0., uv.x) * step(uv.x, 1.) * step(0., uv.y) * step(uv.y, 1.), h = mix(-6., texture2D(uH, uv).r * 8. - 6., ins), dep = max(-h, 0.);
        vec3 Vd = cameraPosition - vP; float dist = length(Vd); Vd /= dist; float f = 1. / (1. + dist * .012);
        vec4 w1 = texture2D(uWv, vP.xz * .0290 + vec2(uT * .018, uT * .011)), w2 = texture2D(uWv, vP.zx * .0713 - vec2(uT * .024, -uT * .017)); float a = w1.b * 1.25 + w2.b * .55;
        vec2 sl = (w1.rg - .5) * 1.5 + (w2.gr - .5) * 1.9; vec3 n = normalize(vec3(-sl.x * f, 1., -sl.y * f));
        float big = fbm(vP.xz * .013 + 3.);
        vec3 c = mix(vec3(.30, .84, .72), vec3(.02, .55, .60), smoothstep(.15, 2.4, dep)); c = mix(c, vec3(.005, .27, .43), smoothstep(2.2, 5.6, dep) * (.72 + .5 * big));
        c *= .82 + .22 * a * .6;
        #ifndef LIGHT
        float ca = pow(clamp(1. - abs(vn(vP.xz * .9 + uT * .3) - vn(vP.xz * .9 - uT * .25 + 9.)), 0., 1.), 9.); c += vec3(.35, .5, .38) * ca * smoothstep(3.4, .4, dep) * .5;
        #endif
        float fr = .03 + .52 * pow(1. - clamp(dot(n, Vd), 0., 1.), 4.5); vec3 r = reflect(-Vd, n); r.y = abs(r.y); c = mix(c, min(skyCol(normalize(r)), vec3(1.4)), fr);
        float sp = pow(clamp(dot(normalize(Vd + uSun), n), 0., 1.), 420. * (.4 + f)); c += vec3(3., 2.2, 1.3) * sp * (.6 + f) ;
        float nn = fbm(vP.xz * .55 + uT * .05), sh = dep + .55 * (nn - .5) + .22 * sin(uT * .8 + big * 20.);
        float foam = smoothstep(.36, .08, sh) + smoothstep(.10, .0, abs(sh - .95 - .2 * sin(uT * .5))) * smoothstep(.40, .62, vn(vP.xz * 1.6 + uT * .1)) * .7; c = mix(c, vec3(1., .97, .90), clamp(foam, 0., 1.) * .9 * ins);
        float fg = 1. - exp(-dist * dist * .0000036); c = mix(c, skyCol(normalize(vec3(-Vd.x, .015, -Vd.z))), fg);
        gl_FragColor = vec4(c, 1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }` });
    const g = new THREE.PlaneGeometry(3000, 3000, 1, 1); g.rotateX(-Math.PI / 2); const w = new THREE.Mesh(g, m); w.frustumCulled = false; w.renderOrder = 5; scene.add(w); hidden.push(w);
    const calm = m.clone(); calm.uniforms = m.uniforms; calm.defines = { LIGHT: 1 }; swap.set(m, calm); textures.push(t, m.uniforms.uWv.value);
  }

  /* ---- speed strips on the road ---- */
  const arrows = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4, uniforms: { uT: time },
    vertexShader: 'varying vec2 vU; void main(){ vU = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: `varying vec2 vU; uniform float uT; void main(){ vec2 p = vU; float x = abs(p.x - .5) * 2.; float ch = fract(p.y * 3. + x * .8 - uT * 1.6); float a = smoothstep(.0, .06, ch) * smoothstep(.52, .46, ch) * step(x, .80); float ed = smoothstep(.88, .91, x); vec3 c = mix(vec3(.10, .035, .10), mix(vec3(1., .30, .05), vec3(1., .85, .20), p.y) * 1.25, a); c = mix(c, vec3(1., .62, .18), ed); float al = smoothstep(1., .985, x) * smoothstep(0., .02, p.y) * smoothstep(1., .98, p.y); gl_FragColor = vec4(c, al * .95);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }` });
  for (const pad of rules.pads) {
    const p = [], ix = [], uv = [], w = pad.half - .35;
    for (let i = 0; i <= 8; i++) for (const x of [-w, w]) { const v = track.point(pad.s + (i / 8) * pad.len, pad.x + x, .09); p.push(v.x, v.y, v.z); uv.push(x > 0 ? 1 : 0, i / 8); }
    for (let i = 0; i < 8; i++) { const a = i * 2; ix.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(ix);
    const m = new THREE.Mesh(g, arrows); m.renderOrder = 2; scene.add(m); hidden.push(m);
  }

  /* ---- the still shadows, taken once: what the sun sees, then the ground seen from above ---- */
  progress(0.55, 'Menggambar bayangan sore'); await wait();
  {
    const size = small ? 1024 : 2048;
    const seen = new THREE.WebGLRenderTarget(size, size, { depthTexture: new THREE.DepthTexture(size, size) });
    const eye = new THREE.OrthographicCamera(-HALFMAP, HALFMAP, 100, -92, 60, 460); eye.position.copy(SUN).multiplyScalar(260); eye.lookAt(0, 0, 0); eye.updateMatrixWorld();
    const flat = new THREE.MeshBasicMaterial({ colorWrite: false, side: THREE.DoubleSide }), tone = renderer.toneMapping;
    renderer.toneMapping = THREE.NoToneMapping;
    hidden.push(...kites); hidden.forEach((o) => { o.visible = false; }); scene.overrideMaterial = flat;
    renderer.setRenderTarget(seen); renderer.clear(); renderer.render(scene, eye);
    scene.overrideMaterial = null; hidden.forEach((o) => { o.visible = true; });
    const from = new THREE.Matrix4().set(.5, 0, 0, .5, 0, .5, 0, .5, 0, 0, .5, .5, 0, 0, 0, 1).multiply(eye.projectionMatrix).multiply(eye.matrixWorldInverse);
    const top = new THREE.WebGLRenderTarget(size, size, { generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter });
    const down = new THREE.OrthographicCamera(-HALFMAP, HALFMAP, HALFMAP, -HALFMAP, 1, 200); down.position.set(0, 120, 0); down.up.set(0, 0, -1); down.lookAt(0, 0, 0); down.updateMatrixWorld();
    const bm = new THREE.ShaderMaterial({ side: THREE.DoubleSide, uniforms: { uM: { value: seen.depthTexture }, uX: { value: from }, uD: { value: 1.2 / size } }, vertexShader: `uniform mat4 uX; varying vec4 vS; void main(){ vec4 w = vec4(position, 1.); vec3 nn = normal;
      #ifdef USE_INSTANCING
        w = instanceMatrix * w; nn = vec3(0., 1., 0.);
      #endif
      vS = uX * vec4(w.xyz + nn * .12, 1.); gl_Position = projectionMatrix * viewMatrix * w; }`,
      fragmentShader: `uniform sampler2D uM; uniform float uD; varying vec4 vS; void main(){ vec3 p = vS.xyz / vS.w; float s = 0.; for (int i = -2; i <= 2; i++) for (int j = -2; j <= 2; j++) s += step(p.z - .0007, texture2D(uM, p.xy + vec2(float(i), float(j)) * uD).r); s /= 25.; if (p.x < 0. || p.x > 1. || p.y < 0. || p.y > 1.) s = 1.; gl_FragColor = vec4(s, s, s, 1.); }` });
    const from_above = new THREE.Scene(); for (const m of floors) { const c = m.isInstancedMesh ? new THREE.InstancedMesh(m.geometry, bm, m.count) : new THREE.Mesh(m.geometry, bm); if (m.isInstancedMesh) c.instanceMatrix = m.instanceMatrix; c.frustumCulled = false; from_above.add(c); }
    from_above.background = C('#ffffff');
    renderer.setRenderTarget(top); renderer.render(from_above, down); renderer.setRenderTarget(null); renderer.toneMapping = tone;
    top.texture.anisotropy = 4; SHADE.value = top.texture; textures.push(top);
    seen.depthTexture.dispose(); seen.dispose(); bm.dispose(); flat.dispose();
  }

  /* ---- the two looks ---- */
  const looks = [], made = new Map(), ground_ = new Set(floors);
  const simple = (m) => { let v = made.get(m); if (!v) made.set(m, (v = new THREE.MeshLambertMaterial({ color: m.color, vertexColors: m.vertexColors, map: m.map, emissive: m.emissive, emissiveMap: m.emissiveMap, emissiveIntensity: m.emissiveIntensity, side: m.side }))); return v; };
  scene.traverse((o) => {
    if (!o.isMesh) return;
    o.castShadow = false; if (!ground_.has(o)) o.receiveShadow = false;
    const full = o.material, light = swap.get(full) || (full.isMeshStandardMaterial ? simple(full) : null);
    if (light) looks.push({ o, full, light });
  });
  let light = false;

  return {
    onTrack: path.onTrack,
    height: (x, z) => Math.max(ground.height(x, z), 0.1),
    sky, sun, sunDir: SUN, heavy: [],
    spray: [0.74, 0.58, 0.40],
    beam: { color: [1, 0.9, 0.7], power: 0 },
    fill: { color: [0.80, 0.72, 0.92], lite: 1.6, full: 0 },
    bloom: [0.22, 0.55, 1.35],
    tint: [0.93, 0.93, 1.14], // shadows lean violet under the orange sun
    exposure: 1.18,
    cine: true, // speed blur, sun glare and light trails (world.js)
    itemLook: { box: [0.30, 0.62, 0.06], edge: [0.95, 1.35, 0.20], ball: [0.22, 0.10, 0.03], mine: [0.09, 0.02, 0.15] },
    racer: { snow: false },
    setLevel(L) {
      light = !!L.lite;
      for (const s of looks) s.o.material = light ? s.light : s.full;
      for (const s of shapes) s.m.geometry = light ? s.lite : s.full;
      scene.environment = light ? null : env.texture;
      renderer.toneMapping = light ? THREE.ACESFilmicToneMapping : THREE.NoToneMapping; renderer.toneMappingExposure = 1;
    },
    update(t, dt, eye) {
      time.value = t; wind.value = t;
      boats.forEach((b, i) => { b.position.y = -.10 + .10 * Math.sin(t * .9 + i); b.rotation.z = .035 * Math.sin(t * .8 + i * 2); b.rotation.x = .025 * Math.sin(t * .7 + i); });
      for (const k of kites) { const u = k.userData; k.position.set(u.x + 3 * Math.sin(t * .23 + u.ph), u.y + 1.6 * Math.sin(t * .41 + u.ph), u.z + 2 * Math.cos(t * .19 + u.ph)); k.rotation.set(-.42, Math.atan2(k.position.x, k.position.z) + Math.PI * (eye && Math.hypot(eye.x, eye.z) < Math.hypot(k.position.x, k.position.z) ? 1 : 0), .22 * Math.sin(t * .5 + u.ph)); }
    },
    /* three.js already skips what is off screen; here the far things get simpler, and thinner in the lighter steps */
    cull(pos, dir, cos, keep, reach) {
      for (const c of chunks) { const d = Math.max(0, c.c.distanceTo(pos) - c.r); c.m.visible = !(c.grass && light) && d < c.far * reach; c.m.geometry = !light && d < c.near ? c.hi : c.lo; c.m.count = Math.ceil(c.count * keep); }
      for (const l of lods) l.m.geometry = !light && l.m.position.distanceTo(pos) < l.d ? l.hi : l.lo;
    },
    dispose() {
      env.dispose(); textures.forEach((t) => t.dispose()); SHADE.value = null;
      for (const s of looks) { s.full.dispose(); s.light.dispose(); }
      for (const s of shapes) { s.full.dispose(); s.lite.dispose(); }
      for (const l of lods) { l.hi.dispose(); l.lo.dispose(); }
      for (const c of chunks) { c.hi.dispose(); c.lo.dispose(); }
    },
  };
}
