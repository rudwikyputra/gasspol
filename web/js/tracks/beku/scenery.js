// Puncak Beku: the night, the mountain and everything snow. See docs/lintasan.md for what a scenery gives.
import * as THREE from 'three';
import { U, MOON, streamLamps, lamps } from '../../common.js';
import { buildLand, onTrack, height } from '../../land.js';
import { buildSky } from '../../sky.js';
import { buildProps } from '../../props.js';
import { halos, mist, snowfall } from '../../fx.js';
import { createLite } from '../../lite.js';
import { buildStreet } from '../../street.js';
import { nearCuts } from '../../path.js';
import { LEN, START, rules } from '../../curve.js';

/* The market street on the start straight (street.js). */
const STREET = {
  walls: ['#8a5236', '#6f4430', '#5d6f8f', '#9c463c'], roofs: ['#3a2c34', '#46323a'], cloth: ['#c8372d', '#1d6fb8', '#2f8f6a', '#e8a52a'], flags: ['#ff5a3c', '#ffc02e', '#18c0c8', '#ec4f86'], post: '#3a3440',
  signs: [['WEDANG JAHE', '#3a0d14', '#ffd98a'], ['MI REBUS PANAS', '#f2b33d', '#6a1f12'], ['BANDREK HANGAT', '#0f4a5a', '#fff0d2'], ['JAGUNG BAKAR', '#20343f', '#ff9c4a'], ['KOPI PUNCAK', '#402a24', '#ffc766'], ['SYAL & KUPLUK', '#fff0d2', '#c93a2b'], ['BENGKEL BAN SALJU', '#2b2d36', '#ffd23f'], ['SEWA SELUNCUR', '#7fb8e8', '#10264a']],
  sun: [0.36, 0.6, -0.7], lit: [0.30, 0.42, 0.66], fill: [0.40, 0.44, 0.62], bulb: [3.0, 2.0, 0.8], window: '#ffcf7a', snow: true,
};

export async function createScenery({ scene, renderer, Q, q, progress, wait }) {
  lamps.length = 0; // the list is shared; a rebuild must not light the road twice
  progress(0.06, 'Menyalakan aurora'); await wait(); const { sky, moon, env } = buildSky(scene, renderer);
  Object.assign(moon.shadow.camera, { left: -52, right: 52, top: 52, bottom: -52, near: 20, far: 420 }); moon.shadow.normalBias = 0.12; moon.shadow.bias = -0.0004; moon.shadow.radius = 2;
  progress(0.18, 'Memahat gunung es'); await wait(); const land = buildLand(scene, Q);
  progress(0.42, 'Menyusun desa dan hutan'); await wait(); const props = buildProps(scene, Q, land);
  const fog = mist(props.mists); scene.add(halos(props.glows), fog); const snow = snowfall(Q.snow); scene.add(snow);
  const lite = createLite(renderer, scene, { sky });
  props.heavy.push(snow);

  buildStreet({ scene, onTrack: onTrack, len: LEN, start: START, style: STREET, skip: (p) => nearCuts(rules.cuts, p.x, p.z)[0] < 6.5 });

  return {
    cine: { glare: [0.30, 0.50, 1.0] }, // speed blur, glare and light trails (world.js)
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
