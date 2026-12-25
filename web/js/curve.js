// Puncak Beku's centre line and everything measured along it. No DOM and no drawing: the race rules use this too.
import { makePath, across, around } from './path.js';

const P = [[-30, 6, 80], [28, 6, 82], [76, 8, 64], [93, 12, 20], [68, 17, -14], [86, 22, -52], [50, 26, -92], [-8, 26, -100], [-62, 23, -84], [-74, 19, -40], [-40, 15, -10], [-46, 11, 24], [-86, 8.5, 42], [-78, 6.5, 74]];
const path = makePath(P);
export const { curve, N, LEN, F, onTrack, nearestS } = path;
export const HALF = 6;
export const LAKE = { x: 18, z: 28, y: 3.1, r: 37 }, PEAK = { x: 4, z: -46 };
export const TUNNEL = [nearestS(40, -96), nearestS(-34, -96)];
export const BRIDGE = nearestS(-71, -58);

export const START = nearestS(-2, 82);
export const rules = {
  ...path.rules({ start: START, pads: [[START + 46, 1.8], [TUNNEL[1] + 24, -1.6], [BRIDGE + 44, 0]], boxes: [95, 280, 545] }),
  walls: [[TUNNEL[0] - 6, TUNNEL[1] + 6], [BRIDGE - 20, BRIDGE + 20], around(LEN, START, -52, 64)], // the tunnel, the bridge, the market street
};
// ground: the engine draws the lane on the terrain
export const SHORTCUTS = [
  { points: across(F, LEN, 485, 577), ground: true, color: 0x7fb8dd, trim: 0xe8f6ff },
  { points: across(F, LEN, 636, 158), ground: true, color: 0x9fd8f0, trim: 0xffffff }, // the causeway over the frozen lake
];
