// Draws a race: the chosen track's scenery, the karts, effects and the chase camera. Rules live in sim.js.
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { U, clamp, lerp, smooth, rng, noise } from './common.js';
import { Puffs } from './fx.js';
import { makeRacer } from './racers.js';
import { prepareRacer, lookRacer, resetLite } from './lite.js';
import { drawCuts } from './cuts.js';
import { hazardKit } from './hazards.js';
import { makeTrail } from './trails.js';
import { nearCuts } from './path.js';
import { LANE } from './sim.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), up = V(0, 1, 0);
export const QUALITY = {
  high: { trees: 500, crowd: 30, mirror: 512, snow: 1500, shadow: 2048, full: 1 },
  mid: { trees: 380, crowd: 22, mirror: 384, snow: 900, shadow: 1024 },
  low: { trees: 240, crowd: 14, mirror: 0, snow: 500, shadow: 1024 },
};
/* Detail steps, lightest first. 0-3 use the light look (lite.js), 4-5 the full one. */
export const LEVELS = [
  { lite: 1, px: 0.60, msaa: 0, bloom: 0, mirror: 0, shadow: 0, trees: 0.35, reach: 0.45, snow: 0, lamps: 0, spray: 0.3, field: 70 },
  { lite: 1, px: 0.80, msaa: 0, bloom: 0, mirror: 0, shadow: 0, trees: 0.45, reach: 0.60, snow: 0, lamps: 0, spray: 0.45, field: 100 },
  { lite: 1, px: 1.00, msaa: 0, bloom: 0, mirror: 0, shadow: 0, trees: 0.60, reach: 0.75, snow: 0.2, lamps: 0, spray: 0.6, field: 140 },
  { lite: 1, px: 1.35, msaa: 0, bloom: 0, mirror: 0, shadow: 0, trees: 0.80, reach: 0.90, snow: 0.35, lamps: 0, spray: 0.8, field: 180 },
  { lite: 0, px: 1.00, msaa: 2, bloom: 1, mirror: 0, shadow: 3, trees: 0.75, reach: 0.85, snow: 0.75, lamps: 6, spray: 0.85, field: 160 },
  { lite: 0, px: 1.60, msaa: 4, bloom: 1, mirror: 2, shadow: 1, trees: 1, reach: 1, snow: 1, lamps: 8, spray: 1, field: 400 },
];
const Grade = {
  uniforms: { tDiffuse: { value: null }, uT: { value: 0 }, uFade: { value: 1 }, uTint: { value: new THREE.Vector3(1, 1, 1) }, uFilm: { value: 1 }, uExposure: { value: 1.18 }, uBlur: { value: 0 }, uGlare: { value: new THREE.Vector3(1, 0.55, 0.22) }, uSun: { value: new THREE.Vector3(0.5, 0.5, 0) }, uWide: { value: 1.7 } },
  vertexShader: 'varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
  fragmentShader: `varying vec2 vUv;uniform sampler2D tDiffuse;uniform float uT,uFade,uFilm,uExposure,uBlur,uWide;uniform vec3 uTint,uSun,uGlare;
  vec3 aces(vec3 v){v=mat3(.59719,.07600,.02840,.35458,.90834,.13383,.04823,.01566,.83777)*v;vec3 a=v*(v+.0245786)-.000090537,b=v*(.983729*v+.4329510)+.238081;v=a/b;return clamp(mat3(1.60475,-.10208,-.00327,-.53108,1.10813,-.07276,-.07367,-.00605,1.07602)*v,0.,1.);}
  void main(){vec3 c=max(texture2D(tDiffuse,vUv).rgb,0.);vec2 q=vUv-.5;
   if(uBlur>.001){ // speed: the edges of the picture smear outwards, the middle and your own kart stay sharp
    vec2 from=vUv-vec2(.5,.47);float out_=smoothstep(.17,.62,length(from*vec2(1.2,1.)));
    if(out_>0.){vec2 away=from*uBlur*.013*out_;float n=1.;
     for(int i=1;i<=5;i++){vec3 s=texture2D(tDiffuse,vUv-away*float(i)).rgb;if(isnan(s.r+s.g+s.b))continue;c+=clamp(s,vec3(0.),vec3(64.));n+=1.;}
     c/=n;}}
   if(uSun.z>.001){vec2 d=(vUv-uSun.xy)*vec2(uWide,1.);c+=uGlare*(uSun.z*.20*exp(-dot(d,d)*3.5));} // glare and haze round the low sun (or the moon)
   c*=1.-dot(q,q)*mix(.4,.75,uFilm);c=mix(clamp(c,0.,1.),aces(c*uExposure),uFilm);
   float l=dot(c,vec3(.2,.7,.1));c=mix(vec3(l),c,mix(1.,1.10,uFilm));c=mix(c,c*uTint,1.-l);
   c=mix(c*12.92,1.055*pow(max(c,1e-5),vec3(1./2.4))-.055,step(.0031308,c));
   c+=(fract(sin(dot(gl_FragCoord.xy+uT*61.,vec2(12.9898,78.233)))*43758.5453)-.5)/160.;
   gl_FragColor=vec4(c*uFade,1.);}`,
};

