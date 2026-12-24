// Lereng Merapi: evening on the volcano. Light is painted into the colours, so both looks stay cheap;
// the full look adds bloom, kart shadows, ash in the air and more forest.
import * as THREE from 'three';
import { U } from '../../common.js';
import { skyPicture } from '../../lite.js';
import { path } from './path.js';
import { buildLand, height } from './land.js';
import { buildSky, smoke, crater, embers } from './sky.js';
import { buildProps } from './props.js';
import { SUN } from './paint.js';

export async function createScenery({ scene, renderer, Q, progress, wait }) {
  progress(0.06, 'Menunggu matahari sore'); await wait(); const { sky, sun, env } = buildSky(scene, renderer);
  Object.assign(sun.shadow.camera, { left: -52, right: 52, top: 52, bottom: -52, near: 20, far: 420 }); sun.shadow.normalBias = 0.12; sun.shadow.bias = -0.0004; sun.shadow.radius = 2;
  progress(0.18, 'Menumpuk gunung Merapi'); await wait(); const land = buildLand(scene);
  progress(0.42, 'Menyusun desa dan hutan'); await wait(); const props = buildProps(scene, Q);
  const plume = smoke(crater(), { count: 46, rise: 150, size: 24, drift: 95, rate: 0.028 }); scene.add(plume);
  const vents = [[-16, -46], [-40, -72], [14, -106]].map(([x, z]) => { const s = smoke(new THREE.Vector3(x, height(x, z) + 1, z), { count: 10, rise: 13, size: 3, drift: 6, rate: 0.11, glow: 0.35, far: false }); scene.add(s); return s; });
  const ash = embers(Math.round(Q.snow * 0.5)); scene.add(ash);
  let picture = null; // the light look takes one photo of the sky instead of working it out every frame

  return {
    onTrack: path.onTrack, height, sky, sun, sunDir: SUN, heavy: [],
    spray: [0.19, 0.12, 0.10],
    beam: { color: [1, 0.80, 0.52], power: 14 },
    fill: { color: [0.9, 0.72, 0.8], lite: 0.45, full: 0.25 },
    bloom: [0.36, 0.45, 0.95],
    tint: [1, 0.97, 1.04],
    filmic: false, // colours are already as they should look
    itemLook: { box: [1.6, 0.55, 0.08], edge: [2.8, 1.3, 0.2], ball: [0.16, 0.09, 0.07], mine: [3.0, 0.75, 0.08] },
    racer: { snow: false },
    setLevel(L) {
      U.uLN.value = 0; // the karts' lamp light belongs to the night track
      land.shade.visible = !L.lite; ash.visible = L.snow > 0; ash.geometry.instanceCount = Math.round(Q.snow * 0.5 * L.snow);
      for (const v of vents) v.visible = !L.lite;
      if (L.lite && !picture) picture = skyPicture(renderer, sky);
      sky.visible = !L.lite; scene.background = L.lite ? picture.texture : null;
      renderer.toneMapping = THREE.NoToneMapping; renderer.toneMappingExposure = 1;
    },
    update(time) { props.update(time); },
    cull: (pos, dir, cos, keep, reach) => props.groups.forEach((g) => g.cull(pos, dir, cos, keep, reach)),
    dispose() { env.dispose(); picture?.dispose(); },
  };
}
