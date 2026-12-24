// Sawah Terasering: a misty morning over the rice terraces. Light is painted into the colours, so both looks
// stay cheap; the full look adds bloom, kart shadows, mist and more plants. Everything here is original.
import * as THREE from 'three';
import { U } from '../../common.js';
import { skyPicture } from '../../lite.js';
import { path, rules } from './path.js';
import { buildLand, field } from './land.js';
import { buildSky, mist } from './sky.js';
import { buildProps, terraceY } from './props.js';
import { SUN } from './paint.js';

const SHOULDER = 9.4; // out to here the ground is level with the road

/* On the road and its shoulder a kart follows the road; further out it sinks to the ground of the terraces. */
function onTrack(s, x = 0, y = 0, out = {}) {
  path.onTrack(s, x, y, out);
  const off = Math.abs(x) - SHOULDER;
  if (off > 0) out.p.y += Math.min(1, off / 2.5) * (field(out.p.x, out.p.z) + y - out.p.y);
  return out;
}

export async function createScenery({ scene, renderer, Q, progress, wait }) {
  progress(0.06, 'Menunggu matahari terbit'); await wait(); const { sky, sun, env } = buildSky(scene, renderer);
  Object.assign(sun.shadow.camera, { left: -52, right: 52, top: 52, bottom: -52, near: 20, far: 420 }); sun.shadow.normalBias = 0.12; sun.shadow.bias = -0.0004; sun.shadow.radius = 2;
  progress(0.18, 'Mencangkul sawah terasering'); await wait(); const land = buildLand(scene);
  progress(0.42, 'Menanam padi dan kelapa'); await wait(); const props = buildProps(scene, Q);
  const spots = [];
  for (let i = 0; i < 26; i++) { const o = path.onTrack((i / 26) * rules.len, (i % 2 ? 1 : -1) * (19 + (i % 5) * 4)); spots.push(new THREE.Vector3(o.p.x, terraceY(o.p.x, o.p.z) + 2.2, o.p.z)); }
  const fog = mist(spots); scene.add(fog);
  let picture = null; // the light look takes one photo of the sky instead of working it out every frame

  return {
    onTrack, height: field, sky, sun, sunDir: SUN, heavy: [],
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