/* Things the race leaves on the road. */
function itemKit(scene, boxes, onTrack, look = {}) {
  const n = boxes.length, ice = new THREE.InstancedMesh(new THREE.BoxGeometry(1.15, 1.15, 1.15), new THREE.MeshBasicMaterial({ color: new THREE.Color(...(look.box || [0.25, 1.1, 1.9])), transparent: true, opacity: 0.38, depthWrite: false }), n);
  const edges = new THREE.InstancedMesh(new THREE.BoxGeometry(1.2, 1.2, 1.2), new THREE.MeshBasicMaterial({ color: new THREE.Color(...(look.edge || [0.7, 2.4, 3.2])), wireframe: true }), n);
  const core = new THREE.InstancedMesh(new THREE.OctahedronGeometry(0.36), new THREE.MeshBasicMaterial({ color: new THREE.Color(3.4, 2.4, 0.7) }), n);
  for (const m of [ice, edges, core]) { m.frustumCulled = false; scene.add(m); }
  const base = boxes.map((b) => onTrack(b.s, b.x, 1.0).p.clone()), M = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), p = V(), s = V();
  const ball = new THREE.SphereGeometry(0.5, 16, 12), ballMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(...(look.ball || [1.5, 2.0, 2.6])) }), shots = new Map();
  const spike = new THREE.ConeGeometry(0.3, 1.1, 6).translate(0, 0.55, 0), mineMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(...(look.mine || [2.6, 0.35, 0.75])) }), mines = new Map();
  const sync = (live, pool, make, place) => {
    const seen = new Set();
    for (const it of live) { let m = pool.get(it.id); if (!m) { m = make(); scene.add(m); pool.set(it.id, m); } seen.add(it.id); place(m, it); }
    for (const [id, m] of pool) if (!seen.has(id)) { scene.remove(m); pool.delete(id); }
  };
  return {
    update(race, t) {
      ice.visible = edges.visible = core.visible = race.boxes.length > 0; // some Adventure levels have no crates
      race.boxes.forEach((b, i) => {
        const k = b.off > 0 ? 0 : 1; p.copy(base[i]); p.y += Math.sin(t * 2.4 + i) * 0.14; e.set(t * 0.7 + i, t * 1.1 + i * 2, 0.4); s.setScalar(k || 0.0001); M.compose(p, q.setFromEuler(e), s); ice.setMatrixAt(i, M); edges.setMatrixAt(i, M); core.setMatrixAt(i, M);
      });
      ice.instanceMatrix.needsUpdate = edges.instanceMatrix.needsUpdate = core.instanceMatrix.needsUpdate = true;
      sync(race.shots, shots, () => new THREE.Mesh(ball, ballMat), (m, it) => { onTrack(it.s, it.x, 0.65, m.userData.o || (m.userData.o = {})); m.position.copy(m.userData.o.p); m.rotation.x = t * 14; });
      sync(race.mines, mines, () => { const g = new THREE.Group(); for (const [x, z, h, a] of [[0, 0, 1, 0], [0.38, 0.1, 0.65, -0.45], [-0.34, -0.12, 0.7, 0.5], [0.05, -0.38, 0.55, 0.2]]) { const c = new THREE.Mesh(spike, mineMat); c.position.set(x, 0, z); c.scale.setScalar(h); c.rotation.z = a; g.add(c); } return g; }, (m, it) => { onTrack(it.s, it.x, 0.02, m.userData.o || (m.userData.o = {})); m.position.copy(m.userData.o.p); });
    },
    positions: () => [...shots.values()].map((m) => m.position),
  };
}

/* A round flat or turned shape with one colour per ring: rings = [[radius, y, [r, g, b]], ...]. */
function rings(list, seg = 16) {
  const pos = [], col = [], ix = [], n = seg + 1;
  for (const [r, y, c] of list) for (let i = 0; i < n; i++) { const a = (i / seg) * Math.PI * 2; pos.push(Math.cos(a) * r, y, Math.sin(a) * r); col.push(...c); }
  for (let k = 0; k < list.length - 1; k++) for (let i = 0; i < seg; i++) { const a = k * n + i, b = a + n; ix.push(a, a + 1, b, a + 1, b + 1, b); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(ix); return g;
}
const paint = (o = {}) => new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide, ...o });

/* What an Adventure mode adds to the picture (docs/adventure.md): coins, potholes and the bowl, the lava, a mark
   over the thief. Everything is made the first time a race needs it and hidden again in a plain race. Colours are
   unlit, so both looks show the same. */
