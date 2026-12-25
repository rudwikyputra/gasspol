// Sawah Terasering: a morning lap over the rice terraces. No DOM and no drawing: the race rules use this too.
import * as THREE from 'three';
import { makePath, around } from '../../path.js';

const P = [
  [-38, 4, 74], [5, 4, 77], [45, 4, 72], [72, 6, 53], [77, 9, 29], [65, 11, 10],
  // the finger: out to the west along the lower terrace, back east one terrace higher
  [43, 13, 7], [19, 14, 9], [3, 15, -3], [3, 16, -21], [17, 17, -31], [43, 19, -31], [69, 21, -38],
  [79, 23, -58], [62, 26, -81], [31, 27, -89], [0, 26, -83], [-26, 25, -86], [-55, 22, -79],
  // down the west side
  [-77, 18, -58], [-76, 14, -33], [-53, 12, -21], [-36, 10, -2], [-45, 8, 19], [-71, 6, 31], [-79, 5, 55], [-64, 4, 71],
];
export const path = makePath(P);
const { nearestS, onTrack, LEN } = path;

export const BRIDGE = nearestS(-77, 45);
export const START = nearestS(-19, 76);
/* The irrigation river, from a spring inside the lap, out to the west under the bridge. */
export const RIVER = [[-14, 27], [-36, 38], [-58, 45], [-77, 45], [-98, 50], [-135, 52], [-190, 44], [-270, 60]];
export const WATER = onTrack(BRIDGE).p.y - 3.4;

/* The two ways across. Each leaves the road at a gentle angle, crosses the paddies and joins it again.
   points = [x, y, z] for the race, line = the same spots as vectors for the ground around it. */
function shortcut(id, name, fromAt, via, toAt, lead = 8) {
  const from = nearestS(...fromAt), to = nearestS(...toAt), a = onTrack(from), b = onTrack(to);
  const ease = (p, t, k, next) => { const q = p.clone().addScaledVector(t, k * lead); return [(q.x + next[0]) / 2, (q.z + next[1]) / 2]; };
  const mid = lead ? [ease(a.p, a.t, 1, via[0]), ...via, ease(b.p, b.t, -1, via[via.length - 1])] : via;
  const flat = [[a.p.x, a.p.z], ...mid, [b.p.x, b.p.z]];
  const curve = new THREE.CatmullRomCurve3(flat.map(([x, z]) => new THREE.Vector3(x, 0, z)), false, 'centripetal'), line = curve.getSpacedPoints(Math.ceil(curve.getLength() / 2));
  /* While the lane still runs beside the road it lies flush with it; only out in the paddies does it climb or drop. */
  const ys = line.map((p, i) => {
    let best = 1e9, road = null;
    for (const f of path.F) { const d = (f.p.x - p.x) ** 2 + (f.p.z - p.z) ** 2; if (d < best) { best = d; road = f; } }
    const own = a.p.y + (b.p.y - a.p.y) * (i / (line.length - 1)), t = Math.min(1, Math.max(0, (Math.sqrt(best) - 6.5) / 6.5));
    const lat = Math.min(6.5, Math.max(-6.5, (p.x - road.p.x) * road.r.x + (p.z - road.p.z) * road.r.z)), level = road.p.y + lat * road.r.y; // the road is banked
    return level + (own - level) * t * t * (3 - 2 * t);
  });
  for (let pass = 0; pass < 4; pass++) for (let i = 1; i < ys.length - 1; i++) ys[i] = (ys[i - 1] + 2 * ys[i] + ys[i + 1]) / 4;
  line.forEach((p, i) => { p.y = ys[i]; });
  return { id, name, from, to, points: line.map((p) => [p.x, p.y, p.z]), line };
}
export const SHORTCUTS = [
  // a dike straight through the finger
  shortcut('pematang', 'Pematang', [41, 7], [[32.5, 3.5], [27.5, -5], [27, -16], [31, -26]], [40, -31], 0),
  // the irrigation chute on the way down
  shortcut('saluran', 'Saluran air', [-76, -36], [[-74, -12], [-72, 10]], [-71, 32]),
  // the farm lane across the top fields
  shortcut('ladang', 'Jalan tani', [78, -52], [[62, -62], [24, -68], [-18, -70], [-52, -72]], [-69, -68], 0),
];

export const rules = {
  ...path.rules({ start: START, pads: [[START + 46, 1.8], [nearestS(31, -89) + 6, -1.6], [nearestS(-36, -2) + 8, 1.2]], boxes: [95, 320, 447] }),
  // no leaving the road here
  walls: [[BRIDGE - 16, BRIDGE + 16], around(LEN, START, -52, 64)], // the bamboo bridge and the market street
};
