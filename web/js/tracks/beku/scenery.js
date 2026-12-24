// Puncak Beku: the night, the mountain and everything snow. See docs/lintasan.md for what a scenery gives.
import * as THREE from 'three';
import { U, MOON, streamLamps, lamps } from '../../common.js';
import { buildLand, onTrack, height } from '../../land.js';
import { buildSky } from '../../sky.js';
import { buildProps } from '../../props.js';
import { halos, mist, snowfall } from '../../fx.js';
import { createLite } from '../../lite.js';

export async function createScenery({ scene, renderer, Q, q, progress, wait }) {
  lamps.length = 0; // the list is shared; a rebuild must not light the road twice
  progress(0.06, 'Menyalakan aurora'); await wait(); const { sky, moon, env } = buildSky(scene, renderer);
  Object.assign(moon.shadow.camera, { left: -52, right: 52, top: 52, bottom: -52, near: 20, far: 420 }); moon.shadow.normalBias = 0.12; moon.shadow.bias = -0.0004; moon.shadow.radius = 2;
  progress(0.18, 'Memahat gunung es'); await wait(); const land = buildLand(scene, Q);
  progress(0.42, 'Menyusun desa dan hutan'); await wait(); const props = buildProps(scene, Q, land);
  const fog = mist(props.mists); scene.add(halos(props.glows), fog); const snow = snowfall(Q.snow); scene.add(snow);
  const lite = createLite(renderer, scene, { sky });
  props.heavy.push(snow);

  return {
    onTrack, height, sky, sun: moon, sunDir: MOON, heavy: props.heavy,
    spray: [0.22, 0.31, 0.48],
    beam: { color: [1, 0.80, 0.52], power: 60 },
    fill: { color: [0.55, 0.68, 1.0], lite: 1.1, full: 0 },
    bloom: [0.42, 0.55, 0.92],
    tint: [0.94, 0.98, 1.07],
    racer: { snow: true },
    setLevel(L) {
      props.mirror.set(!L.lite && Q.mirror ? L.mirror : 0); lite.set(!!L.lite, L.reach); fog.visible = !L.lite;
      U.uLN.value = L.lamps; U.uFine.value = L.lite ? 0 : 1; snow.visible = L.snow > 0; snow.geometry.instanceCount = Math.round(Q.snow * L.snow);
    },
    update(time) { props.update(time); },
    focus(point, tick, L) { if (!L.lite && (tick % 2 || U.uLN.value > 5)) streamLamps(point); },
    cull: (pos, dir, cos, keep, reach) => props.cull(pos, dir, cos, keep, reach),
    dispose() { env.dispose(); lite.dispose(); },
  };
}
