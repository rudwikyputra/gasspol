// Savana Sumba: sunset on the dry hills above the sea. Light is painted into the colours, so both looks stay cheap;
// the full look adds bloom, kart shadows, drifting grass seed and more trees and horses.
import * as THREE from 'three';
import { U } from '../../common.js';
import { skyPicture } from '../../lite.js';
import { buildStreet } from '../../street.js';
import { nearCuts } from '../../path.js';
import { path, rules, START } from './path.js';
import { buildLand, ground } from './land.js';
import { buildSky, seeds } from './sky.js';
import { buildProps } from './props.js';
import { SUN } from './paint.js';

/* The market street on the start straight (street.js). */
const STREET = {
  walls: ['#c9885a', '#f0d8ac', '#7a8fb0', '#a8584a'], roofs: ['#8a5a32', '#6a4a2a', '#9a6a3a'], cloth: ['#8c2f34', '#2f4a8a', '#e08a2a', '#f2e3c2'], flags: ['#c8413a', '#ffc02e', '#3f6ab0', '#fff3da'], post: '#5a3a28',
  signs: [['TENUN IKAT', '#8c2f34', '#ffe4b0'], ['KOPI SUMBA', '#3a2418', '#ffc766'], ['MADU SAVANA', '#f2b33d', '#5a2a10'], ['JAGUNG BOSE', '#fff0d2', '#8c3b22'], ['SEWA KUDA', '#2f4a8a', '#fff0d2'], ['ES KELAPA', '#1f6a5a', '#fff6dd'], ['IKAN BAKAR', '#20343f', '#ff9c4a'], ['SEI ASAP', '#f7d9c4', '#7a1f2a']],
  sun: [-0.82, 0.36, 0.44], lit: [1.02, 0.66, 0.36], fill: [0.52, 0.42, 0.62], bulb: [2.6, 1.6, 0.5], window: '#ffd27a',
};

export async function createScenery({ scene, renderer, Q, progress, wait }) {
  progress(0.06, 'Menunggu matahari sore'); await wait(); const { sky, sun, env } = buildSky(scene, renderer);
  Object.assign(sun.shadow.camera, { left: -52, right: 52, top: 52, bottom: -52, near: 20, far: 420 }); sun.shadow.normalBias = 0.12; sun.shadow.bias = -0.0004; sun.shadow.radius = 2;
  progress(0.18, 'Membentangkan savana dan laut'); await wait(); const land = buildLand(scene);
  progress(0.45, 'Melepas kuda'); await wait(); const props = buildProps(scene, Q);
  const drift = seeds(Math.round(Q.snow * 0.2)); scene.add(drift);
  let picture = null; // the light look takes one photo of the sky instead of working it out every frame

  buildStreet({ scene, onTrack: path.onTrack, len: path.LEN, start: START, style: STREET, skip: (p) => nearCuts(rules.cuts, p.x, p.z)[0] < 6.5 });

  return {
    cine: true, // speed blur, glare and light trails (world.js)
    onTrack: path.onTrack, height: ground, sky, sun, sunDir: SUN, heavy: [],
    spray: [0.34, 0.22, 0.10], // dry sand
    beam: { color: [1, 0.76, 0.46], power: 14 },
    fill: { color: [0.95, 0.72, 0.72], lite: 0.45, full: 0.25 },
    bloom: [0.36, 0.45, 0.95],
    tint: [1.02, 0.98, 1.02],
    filmic: false, // colours are already as they should look
    itemLook: { box: [1.6, 0.6, 0.2], edge: [2.8, 1.5, 0.3], ball: [0.34, 0.22, 0.05], mine: [2.6, 0.8, 0.1] },
    racer: { snow: false },
    setLevel(L) {
      U.uLN.value = 0; // the karts' lamp light belongs to the night track
      land.shade.visible = !L.lite; drift.visible = L.snow > 0; drift.geometry.instanceCount = Math.round(Q.snow * 0.2 * L.snow);
      if (L.lite && !picture) picture = skyPicture(renderer, sky);
      sky.visible = !L.lite; scene.background = L.lite ? picture.texture : null;
      renderer.toneMapping = THREE.NoToneMapping; renderer.toneMappingExposure = 1;
    },
    update(time) { props.update(time); },
    cull: (pos, dir, cos, keep, reach) => props.groups.forEach((g) => g.cull(pos, dir, cos, keep, reach)),
    dispose() { env.dispose(); picture?.dispose(); },
  };
}
