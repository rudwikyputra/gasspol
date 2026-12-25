// Sawah Terasering: a misty morning over the rice terraces. Light is painted into the colours, so both looks
// stay cheap; the full look adds bloom, kart shadows, mist and more plants. Everything here is original.
import * as THREE from 'three';
import { U } from '../../common.js';
import { skyPicture } from '../../lite.js';
import { path, rules, START } from './path.js';
import { buildLand, ground } from './land.js';
import { buildSky, mist } from './sky.js';
import { buildProps, terraceY } from './props.js';
import { SUN } from './paint.js';
import { buildStreet } from '../../street.js';
import { nearCuts } from '../../path.js';

/* The market street on the start straight (street.js). */
const STREET = {
  walls: ['#f0e2c4', '#c9d8b0', '#e9b08a', '#9fc3cf'], roofs: ['#9a5a34', '#b4482f', '#8d5a46'], cloth: ['#2f8f5a', '#e8a52a', '#d4502f', '#3d6fb8'], flags: ['#e4472b', '#ffffff', '#ffc02e', '#3f9a44'], post: '#8a6a36',
  signs: [['ES DAWET', '#0f7a4d', '#fff6dd'], ['PECEL PINCUK', '#f2b33d', '#6a1f12'], ['KELAPA MUDA', '#f3ead2', '#0f7a6d'], ['NASI LIWET', '#c93a2b', '#ffe9b0'], ['JAMU GENDONG', '#402a24', '#ffc766'], ['BIBIT & PUPUK', '#1d4f8c', '#fff6dd'], ['CAPING MURAH', '#f7d9c4', '#8c3b22'], ['BENGKEL SEPEDA', '#2b2d36', '#ffd23f']],
  sun: [0.55, 0.5, 0.62], lit: [0.72, 0.58, 0.40], fill: [0.62, 0.66, 0.76], bulb: [1.9, 1.45, 0.7], window: '#ffd98a',
};

export async function createScenery({ scene, renderer, Q, progress, wait }) {
  progress(0.06, 'Menunggu matahari terbit'); await wait(); const { sky, sun, env } = buildSky(scene, renderer);
  Object.assign(sun.shadow.camera, { left: -52, right: 52, top: 52, bottom: -52, near: 20, far: 420 }); sun.shadow.normalBias = 0.12; sun.shadow.bias = -0.0004; sun.shadow.radius = 2;
  progress(0.18, 'Mencangkul sawah terasering'); await wait(); const land = buildLand(scene);
  progress(0.42, 'Menanam padi dan kelapa'); await wait(); const props = buildProps(scene, Q);
  const spots = [];
  for (let i = 0; i < 26; i++) { const o = path.onTrack((i / 26) * rules.len, (i % 2 ? 1 : -1) * (19 + (i % 5) * 4)); spots.push(new THREE.Vector3(o.p.x, terraceY(o.p.x, o.p.z) + 2.2, o.p.z)); }
  const fog = mist(spots); scene.add(fog);
  let picture = null; // the light look takes one photo of the sky instead of working it out every frame

  buildStreet({ scene, onTrack: path.onTrack, len: path.LEN, start: START, style: STREET, skip: (p) => nearCuts(rules.cuts, p.x, p.z)[0] < 6.5 });

  return {
    cine: { glare: [1, 0.72, 0.36] }, // speed blur, glare and light trails (world.js)
    onTrack: path.onTrack, height: ground, sky, sun, sunDir: SUN, heavy: [],
    spray: [0.40, 0.29, 0.15],
    beam: { color: [1, 0.86, 0.60], power: 3 },
    fill: { color: [0.82, 0.86, 1], lite: 0.5, full: 0.28 },
    bloom: [0.26, 0.4, 0.97],
    tint: [1, 0.99, 1.02],
    filmic: false, // colours are already as they should look
    itemLook: { box: [0.55, 1.2, 0.18], edge: [2.4, 2.6, 0.7], ball: [0.20, 0.11, 0.05], mine: [1.7, 0.7, 0.12] },
    racer: { snow: false },
    setLevel(L) {
      U.uLN.value = 0; // the karts' lamp light belongs to the night track
      land.shade.visible = !L.lite; fog.visible = !L.lite;
      if (L.lite && !picture) picture = skyPicture(renderer, sky);
      sky.visible = !L.lite; scene.background = L.lite ? picture.texture : null;
      renderer.toneMapping = THREE.NoToneMapping; renderer.toneMappingExposure = 1;
    },
    update(time) { props.update(time); },
    cull: (pos, dir, cos, keep, reach) => props.groups.forEach((g) => g.cull(pos, dir, cos, keep, reach)),
    dispose() { env.dispose(); picture?.dispose(); },
  };
}
