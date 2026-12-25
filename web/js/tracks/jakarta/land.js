// The ground, the road, the flyover, the kerbs and the canal.
import * as THREE from 'three';
import { wetPatches } from '../../street.js';
import { U } from '../../common.js';
import { path, rules, FOUNTAIN, MONUMENT, FLYOVER, CANAL_Z, CANAL_X, BRIDGE, START } from './path.js';
import { nearCuts } from '../../path.js';
import { LANE } from '../../sim.js';
import { V, box, at, tint, merge, solidMat, picture, sectors } from './paint.js';

const { F, N, LEN, onTrack } = path;
export const GROUND = 1.92;
export const height = () => GROUND - 0.16; // the engine stands karts off the road a little above this: on the street
/* How far a spot is from the nearest alley. */
export const alleyAt = (x, z) => nearCuts(rules.cuts, x, z)[0];

/* Flat distance from a spot to the road, and the road's height there. */
export function roadAt(x, z) {
  let m = 1e9, j = 0;
  for (let i = 0; i < N; i += 3) { const p = F[i].p, d = (p.x - x) ** 2 + (p.z - z) ** 2; if (d < m) { m = d; j = i; } }
  return [Math.sqrt(m), F[j].p.y];
}
export const raised = (s) => { const u = ((s % LEN) + LEN) % LEN; return u > FLYOVER[0] - 12 && u < FLYOVER[1] + 12; };

/* The whole street level as one painted picture: blocks, pavements along the road, side streets, the park. */
const SPAN = 340; // metres covered, centred on 0,0
function groundPicture() {
  return picture(1024, 1024, (g, W) => {
    const k = W / SPAN, px = (x) => (x + SPAN / 2) * k, road = (width, style, dash) => {
      g.strokeStyle = style; g.lineWidth = width * k; g.setLineDash(dash || []); g.lineJoin = g.lineCap = 'round'; g.beginPath();
      F.forEach((f, i) => { if (f.p.y > 3.2) { g.moveTo(px(f.p.x), px(f.p.z)); return; } const n = F[(i + 1) % N]; g.moveTo(px(f.p.x), px(f.p.z)); g.lineTo(px(n.p.x), px(n.p.z)); });
      g.stroke(); g.setLineDash([]);
    };
    g.fillStyle = '#17182b'; g.fillRect(0, 0, W, W);
    let seed = 3; const r = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    for (let i = 0; i < 5000; i++) { g.fillStyle = r() > 0.5 ? '#1f2038' : '#111224'; g.fillRect(r() * W, r() * W, 2 + r() * 6, 2 + r() * 6); }
    // side streets
    for (const [x0, z0, x1, z1] of [[-170, 108, 170, 108], [112, -170, 112, 170], [-124, -170, -124, 170], [-170, -122, 170, -122], [30, 106, 30, 170], [-60, -124, -60, -170]]) {
      g.strokeStyle = '#2b2c40'; g.lineWidth = 11 * k; g.beginPath(); g.moveTo(px(x0), px(z0)); g.lineTo(px(x1), px(z1)); g.stroke();
      g.strokeStyle = '#8b8b6a'; g.lineWidth = 0.3 * k; g.setLineDash([3 * k, 3 * k]); g.stroke(); g.setLineDash([]);
    }
    road(31, '#3a3547'); road(30, '#4a4254', [1.1 * k, 1.1 * k]); road(18, '#565066'); // paved pavements, then the kerb bed
    // the park round the monument
    const disc = (x, z, rad, c) => { g.fillStyle = c; g.beginPath(); g.arc(px(x), px(z), rad * k, 0, 7); g.fill(); };
    disc(MONUMENT.x, MONUMENT.z, 38, '#1c3a2c');
    for (let i = 0; i < 260; i++) { const a = r() * 6.28, d = Math.sqrt(r()) * 37; disc(MONUMENT.x + Math.cos(a) * d, MONUMENT.z + Math.sin(a) * d, 0.8 + r() * 2, r() > 0.5 ? '#24482f' : '#183326'); }
    disc(MONUMENT.x, MONUMENT.z, 15, '#77706a'); disc(MONUMENT.x, MONUMENT.z, 11, '#8d857a');
    g.strokeStyle = '#8d857a'; g.lineWidth = 3.4 * k; for (let a = 0; a < 4; a++) { g.beginPath(); g.moveTo(px(MONUMENT.x), px(MONUMENT.z)); g.lineTo(px(MONUMENT.x + Math.cos(a * 1.5708) * 37), px(MONUMENT.z + Math.sin(a * 1.5708) * 37)); g.stroke(); }
    disc(FOUNTAIN.x, FOUNTAIN.z, 14, '#6a6478'); disc(FOUNTAIN.x, FOUNTAIN.z, 11.4, '#8b8496');
  });
}

