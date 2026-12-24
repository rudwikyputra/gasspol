// Jakarta Malam: a night lap through an original, toy-sized Jakarta. No DOM and no drawing: the race rules use this too.
import { makePath } from '../../path.js';

// boulevard -> fountain roundabout -> climb to the flyover -> drop into the old town -> canal bridge -> boulevard
const P = [
  [-46, 2, 88], [6, 2, 90], [56, 2, 89], [86, 2, 72], [92, 2, 44], [80, 2, 20], [56, 2.6, 8],
  [44, 5, -14], [52, 8.5, -40], [64, 11, -66], [48, 12, -92], [16, 12, -96], [-14, 12, -86],
  [-26, 9.5, -62], [-22, 5.5, -38], [-30, 2.6, -16], [-54, 2, -10], [-78, 2, -20], [-100, 2, -6],
  [-102, 2, 22], [-84, 2, 42], [-88, 2, 66], [-74, 2, 84],
];
export const path = makePath(P);
const { nearestS } = path;
// city streets and the flyover are flat: take out the banking that makePath puts into bends
for (const f of path.F) { f.r.set(-f.t.z, 0, f.t.x).normalize(); f.u.crossVectors(f.r, f.t).normalize(); }

export const START = nearestS(-12, 89);
export const FOUNTAIN = { x: 61, z: 58 };                 // inside the first corner
export const MONUMENT = { x: 8, z: 30 };                  // the gold-flame needle in the middle of the lap
export const FLYOVER = [nearestS(44, -14), nearestS(-22, -38)]; // the raised part, with walls
export const CANAL_Z = 30, CANAL_X = [-150, -62], BRIDGE = nearestS(-99, 30);
export const rules = {
  ...path.rules({ start: START, pads: [[START + 40, -1.6], [nearestS(16, -96), 1.6], [nearestS(-54, -10), 0]], boxes: [112, 300, 520] }),
  // where the edge stays a real wall: the flyover with both ramps, and the canal bridge
  walls: [[212, 484], [BRIDGE - 8, BRIDGE + 8]],
};

/* The two alleys. Each starts and ends on the middle of the main road; the ground along them is flat and empty. */
const join = (s) => { const p = path.onTrack(s).p; return [+p.x.toFixed(1), 2, +p.z.toFixed(1)]; };
export const shortcuts = [
  { points: [join(96), [70, 2, 74], [76, 2, 54], [72, 2, 32], join(208)] },           // past the fountain
  { points: [join(501), [-64, 2, 2], [-72, 2, 18], [-78, 2, 32], join(610)] },        // the kampung alley, over its own plank bridge
];
/* Flat distance from a spot to the nearest alley, for whoever puts things down. */
export function alleyAt(x, z) {
  let m = 1e9;
  for (const { points } of shortcuts) for (let i = 0; i < points.length - 1; i++) {
    const [ax, , az] = points[i], [bx, , bz] = points[i + 1], t = Math.min(1, Math.max(0, ((x - ax) * (bx - ax) + (z - az) * (bz - az)) / ((bx - ax) ** 2 + (bz - az) ** 2)));
    m = Math.min(m, Math.hypot(x - ax - t * (bx - ax), z - az - t * (bz - az)));
  }
  return m;
}
