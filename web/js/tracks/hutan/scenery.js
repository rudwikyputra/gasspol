// Hutan Kalimantan: evening in the rainforest. Light is painted into the colours, so both looks stay cheap;
// the full look adds bloom, kart shadows, fireflies and more forest.
import * as THREE from 'three';
import { U } from '../../common.js';
import { skyPicture } from '../../lite.js';
import { buildStreet } from '../../street.js';
import { nearCuts } from '../../path.js';
import { path, rules, START } from './path.js';
import { buildLand, ground } from './land.js';
import { buildSky, fireflies } from './sky.js';
import { buildProps } from './props.js';
import { SUN } from './paint.js';

/* The market street on the start straight (street.js). */
const STREET = {
  walls: ['#b4814e', '#e8c9a0', '#3f8a7a', '#9a5a3a'], roofs: ['#6f3f2c', '#2f5a44', '#8a4a30'], cloth: ['#e4472b', '#ffd23f', '#1f8a6a', '#2f64b0'], flags: ['#ff5a3c', '#ffd23f', '#35b07a', '#fff3da'], post: '#4c3222',
  signs: [['AMPLANG IKAN', '#4a2a14', '#ffd98a'], ['LEMPOK DURIAN', '#f2b33d', '#4a2a10'], ['KOPI TEPI SUNGAI', '#1f5a3c', '#fff0d2'], ['SOTO BANJAR', '#7a1f2a', '#fff0d2'], ['ANYAMAN ROTAN', '#fff0d2', '#7a4a20'], ['ES LIDAH BUAYA', '#0f6a5a', '#fff6dd'], ['SEWA KLOTOK', '#20343f', '#ffd23f'], ['MADU HUTAN', '#f7d9a4', '#8c3b22']],
  sun: [0.62, 0.44, 0.58], lit: [0.96, 0.72, 0.38], fill: [0.34, 0.52, 0.52], bulb: [2.6, 1.8, 0.5], window: '#ffd27a',
};

export async function createScenery({ scene, renderer, Q, progress, wait }) {
  progress(0.06, 'Menunggu matahari sore'); await wait(); const { sky, sun, env } = buildSky(scene, renderer);
  Object.assign(sun.shadow.camera, { left: -52, right: 52, top: 52, bottom: -52, near: 20, far: 420 }); sun.shadow.normalBias = 0.12; sun.shadow.bias = -0.0004; sun.shadow.radius = 2;
  progress(0.18, 'Membentangkan sungai dan jalan'); await wait(); const land = buildLand(scene);
  progress(0.45, 'Menanam hutan'); await wait(); const props = buildProps(scene, Q);
  const flies = fireflies(Math.round(Q.snow * 0.2)); scene.add(flies);
  let picture = null; // the light look takes one photo of the sky instead of working it out every frame

  buildStreet({ scene, onTrack: path.onTrack, len: path.LEN, start: START, style: STREET, skip: (p) => nearCuts(rules.cuts, p.x, p.z)[0] < 6.5 });

  return {
    cine: true, // speed blur, glare and light trails (world.js)
    onTrack: path.onTrack, height: ground, sky, sun, sunDir: SUN, heavy: [],
    spray: [0.20, 0.09, 0.05], // red earth
    beam: { color: [1, 0.86, 0.52], power: 14 },
    fill: { color: [0.7, 0.9, 0.82], lite: 0.45, full: 0.25 },
    bloom: [0.36, 0.45, 0.95],
    tint: [0.98, 1.02, 1.0],
    filmic: false, // colours are already as they should look
    itemLook: { box: [0.3, 1.5, 0.6], edge: [2.6, 1.8, 0.3], ball: [0.24, 0.13, 0.04], mine: [2.2, 1.0, 0.08] },
    racer: { snow: false },
    setLevel(L) {
      U.uLN.value = 0; // the karts' lamp light belongs to the night track
      land.shade.visible = !L.lite; flies.visible = L.snow > 0; flies.geometry.instanceCount = Math.round(Q.snow * 0.2 * L.snow);
      if (L.lite && !picture) picture = skyPicture(renderer, sky);
      sky.visible = !L.lite; scene.background = L.lite ? picture.texture : null;
      renderer.toneMapping = THREE.NoToneMapping; renderer.toneMappingExposure = 1;
    },
    update(time) { props.update(time); },
    cull: (pos, dir, cos, keep, reach) => props.groups.forEach((g) => g.cull(pos, dir, cos, keep, reach)),
    dispose() { env.dispose(); picture?.dispose(); },
  };
}
