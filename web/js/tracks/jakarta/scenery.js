// Jakarta Malam: a night in the city. Light is painted into the colours, so both looks stay cheap;
// the full look adds bloom, kart shadows, lamp light on the karts and the fountain's jets.
import * as THREE from 'three';
import { U } from '../../common.js';
import { skyPicture } from '../../lite.js';
import { path } from './path.js';
import { buildLand, height } from './land.js';
import { buildSky, MOONDIR } from './sky.js';
import { buildCity } from './city.js';

export async function createScenery({ scene, renderer, Q, progress, wait }) {
  progress(0.06, 'Menunggu lampu kota nyala'); await wait(); const { sky, sun, env } = buildSky(scene, renderer);
  Object.assign(sun.shadow.camera, { left: -52, right: 52, top: 52, bottom: -52, near: 20, far: 420 }); sun.shadow.normalBias = 0.12; sun.shadow.bias = -0.0004; sun.shadow.radius = 2;
  progress(0.18, 'Mengaspal jalan Jakarta'); await wait(); const land = buildLand(scene);
  progress(0.42, 'Mendirikan gedung dan warung'); await wait(); const city = buildCity(scene, Q);
  let photo = null; // the light look takes one photo of the sky instead of working it out every frame

  return {
    onTrack: path.onTrack, height, sky, sun, sunDir: MOONDIR, heavy: [],
    spray: [0.09, 0.09, 0.15],
    beam: { color: [1, 0.86, 0.6], power: 18 },
    fill: { color: [0.62, 0.6, 1.0], lite: 0.5, full: 0.25 },
    bloom: [0.55, 0.5, 0.92],
    tint: [1, 0.98, 1.05],
    filmic: false, // colours are already as they should look
    itemLook: { box: [0.2, 0.9, 1.6], edge: [0.6, 2.2, 3.0], ball: [2.4, 0.5, 1.2], mine: [2.8, 2.2, 0.5] },
    racer: { snow: false },
    setLevel(L) {
      U.uLN.value = L.lite ? 0 : L.lamps; U.uFine.value = 1;
      land.shade.visible = !L.lite; city.full.visible = !L.lite;
      if (L.lite && !photo) photo = skyPicture(renderer, sky);
      sky.visible = !L.lite; scene.background = L.lite ? photo.texture : null;
      renderer.toneMapping = THREE.NoToneMapping; renderer.toneMappingExposure = 1;
    },
    update(time) { city.update(time); },
    focus(point, tick, L) { if (tick % 3 === 0) city.focus(point, L); },
    cull: (pos, dir, cos, keep, reach) => city.groups.forEach((g) => g.cull(pos, dir, cos, keep, reach)),
    dispose() { env.dispose(); photo?.dispose(); },
  };
}