/* Asphalt with lane lines: white dashes and yellow edges. */
function roadPicture() {
  const W = 256, H = 256, px = (x) => ((x + 6) / 12) * W;
  return picture(W, H, (g) => {
    g.fillStyle = '#33354a'; g.fillRect(0, 0, W, H);
    let seed = 11; const r = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    for (let i = 0; i < 1400; i++) { g.fillStyle = r() > 0.5 ? 'rgba(150,152,180,.25)' : 'rgba(8,8,18,.3)'; g.fillRect(r() * W, r() * H, 1.5 + r() * 2, 1.5 + r() * 2); }
    for (const x of [-3.4, -1.5, 1.5, 3.4]) { g.fillStyle = 'rgba(10,10,22,.22)'; g.fillRect(px(x - 0.5), 0, px(x + 0.5) - px(x - 0.5), H); }
    wetPatches(g, W, H, 77, 'rgba(6,6,20,.42)', 'rgba(255,110,190,.20)');
    wetPatches(g, W, H, 91, 'rgba(6,6,20,.20)', 'rgba(80,220,255,.20)');
    g.fillStyle = '#f0b830'; for (const x of [-0.22, 0.08]) g.fillRect(px(x), 0, px(x + 0.14) - px(x), H);
    g.fillStyle = '#e9e9f2'; for (const x of [-2.1, 1.95]) g.fillRect(px(x), 20, px(x + 0.16) - px(x), H / 2 - 20);
    g.fillStyle = '#f0b830'; for (const x of [-5.55, 5.35]) g.fillRect(px(x), 0, px(x + 0.2) - px(x), H);
  }, true);
}
/* A ribbon along the road from a list of [across, up] points, painted per stretch and point. */
function ribbon(section, paintAt, from = 0, to = N) {
  const v = [], uv = [], col = [], ix = [], m = section.length, p = V();
  for (let i = from; i <= to; i++) {
    const f = F[((i % N) + N) % N], s = (i / N) * LEN;
    section.forEach(([x, y], j) => {
      p.copy(f.p).addScaledVector(f.r, x).addScaledVector(f.u, y); v.push(p.x, p.y, p.z); uv.push((x + 6) / 12, s / 12); col.push(...paintAt(s, x, y, j));
      if (i < to && j < m - 1) { const q = (i - from) * m + j; ix.push(q, q + 1, q + m, q + 1, q + m + 1, q + m); }
    });
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(ix); return g;
}
const rgb = (hex, k = 1) => { const c = new THREE.Color(hex); return [c.r * k, c.g * k, c.b * k]; };
const BLACK = rgb(0x17171f), WHITE = rgb(0xd8d8e4), CONCRETE = rgb(0x77728a), SHADE = rgb(0x35324a), LIP = rgb(0xffb45e, 1.3);

/* Jakarta's black and white kerbs on the ground; concrete walls with a warm lamp strip up on the flyover. */
function edges(scene) {
  const flat = (side) => {
    const sec = [[6, 0.02], [6.05, 0.13], [6.75, 0.13], [6.8, -0.1]];
    const g = ribbon(side > 0 ? sec : sec.map(([x, y]) => [-x, y]).reverse(), (s) => (Math.floor(s / 2) % 2 ? BLACK : WHITE)), P = g.attributes.position;
    for (let i = 0; i < P.count; i++) if (alleyAt(P.getX(i), P.getZ(i)) < LANE + 0.7) P.setY(i, GROUND - 0.3);
    return g;
  };
  const i0 = Math.floor(((FLYOVER[0] - 12) / LEN) * N), i1 = Math.ceil(((FLYOVER[1] + 12) / LEN) * N);
  const wall = (side) => {
    const sec = [[6, 0.02], [6.1, 0.85], [6.55, 0.85], [6.6, 0.62], [6.62, -1.3], [0, -1.35]];
    return ribbon(side > 0 ? sec : sec.map(([x, y]) => [-x, y]).reverse(), (s, x, y) => (y > 0.8 ? (Math.floor(s / 6) % 2 ? LIP : CONCRETE) : y < -0.5 ? SHADE : CONCRETE), i0, i1);
  };
  for (const side of [-1, 1]) { scene.add(new THREE.Mesh(flat(side), solidMat)); const m = new THREE.Mesh(wall(side), new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide })); scene.add(m); }
  /* pillars under the flyover, and solid ramps where it is still low */
  const legs = [], o = {};
  for (let s = FLYOVER[0] - 6; s < FLYOVER[1] + 6; s += 3) {
    onTrack(s, 0, 0, o); const ry = Math.atan2(o.t.x, o.t.z), h = o.p.y - GROUND - 1.3;
    if (h > 0.05 && h < 2.6) for (const sd of [-1, 1]) { const q = o.p.clone().addScaledVector(o.r, sd * 6.45); q.y = GROUND; legs.push(at(tint(box(0.3, h + 0.4, 3.2, 0, (h + 0.4) / 2), 0x4d4863), q, ry)); }
  }
  for (let s = FLYOVER[0] + 6; s < FLYOVER[1]; s += 15) {
    onTrack(s, 0, 0, o); const ry = Math.atan2(o.t.x, o.t.z), h = o.p.y - GROUND - 1.3; if (h < 2.6) continue;
    const q = o.p.clone(); q.y = GROUND;
    legs.push(at(merge([tint(box(3.0, h, 2.2, 0, h / 2), 0x565170), tint(box(11.6, 1.1, 2.6, 0, h - 0.55), 0x6a6486), tint(box(3.05, 0.5, 2.25, 0, 2.2), 0xffb45e, 1.2)]), q, ry));
  }
  sectors(scene, legs, solidMat);
}