function modeKit(scene, onTrack, height, spray, sparks) {
  const M = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), one = V(1, 1, 1), none = V(1e-4, 1e-4, 1e-4), v = V(), v2 = V(), left = V(), o = {}, rnd = rng(31);
  let coins = null, holes = null, bowl = null, lava = null, mark = null;
  const many = (geo, mat, n) => { const m = new THREE.InstancedMesh(geo, mat, n); m.frustumCulled = false; m.userData.key = null; scene.add(m); return m; };
  const fresh = (m, n, make) => { if (m && m.count === n) return m; if (m) { scene.remove(m); m.geometry.dispose(); m.material.dispose(); m.dispose(); } return make(n); };

  function drawCoins(race, t) {
    const list = race.coins; if (coins) coins.visible = !!list; if (!list) return;
    coins = fresh(coins, list.length, (n) => {
      const rim = [2.3, 1.45, 0.22], groove = [0.95, 0.46, 0.04], face = [1.75, 1.0, 0.12];
      const side = [[0, 0.07, face], [0.3, 0.07, face], [0.32, 0.03, groove], [0.42, 0.03, groove], [0.44, 0.08, rim], [0.54, 0.08, rim]];
      return many(rings([...side, ...side.map(([r, y, c]) => [r, -y, c]).reverse()]).rotateX(Math.PI / 2), paint(), n);
    });
    coins.visible = true;
    if (coins.userData.key !== list) { coins.userData.key = list; coins.userData.was = list.map((c) => c.got); coins.userData.at = list.map((c) => onTrack(c.s, c.x, 0.8, {}).p.clone()); }
    const { at, was } = coins.userData;
    list.forEach((c, i) => {
      if (c.got && !was[i]) for (let k = 0; k < 8; k++) sparks.emit(at[i], v2.set((rnd() - 0.5) * 6, 2 + rnd() * 4, (rnd() - 0.5) * 6), 0.07, [1, 0.72, 0.12], 0.35 + rnd() * 0.25);
      was[i] = c.got;
      v.copy(at[i]).y += Math.sin(t * 3 + i * 0.6) * 0.08;
      coins.setMatrixAt(i, M.compose(v, q.setFromEuler(e.set(0, t * 3.4 + i * 0.5, 0)), c.got ? none : one));
    });
    coins.instanceMatrix.needsUpdate = true;
  }

  function drawHoles(race) {
    const list = race.holes; if (holes) holes.visible = !!list; if (!list) return;
    // dark in the middle, broken edge, and the ring of paint people put round a pothole
    holes = fresh(holes, list.length, (n) => many(rings([[0, 0, [0.012, 0.010, 0.010]], [0.6, 0, [0.02, 0.016, 0.014]], [0.72, 0, [0.12, 0.09, 0.07]], [0.86, 0, [0.16, 0.12, 0.09]], [0.88, 0, [1.35, 0.85, 0.08]], [1.05, 0, [1.35, 0.85, 0.08]]], 14), paint({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4 }), n));
    holes.visible = true; if (holes.userData.key === list) return; holes.userData.key = list;
    list.forEach((h, i) => { onTrack(h.s, h.x, 0.07, o); holes.setMatrixAt(i, M.makeBasis(left.copy(o.r).negate(), o.u, o.t).setPosition(o.p)); });
    holes.instanceMatrix.needsUpdate = true;
  }

  /* A bowl of bakso on the tail of the player's kart; the soup in it sinks as it spills. */
  function drawBowl(c, r) {
    const on = r?.soup !== undefined; if (bowl) bowl.visible = on; if (!on) return;
    if (!bowl) {
      bowl = new THREE.Group(); const china = [0.72, 0.70, 0.66], band = [0.62, 0.10, 0.08];
      const cup = new THREE.Mesh(rings([[0.08, 0, china], [0.10, 0.02, china], [0.17, 0.08, china], [0.205, 0.14, band], [0.215, 0.17, china], [0.20, 0.17, china], [0.15, 0.07, china], [0, 0.03, china]]), paint());
      const soup = new THREE.Mesh(rings([[0, 0, [0.50, 0.27, 0.08]], [0.19, 0, [0.42, 0.21, 0.05]]]), paint()), ball = new THREE.SphereGeometry(0.052, 10, 8), meat = new THREE.MeshBasicMaterial({ color: new THREE.Color(0.30, 0.17, 0.10) });
      soup.name = 'kuah'; bowl.add(cup, soup);
      for (const [x, z] of [[0.07, 0.03], [-0.07, 0.04], [0.0, -0.08]]) { const b = new THREE.Mesh(ball, meat); b.position.set(x, 0.012, z); soup.add(b); }
      bowl.position.set(0, 0.82, -0.66); bowl.scale.setScalar(1.25); bowl.traverse((m) => { m.frustumCulled = false; }); bowl.userData.soup = r.soup;
    }
    bowl.visible = true; if (bowl.parent !== c.r.group) c.r.group.add(bowl);
    const full = clamp(r.soup / 100), soup = bowl.getObjectByName('kuah'); soup.position.y = lerp(0.06, 0.155, full); soup.scale.set(lerp(0.7, 1, full), 1, lerp(0.7, 1, full));
    if (bowl.userData.soup - r.soup > 2.5) for (let k = 0; k < 14; k++) { v.set((rnd() - 0.5) * 0.6, 1.5, -1).applyQuaternion(c.r.group.quaternion).add(c.r.group.position); spray.emit(v, v2.copy(c.f.t).multiplyScalar(r.v * 0.6).addScaledVector(c.f.r, (rnd() - 0.5) * 5).addScaledVector(c.f.u, 2 + rnd() * 3), 0.25 + rnd() * 0.25, [0.55, 0.33, 0.12], 0.35 + rnd() * 0.3); }
    bowl.userData.soup = r.soup;
  }

  /* The lava: a sheet over the road and its verges, rolling over itself at the front. */
  const COLS = 17, WIDE = 12, ROWS = [[1.4, 0], [0.5, 0.8], [-0.5, 1.8], [-1.8, 2.5], [-3.4, 2.4], [-5.5, 1.9], [-8, 1.6], [-12, 1.4], [-17, 1.3], [-23, 1.2], [-31, 1.0], [-42, 0.8], [-56, 0.5]];
  function drawLava(race, r, t, dt, amount) {
    if (lava) lava.visible = !!race.lava; if (!race.lava) return;
    if (!lava) {
      const n = COLS * ROWS.length, ix = [], g = new THREE.BufferGeometry();
      for (let j = 0; j < ROWS.length - 1; j++) for (let i = 0; i < COLS - 1; i++) { const a = j * COLS + i, b = a + COLS; ix.push(a, a + 1, b, a + 1, b + 1, b); }
      for (const k of ['position', 'color']) { const a = new THREE.BufferAttribute(new Float32Array(n * 3), 3); a.setUsage(THREE.DynamicDrawUsage); g.setAttribute(k, a); }
      g.setIndex(ix); lava = new THREE.Mesh(g, paint({ fog: false })); lava.frustumCulled = false; scene.add(lava);
    }
    lava.visible = true;
    const P = lava.geometry.attributes.position, C = lava.geometry.attributes.color, s = race.lava.s;
    // the sheet costs a fair bit of ground lookups, so it is reshaped every other frame
    if (!((lava.userData.frame = (lava.userData.frame || 0) + 1) & 1)) return embers(r, s, dt, amount);
    ROWS.forEach(([back, tall], j) => {
      for (let i = 0; i < COLS; i++) {
        const x = (i / (COLS - 1) * 2 - 1) * WIDE, k = j * COLS + i, tongue = noise(x * 0.35 + 7, t * 0.5) * 2.2 * (j < 5 ? 1 : 0);
        onTrack(s + back + tongue, x, 0, o);
        const verge = Math.abs(x) - 6.2; if (verge > 0) o.p.y = lerp(o.p.y, clamp(height(o.p.x, o.p.z), o.p.y - 2, o.p.y + 6), smooth(0, 1.6, verge));
        const roll = 1 + noise(x * 0.5, back * 0.35 + t * 1.6) * 0.7;
        P.setXYZ(k, o.p.x, o.p.y - 0.1 + tall * roll + (j ? 0.1 : 0), o.p.z);
        // yellow where it breaks at the front, dark crust floating on orange behind
        const hot = clamp(noise(x * 0.45 + 3, back * 0.4 - t * 0.9) * 1.6 + 0.55), lip = j < 3 ? 1 - j * 0.3 : 0;
        C.setXYZ(k, lerp(0.16, 1.7, hot) + lip * 0.7, lerp(0.025, 0.42, hot) + lip * 0.5, lerp(0.015, 0.04, hot) + lip * 0.08);
      }
    });
    P.needsUpdate = C.needsUpdate = true;
    embers(r, s, dt, amount);
  }
  // embers fly ahead of it, so it can be felt before it can be seen
  function embers(r, s, dt, amount) {
    const gap = r.s - s; if (dt <= 0 || gap > 45) return;
    lava.userData.due = (lava.userData.due || 0) + dt * 110 * amount * (1 - smooth(6, 45, gap) * 0.8);
    while (lava.userData.due > 1) { lava.userData.due--; onTrack(s + rnd() * 2, (rnd() * 2 - 1) * 9, 0.8 + rnd() * 2, o); sparks.emit(o.p, v2.copy(o.t).multiplyScalar(Math.max(8, r.v) * (0.9 + rnd() * 0.7)).addScaledVector(o.r, (rnd() - 0.5) * 6).addScaledVector(o.u, 3 + rnd() * 5), 0.07 + rnd() * 0.08, rnd() > 0.4 ? [1, 0.38, 0.04] : [1, 0.75, 0.2], 0.7 + rnd() * 0.7); }
  }

  function drawMark(race, field, t) {
    const T = race.thief; if (mark) mark.visible = false; if (!T || race.over) return;
    if (!mark) { mark = new THREE.Mesh(new THREE.ConeGeometry(0.42, 0.8, 4).rotateX(Math.PI), new THREE.MeshBasicMaterial({ color: new THREE.Color(2.4, 0.22, 0.12), fog: false })); mark.frustumCulled = false; scene.add(mark); }
    const c = field[T.index]; if (!c) return;
    mark.visible = true; mark.position.copy(c.r.group.position); mark.position.y += 3.3 + Math.sin(t * 5) * 0.18; mark.rotation.y = t * 2.5; mark.scale.setScalar(T.rest > 0 ? 0.6 : 1);
  }

  /** c = the player's kart as drawn, amount = how many particles this look may use */
  return (race, field, c, t, dt, amount) => { drawCoins(race, t); drawHoles(race); drawBowl(c, c.sim); drawLava(race, c.sim, t, dt, amount); drawMark(race, field, t); };
}

