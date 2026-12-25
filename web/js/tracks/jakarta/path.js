// Jakarta Malam: a night lap through an original, toy-sized Jakarta. No DOM and no drawing: the race rules use this too.
import { makePath, around } from '../../path.js';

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
  walls: [[212, 484], [BRIDGE - 8, BRIDGE + 8], around(path.LEN, START, -52, 64)],
};

/* The two alleys (the engine draws them). Each leaves the road gently, passes its waypoints and joins the road again. */
function alley(from, to, via) {
  const a = path.onTrack(from), b = path.onTrack(to), lead = 9;
  const ease = (p, t, towards) => p.clone().addScaledVector(t, lead).lerp(new p.constructor(towards[0], p.y, towards[1]), 0.3);
  const out = ease(a.p, a.t, via[0]), back = ease(b.p, b.t.clone().negate(), via[via.length - 1]);
  const xyz = (p) => [+p.x.toFixed(1), +p.y.toFixed(2), +p.z.toFixed(1)];
  return [xyz(a.p), xyz(out), ...via.map(([x, z]) => [x, 2, z]), xyz(back), xyz(b.p)];
}
export const shortcuts = [
  { points: alley(92, 208, [[72, 68], [78, 50]]), ground: true, color: 0x6a5560, trim: 0xf0b830 }, // past the fountain
  { points: alley(498, 612, [[-68, 8], [-77, 28]]), ground: true, color: 0x6e5240, trim: 0xf0d9a0 }, // the kampung alley, over the canal
];