/* The canal crossing the old town, with lamp light wobbling on the water. */
function canal(scene) {
  const [x0, x1] = CANAL_X, w = x1 - x0;
  const water = new THREE.Mesh(new THREE.PlaneGeometry(w, 9).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({
    uniforms: { ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog), uTime: U.uTime, uNoise: U.uNoise }, fog: true,
    vertexShader: `varying vec2 q;
    #include <fog_pars_vertex>
    void main(){q=uv;vec4 mvPosition=modelViewMatrix*vec4(position,1.);gl_Position=projectionMatrix*mvPosition;
    #include <fog_vertex>
    }`,
    fragmentShader: `varying vec2 q;uniform float uTime;uniform sampler2D uNoise;
    #include <fog_pars_fragment>
    void main(){float n=texture2D(uNoise,vec2(q.x*9.+uTime*.02,q.y*1.3)).r;float x=q.x*${(w / 5).toFixed(1)}+(n-.5)*.9;
     float streak=smoothstep(.34,.0,abs(fract(x)-.5))*smoothstep(.45,.75,texture2D(uNoise,vec2(x*.3,q.y*5.-uTime*.09)).a);
     vec3 lamp=fract(floor(x)*.37)>.5?vec3(1.1,.55,.16):vec3(.2,.7,1.0);
     vec3 c=vec3(.008,.022,.050)+vec3(.02,.03,.07)*n+lamp*streak*.55;
     gl_FragColor=vec4(c,1.);
     #include <tonemapping_fragment>
     #include <colorspace_fragment>
     #include <fog_fragment>
    }`,
  }));
  water.position.set((x0 + x1) / 2, GROUND + 0.02, CANAL_Z); scene.add(water);
  const walls = [];
  for (let x = x0 + 4; x < x1; x += 8) for (const sd of [-1, 1]) { const z = CANAL_Z + sd * 4.8; if (roadAt(x, z)[0] < 19 || alleyAt(x, z) < 8) continue; walls.push(tint(box(8, 0.55, 0.6, x, GROUND + 0.27, z), 0x8a8298)); }
  /* rails beside the alley where it crosses */
  for (const cut of rules.cuts || []) for (let d = 1; d < cut.len - 1; d += 2) {
    const o = cut.onTrack(d); if (Math.abs(o.p.z - CANAL_Z) > 6 || o.p.x > -62) continue;
    for (const sd of [-1, 1]) { const q = cut.onTrack(d, sd * (LANE + 0.9)).p; walls.push(at(merge([tint(box(0.18, 0.95, 0.18, 0, 0.45), 0x6a4630), tint(box(0.14, 0.14, 2.1, 0, 0.9), 0x8a5a38)]), V(q.x, GROUND - 0.03, q.z), Math.atan2(o.t.x, o.t.z))); }
  }
  /* bridge railings */
  for (let d = -7; d <= 7; d += 2) for (const sd of [-1, 1]) {
    const o = onTrack(BRIDGE + d, sd * 8.2), ry = Math.atan2(o.t.x, o.t.z), q = o.p.clone(); q.y = GROUND;
    walls.push(at(merge([tint(box(0.34, 1.2, 0.34, 0, 0.6), 0xb4483a), tint(box(0.18, 0.18, 2.05, 0, 1.15), 0xd8d0c0), tint(box(0.2, 0.2, 0.2, 0, 1.35), 0xffc870, 2.4)]), q, ry));
  }
  sectors(scene, walls, solidMat);
}

