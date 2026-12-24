// Sawah Terasering: a morning lap over the rice terraces. No DOM and no drawing: the race rules use this too.
import { makePath } from '../../path.js';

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

/* The two ways across. Ends are on the road; in between they drop or climb evenly. points = [x, y, z] */
function shortcut(id, name, from, via, to) {
  const a = onTrack(from).p.clone(), b = onTrack(to).p.clone();
  const flat = [[a.x, a.z], ...via, [b.x, b.z]], run = [0];
  for (let i = 1; i < flat.length; i++) run.push(run[i - 1] + Math.hypot(flat[i][0] - flat[i - 1][0], flat[i][1] - flat[i - 1][1]));
  const all = run[run.length - 1];
  return { id, name, from, to, length: all, saves: ((to - from + LEN) % LEN) - all, points: flat.map(([x, z], i) => [x, a.y + (b.y - a.y) * (run[i] / all), z]) };
}
export const SHORTCUTS = [
  // a dike straight through the finger
  shortcut('pematang', 'Pematang', nearestS(36, 7), [[31, -5], [28, -19]], nearestS(31, -31)),
  // the irrigation chute on the way down
  shortcut('saluran', 'Saluran air', nearestS(-76, -34), [[-74, -10], [-72, 12]], nearestS(-71, 32)),
];

export const rules = path.rules({ start: START, pads: [[START + 46, 1.8], [nearestS(31, -89) + 6, -1.6], [nearestS(-36, -2) + 8, 1.2]], boxes: [95, 320, 447] });