export async function createWorld(renderer, q = 'high', track, progress = () => {}) {
  const Q = QUALITY[q], scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(60, 1.7, 0.25, 5200), wait = () => new Promise((r) => setTimeout(r, 0));
  renderer.toneMapping = THREE.NoToneMapping; renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap;
  const { createScenery } = await track.scenery();
  const S = await createScenery({ scene, renderer, Q, q, progress, wait });
  const { onTrack, height, sky, sun, sunDir } = S;
  sun.castShadow = true; sun.shadow.mapSize.set(Q.shadow, Q.shadow);
  const items = itemKit(scene, track.rules.boxes, onTrack, S.itemLook);
  drawCuts(scene, track, onTrack);
  const hazards = hazardKit(scene, onTrack, track.hazards?.kind);
  const cuts = track.rules.cuts || [], near = [0, 0];
  /* Where a kart is drawn: `ahead` metres further on than its spot, x to the right, `lift` above the ground.
     On a shortcut the lane is the road; far off the road the kart follows the ground. */
  function place(v, ahead, x, lift, out) {
    if (v.cut != null) {
      const c = cuts[v.cut], d = v.cd + ahead;
      return d <= c.len ? c.onTrack(d, x, lift, out) : onTrack(c.to + d - c.len, x, lift, out);
    }
    const f = onTrack(v.s + ahead, x, lift, out), off = Math.abs(x) - 6.2;
    if (off > 0) {
      const [d, y] = nearCuts(cuts, f.p.x, f.p.z, near), ground = d < LANE + 0.8 ? y + lift : clamp(height(f.p.x, f.p.z) + lift + 0.15, f.p.y - 2, f.p.y + 6);
      f.p.y = lerp(f.p.y, ground, smooth(0, 1.6, off));
    }
    return f;
  }
  const spray = new Puffs(900, false), sparks = new Puffs(320, true); scene.add(spray.mesh, sparks.mesh);
  const drawMode = modeKit(scene, onTrack, height, spray, sparks);
  const beam = new THREE.SpotLight(new THREE.Color(...S.beam.color), S.beam.power, 42, 0.56, 1, 1.7); scene.add(beam, beam.target);
  const fill = new THREE.AmbientLight(new THREE.Color(...S.fill.color), 0); scene.add(fill);
  const rnd = rng(77), tmp = V(), v2 = V(), M = new THREE.Matrix4(), yawQ = new THREE.Quaternion();

  /* Karts are built once per driver and kart, then reused for the next race. */
  const cache = new Map(); let field = [], rigs = [];
  const still = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
  const trails = [];
  async function setField(list, players, note = () => {}) {
    field.forEach((c) => scene.remove(c.r.group)); field = [];
    const humans = [].concat(players), main = humans[0];
    for (let i = 0; i < list.length; i++) {
      const { id, kart } = list[i], look = Object.keys(list[i].look || {}).length ? list[i].look : undefined, full = !!Q.full && humans.length === 1 && i === main, key = `${id}|${kart}|${full}` + (look ? '|' + JSON.stringify(look) : '');
      note(0.62 + (0.34 * i) / list.length, 'Memanggil para pembalap'); await wait();
      let r = cache.get(key); if (!r) { r = prepareRacer(await makeRacer(i, { id, kart, look, full, snow: S.racer.snow })); r.aura = aura(); r.group.add(r.aura); cache.set(key, r); }
      lookRacer(r, !!L.lite); scene.add(r.group); field.push({ r, f: {}, k: 0, em: 0, sp: 0, eye: V(), lastYaw: 0 });
      if (S.cine) { if (!trails[i]) { trails[i] = makeTrail(); scene.add(trails[i].mesh); } field[i].trail = trails[i]; }
    }
    // dressed-up racers that aren't in this race give their memory back
    for (const [key, r] of cache) if (key.includes('|{') && !field.some((c) => c.r === r)) { r.group.traverse((o) => { o.geometry?.dispose(); for (const m of [].concat(o.material || [])) m.dispose(); }); cache.delete(key); }
    trails.forEach((t, i) => { if (i >= list.length) t.reset(); });
    rigs = humans.map((i, n) => ({ i, cam: n ? cam.clone() : cam, rect: null, yaw: 0, fresh: true, fade: 0, shake: 0, off: V(), tar: V() }));
    layout();
  }

  /* The glow around a driver on an Extrajoss. */
  function aura() {
    const m = new THREE.Mesh(new THREE.SphereGeometry(1.4, 20, 14), new THREE.MeshBasicMaterial({ color: new THREE.Color(1.6, 0.85, 0.1), transparent: true, opacity: 0.12, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.BackSide }));
    m.position.y = 0.75; m.visible = false; return m;
  }

  const o1 = {}, o2 = {}, fwd = V(), off = V(), look = V();
  let time = 0;
  function reset() { for (const g of rigs) { g.fresh = true; g.fade = 0; g.shake = 0; g.yaw = 0; } spray.b.fill(-99); sparks.b.fill(-99); spray.dirty = sparks.dirty = true; trails.forEach((t) => t.reset()); }

  function pose(c, view, dt, race) {
    const { x, psi, yaw } = view, r = c.sim;
    const f = place(view, 0, x, 0.03, c.f), face = psi + yaw; M.makeBasis(tmp.copy(f.r).negate(), f.u, f.t);
    c.r.group.quaternion.setFromRotationMatrix(M).multiply(yawQ.setFromAxisAngle(up, -face)); c.r.group.position.copy(f.p);
    // an Extrajoss makes its driver bigger, with a pulsing glow
    const joss = r.joss > 0 ? 1 : 0; c.big = (c.big || 0) + (joss - (c.big || 0)) * Math.min(1, dt * 7 || 0);
    c.r.group.scale.setScalar(1 + c.big * 0.18); c.r.aura.visible = joss > 0; c.r.aura.scale.setScalar(1 + Math.sin(time * 18) * 0.08);
    const speed = Math.abs(r.v), bend = -r.turnRate * 0.045; c.k += (bend - c.k) * Math.min(1, dt * 5);
    // eyes follow the road ahead, or a rival close by
    let target = null; for (const o of field) if (o !== c && o.sim && Math.abs(o.sim.s - r.s) < 9 && Math.sin(time * 0.7 + r.index) > 0.55) target = o.r.group.position;
    if (target) look.copy(target).y += 1.2; else look.copy(place(view, 13, x * 0.4, 1.3, o1).p);
    c.eye.lerp(look, c.eye.lengthSq() ? Math.min(1, dt * 9) : 1); if (c.eye.distanceTo(f.p) > 40) c.eye.copy(look);
    if ((r.finished !== null || (race.over?.win && !r.bot)) && !c.cheered) { c.cheered = true; c.r.driver.cheer(); }
    if (race.time < 0) c.cheered = false;
    c.r.update(dt, { k: c.k, drift: r.drift ? r.drift * 0.45 : 0, speed: r.v, t: time + r.index * 7, boost: Math.min(1, r.boost), lookAt: c.eye });
    if (!c.r.group.visible) c.trail?.reset();
    if (!c.r.group.visible || dt <= 0) return;
    if (c.trail) { // your own kart streaks when it is flat out, the others only while boosting
      const own = rigs.some((g) => g.i === r.index), fast = own ? clamp((r.v - 20) / 8) * 0.55 : 0, boost = Math.min(1, r.boost * 1.6);
      c.trail.update(dt, c.r.group, c.r.rear, Math.max(fast, boost), r.joss > 0 ? [1.5, 1.1, 0.2] : boost > 0.1 ? [1.9, 0.55, 0.30] : [1.2, 0.62, 0.55]);
    }

    const L = LEVELS[level], mine = rigs.some((g) => g.i === r.index), slide = r.drift !== 0 || r.spin > 0;
    if (joss) { c.jp = (c.jp || 0) + dt * 70 * (mine ? 1 : 0.4) * L.spray; while (c.jp > 1) { c.jp--; tmp.set((rnd() - 0.5) * 2.2, 0.3 + rnd() * 1.4, -0.4 - rnd()).applyQuaternion(c.r.group.quaternion).add(f.p); v2.copy(f.t).multiplyScalar(r.v * 0.55).addScaledVector(f.u, 1 + rnd() * 3); sparks.emit(tmp, v2, 0.09 + rnd() * 0.07, rnd() > 0.5 ? [1.0, 0.75, 0.08] : [0.35, 1.0, 0.45], 0.3 + rnd() * 0.3); } }
    const amt = (0.22 + (slide ? 1.3 : 0) + (r.cut === null && Math.abs(r.x) > 6.2 ? 1.8 : 0)) * Math.min(1, speed / 18) * L.spray * (mine ? 1 : 0.55);
    c.em += dt * (q === 'low' ? 24 : 50) * amt;
    while (c.em > 1) { c.em--; const sd = rnd() > 0.5 ? 1 : -1; tmp.set(sd * c.r.rear.x + (rnd() - 0.5) * 0.3, 0.10, c.r.rear.z - 0.3).applyQuaternion(c.r.group.quaternion).add(f.p); v2.copy(f.t).multiplyScalar(r.v * (0.25 + rnd() * 0.3)).addScaledVector(f.r, -(r.drift || 0) * 6 * (0.6 + rnd()) + sd * 1.2 + (rnd() - 0.5) * 2).addScaledVector(f.u, 1.4 + rnd() * 2.4 + (slide ? 1.6 : 0)); spray.emit(tmp, v2, 0.4 + rnd() * 0.6 + (slide ? 0.5 : 0), S.spray, 0.45 + rnd() * 0.6); }
    if (r.drift) {
      // blue while charging, orange when turbo is ready, pink on the second and third
      const ready = r.charge >= 0.55 && !r.missed && r.chain < 3, col = r.missed || r.chain >= 3 ? [0.3, 0.35, 0.45] : ready ? (r.chain ? [1.0, 0.12, 0.55] : [1.0, 0.42, 0.06]) : [0.20, 0.70, 1.0];
      c.sp += dt * (ready ? 90 : 45) * (mine ? 1 : 0.4) * L.spray;
      while (c.sp > 1) { c.sp--; const sd = rnd() > 0.5 ? 1 : -1; tmp.set(sd * c.r.rear.x, 0.09, c.r.rear.z - 0.25).applyQuaternion(c.r.group.quaternion).add(f.p); v2.copy(f.t).multiplyScalar(r.v * 0.5).addScaledVector(f.r, (rnd() - 0.5) * 7 - r.drift * 5).addScaledVector(f.u, 1.5 + rnd() * 3.4); sparks.emit(tmp, v2, (ready ? 0.075 : 0.05) + rnd() * 0.04, col, 0.22 + rnd() * 0.3); }
    }
  }

  function camera(g, race, view, dt) {
    const c = field[g.i], r = c.sim, v = view[g.i], p = c.r.group.position, f = place(v, 0, v.x, 0, o2), lens = g.cam;
    // getting on or off a shortcut changes what psi is measured from: follow at once
    const k = g.fresh || g.cut !== v.cut ? 1 : 1 - Math.exp(-dt * 6); g.cut = v.cut;
    g.yaw += ((r.spin > 0 ? 0 : v.psi * 0.7 + r.drift * 0.16) - g.yaw) * k;
    fwd.copy(f.t).applyAxisAngle(f.u, -g.yaw);
    let back = 5.8, high = 2.85, turn = 0, aimAhead = 6.5;
    if (race.time < 0) { // swing round from the front during the countdown
      const t = smooth(0, 1, clamp((race.time + 3) / 2.7)); turn = (1 - t) * 2.7; back = lerp(6.4, back, t); high = lerp(1.4, high, t); aimAhead = lerp(0, aimAhead, t);
    } else if ((r.finished ?? race.over?.time) != null) { turn = Math.min(2.4, (race.time - (r.finished ?? race.over.time)) * 0.7); back = 6.6; aimAhead = 1; }
    else if (race.lava) { const near = 1 - smooth(9, 30, r.s - race.lava.s); back += near * 7.5; high += near * 3.2; } // step back as the lava closes in, until it shows
    off.copy(fwd).multiplyScalar(-back).applyAxisAngle(f.u, turn).addScaledVector(f.u, high);
    g.off.lerp(off, g.fresh ? 1 : 1 - Math.exp(-dt * 12)); g.tar.lerp(look.copy(fwd).multiplyScalar(aimAhead).addScaledVector(f.u, 1.15), g.fresh ? 1 : 1 - Math.exp(-dt * 10)); g.fresh = false;
    lens.position.copy(p).add(g.off); lens.position.y = Math.max(lens.position.y, height(lens.position.x, lens.position.z) + 0.8);
    if (g.shake > 0) { g.shake = Math.max(0, g.shake - dt * 2.5); lens.position.x += (rnd() - 0.5) * g.shake * 0.5; lens.position.y += (rnd() - 0.5) * g.shake * 0.4; }
    lens.lookAt(look.copy(p).add(g.tar));
    const base = lens.aspect < 1 ? 78 : lens.aspect > 2.4 ? 50 : 62, want = base + Math.min(1, r.boost) * 10 + clamp(r.v / 27) * 3 + (r.joss > 0 ? 7 : 0); lens.fov += (want - lens.fov) * Math.min(1, dt * 6);
    lens.rotateZ(clamp(-r.turnRate * 0.012, -0.035, 0.035)); lens.updateProjectionMatrix();
    g.fade = Math.min(1, g.fade + dt * 2.5);
  }
  /* What one camera can see: which karts, which trees, where the sky sits. */
  function frame(g, cull) {
    const lens = g.cam, own = field[g.i].r.group;
    lens.updateMatrixWorld(); sky.position.copy(lens.position); lens.getWorldDirection(dir);
    pv.multiplyMatrices(lens.projectionMatrix, lens.matrixWorldInverse.copy(lens.matrixWorld).invert()); fr.setFromProjectionMatrix(pv);
    field.forEach((c) => { ball.center.copy(c.r.group.position); const far = c.r.group.position.distanceTo(lens.position); c.r.group.visible = c.r.group === own || (far < L.field && far > 3.6 && fr.intersectsSphere(ball)); });
    if (cull) { const ht = Math.tan((lens.fov * Math.PI) / 360); S.cull(lens.position, dir, Math.cos(Math.atan(ht * Math.hypot(1, lens.aspect)) + 0.10), L.trees, L.reach); }
  }
  /* Split screen: two side by side (or stacked when the screen is tall), three or four in quarters. */
  function layout() {
    const [w, h] = size, n = rigs.length || 1, cols = n === 1 ? 1 : n === 2 ? (w / h > 1.2 ? 2 : 1) : 2, rows = n === 1 ? 1 : n === 2 ? 2 / cols : 2;
    rigs.forEach((g, i) => { g.rect = { x: (i % cols) * (w / cols), y: Math.floor(i / cols) * (h / rows), w: w / cols, h: h / rows }; g.cam.aspect = g.rect.w / g.rect.h; g.cam.updateProjectionMatrix(); });
  }

  /* Speed blur and sun glare for the full picture of a track that asks for them. */
  function cinema() {
    const c = field[rigs[0].i]?.sim, lens = rigs[0].cam, U2 = grade.uniforms;
    U2.uBlur.value = c && !still ? clamp((c.v - 17) / 11) * 0.65 + Math.min(1, c.boost) * 0.9 : 0;
    U2.uWide.value = lens.aspect;
    lens.getWorldDirection(sf); const facing = smooth(0.1, 0.6, sf.dot(sunDir));
    sf.copy(lens.position).addScaledVector(sunDir, 1000).project(lens); U2.uSun.value.set(sf.x * 0.5 + 0.5, sf.y * 0.5 + 0.5, facing);
  }

  /* Picture chain: HDR scene, light bloom, then one grading pass. */
  const rt = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: 0 }), comp = new EffectComposer(renderer, rt), bloom = new UnrealBloomPass(new THREE.Vector2(4, 4), ...S.bloom), grade = new ShaderPass(Grade);
  grade.uniforms.uTint.value.set(...S.tint); if (S.cine?.glare) grade.uniforms.uGlare.value.set(...S.cine.glare); grade.uniforms.uFilm.value = S.filmic === false ? 0 : 1; grade.uniforms.uExposure.value = S.exposure ?? 1.18;
  comp.addPass(new RenderPass(scene, cam)); comp.addPass(bloom); comp.addPass(grade); grade.needsSwap = false; const bs = bloom.setSize.bind(bloom); bloom.setSize = (w, h) => bs(Math.ceil(w / 2), Math.ceil(h / 2));
  /* One broken number (NaN, which some desktop graphics chips produce) would be smeared over the whole
     screen by the glow and turn it black, so the glow leaves such pixels out. */
  const glow = bloom.materialHighPassFilter, SAMPLE = 'vec4 texel = texture2D( tDiffuse, vUv );';
  glow.fragmentShader = glow.fragmentShader.replace(SAMPLE, `${SAMPLE}\n\t\t\tif (isnan(texel.r + texel.g + texel.b)) texel = vec4(0.0);\n\t\t\ttexel.rgb = clamp(texel.rgb, vec3(0.0), vec3(64.0));`);
  /* Safety net: if the full picture still comes out black on this machine, step down until it doesn't. */
  const dot = new Uint8Array(4); let shown = 0, dark = 0, top = LEVELS.length - 1;
  function black() {
    const gl = renderer.getContext(), w = gl.drawingBufferWidth, h = gl.drawingBufferHeight;
    for (const x of [0.2, 0.5, 0.8]) for (const y of [0.25, 0.55, 0.85]) { gl.readPixels((w * x) | 0, (h * y) | 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, dot); if (dot[0] + dot[1] + dot[2] > 6) return false; }
    return true;
  }
  let L = LEVELS[4], level = 4, tick = 0, cullAt = 0, size = [2, 2, 1]; const fr = new THREE.Frustum(), pv = new THREE.Matrix4(), ball = new THREE.Sphere(V(), 2.6); S.heavy.push(spray.mesh, sparks.mesh);
  const focus = V(), sf = V(), dir = V();

  return {
    scene, cam, setField, reset,
    bump(x, i) { for (const g of rigs) if (i === undefined || g.i === i) g.shake = Math.max(g.shake, x); },
    /** where each player's picture sits, in CSS pixels from the top left */
    views: () => rigs.map((g) => ({ i: g.i, ...g.rect })),
    get level() { return level; },
    setLevel(n) {
      level = clamp(n, 0, top); L = LEVELS[level]; const t = comp.renderTarget2; if (t.samples !== L.msaa) { t.samples = L.msaa; t.dispose(); }
      S.setLevel(L); field.forEach((c) => lookRacer(c.r, !!L.lite));
      sun.castShadow = !L.lite; renderer.shadowMap.autoUpdate = false; renderer.shadowMap.needsUpdate = true;
      beam.visible = !L.lite; fill.intensity = L.lite ? S.fill.lite : S.fill.full; cullAt = 0; this.resize(...size);
    },
    resize(w, h, dpr) { size = [w, h, dpr]; const px = Math.min(dpr, L.px, Math.sqrt(2.6e6 / (w * h))); cam.aspect = w / h; cam.updateProjectionMatrix(); renderer.setPixelRatio(px); renderer.setSize(w, h, false); comp.setPixelRatio(px); comp.setSize(w, h); layout(); },
    /** view[i] = smoothed {s, x, psi, yaw} of race.racers[i] */
    step(race, view, dt) {
      time += dt; U.uTime.value = time; if (dt) S.update(time, dt, rigs[0]?.cam.position);
      field.forEach((c, i) => { c.sim = race.racers[i]; });
      field.forEach((c, i) => pose(c, view[i], dt, race));
      items.update(race, time); hazards(race, time);
      if (rigs[0]) drawMode(race, field, field[rigs[0].i], time, dt, L.spray);
      if (dt) { for (const q2 of items.positions()) spray.emit(q2, v2.set((rnd() - 0.5) * 2, rnd(), (rnd() - 0.5) * 2), 0.6, [0.45, 0.6, 0.85], 0.4); for (const g of rigs) camera(g, race, view, dt); }
      spray.flush(); sparks.flush();
      const first = rigs[0], hero = field[first.i].r.group, hp = hero.position, lens = first.cam;
      lens.getWorldDirection(dir); focus.copy(lens.position).addScaledVector(dir, 30); if (hp.distanceTo(lens.position) < 40) focus.lerp(hp, 0.7);
      tick++; S.focus?.(focus, tick, L);
      if (L.lite && tick % 2) sun.target.position.set(0, 0, 0), sun.position.copy(sunDir).multiplyScalar(200);
      if (L.shadow && tick % L.shadow === 0) { const g = 1.625; sf.set(Math.round(focus.x / g) * g, focus.y, Math.round(focus.z / g) * g); sun.target.position.copy(sf); sun.position.copy(sf).addScaledVector(sunDir, 200); renderer.shadowMap.needsUpdate = true; }
      beam.position.set(0, 0.85, 1.5).applyQuaternion(hero.quaternion).add(hp); beam.target.position.set(0, -0.6, 11).applyQuaternion(hero.quaternion).add(hp);
    },
    async warm() { if (renderer.compileAsync) await renderer.compileAsync(scene, cam); },
    draw() {
      const split = rigs.length > 1;
      if (!split) { const due = tick >= cullAt; if (due) cullAt = tick + 6; frame(rigs[0], due); }
      if (!L.lite) {
        grade.uniforms.uT.value = time % 7; grade.uniforms.uFade.value = rigs[0].fade;
        if (S.cine) cinema();
        comp.render();
        // looking costs a little, so: often at first and while in doubt, then every few seconds
        if (rigs[0].fade >= 1 && ++shown % (shown < 90 || dark ? 20 : 300) === 0) {
          dark = black() ? dark + 1 : 0;
          if (dark === 2) {
            dark = 0; shown = 0; console.warn('Gambar penuh tampil hitam, ' + (bloom.enabled ? 'glow dimatikan' : 'pindah ke gambar ringan'));
            if (bloom.enabled) bloom.enabled = false; else { top = 3; this.setLevel(top); }
          }
        }
        return;
      }
      renderer.setRenderTarget(null);
      if (!split) { renderer.render(scene, cam); return; }
      const h = size[1]; renderer.setScissorTest(true);
      for (const g of rigs) { const r = g.rect; renderer.setViewport(r.x, h - r.y - r.h, r.w - 1, r.h - 1); renderer.setScissor(r.x, h - r.y - r.h, r.w - 1, r.h - 1); frame(g, true); renderer.render(scene, g.cam); }
      renderer.setScissorTest(false); renderer.setViewport(0, 0, size[0], h);
    },
    info() { return renderer.info; },
    /** frees what this track put on the graphics card, before another one is built on the same renderer */
    dispose() {
      const done = new Set(), free = (x) => { if (x && !done.has(x)) { done.add(x); x.dispose?.(); } };
      scene.traverse((o) => { free(o.geometry); for (const m of [].concat(o.material || [])) { free(m.map); free(m); } if (o.isInstancedMesh) o.dispose(); if (o.isReflector) o.getRenderTarget().dispose(); });
      for (const r of cache.values()) r.group.traverse((o) => { free(o.geometry); free(o.skeleton); for (const m of [o.userData.full, o.userData.lite, o.material].flat()) if (m) { free(m.map); free(m); } });
      sun.shadow.map?.dispose(); bloom.dispose(); grade.dispose(); comp.dispose(); S.dispose?.(); resetLite(); renderer.renderLists.dispose();
      renderer.setRenderTarget(null); renderer.toneMappingExposure = 1;
    },
  };
}