export function buildLand(scene) {
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(SPAN, SPAN).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: groundPicture() }));
  ground.position.y = GROUND - 0.03; scene.add(ground);
  const beyond = new THREE.Mesh(new THREE.RingGeometry(SPAN * 0.49, 900, 4, 1, Math.PI / 4).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0x14152a }));
  beyond.position.y = GROUND - 0.08; scene.add(beyond);
  const roadGeo = ribbon([[-6, 0.02], [-3, 0.01], [0, 0.01], [3, 0.01], [6, 0.02]], () => [1, 1, 1]);
  scene.add(new THREE.Mesh(roadGeo, new THREE.MeshBasicMaterial({ map: roadPicture(), vertexColors: true })));
  /* chequered start line */
  const marks = [], o = {};
  for (let c = 0; c < 10; c++) for (let r = 0; r < 3; r++) {
    const g = new THREE.BufferGeometry(), v = [];
    for (const [ds, dx] of [[0, 0], [0, 1], [1, 0], [0, 1], [1, 1], [1, 0]]) { onTrack(START + r + ds, -5 + c + dx, 0.04, o); v.push(o.p.x, o.p.y, o.p.z); }
    g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); g.computeVertexNormals(); marks.push(tint(g, (c + r) % 2 ? 0x15151d : 0xf4f4ff, 1));
  }
  scene.add(new THREE.Mesh(merge(marks), solidMat));
  edges(scene); canal(scene);
  // in the full look the karts throw shadows onto the road
  const shade = new THREE.Mesh(roadGeo, new THREE.ShadowMaterial({ opacity: 0.4, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }));
  roadGeo.computeVertexNormals(); shade.receiveShadow = true; scene.add(shade);
  return { shade };
}
