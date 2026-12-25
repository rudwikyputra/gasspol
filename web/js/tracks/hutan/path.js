// Hutan Kalimantan: a twisting lap through the rainforest at dusk. No DOM and no drawing: the race rules use this too.
import { makePath, across, around } from '../../path.js';

const P = [[-30, 4, 86], [30, 4, 88], [72, 5, 78], [92, 8, 50], [74, 11, 28], [46, 12, 22], [34, 13, 0], [52, 15, -20], [86, 17, -30], [92, 19, -62], [66, 21, -86], [34, 22, -82], [18, 21, -60], [-2, 20, -50], [-24, 21, -64], [-46, 22, -92], [-76, 20, -84], [-88, 17, -56], [-70, 14, -36], [-42, 12, -26], [-36, 10, -2], [-58, 8, 12], [-88, 6, 22], [-93, 5, 56], [-72, 4, 80]];
export const path = makePath(P);
const { nearestS } = path;

/* The river: brown and slow, from a spring inside the lap out to the west under an ironwood bridge. */
export const RIVER = [[-6, 42], [-34, 50], [-62, 44], [-92, 40], [-126, 46], [-170, 36], [-250, 48]];
export const BRIDGE = nearestS(-92, 40);
export const START = nearestS(-12, 87);
export const GATE = START + 424; // the fallen giant over the road
export const rules = {
  ...path.rules({ start: START, pads: [[START + 48, -1.8], [nearestS(92, -62) + 4, 1.6], [nearestS(-70, -36) + 6, 0]], boxes: [118, 330, 580] }),
  walls: [[BRIDGE - 15, BRIDGE + 15], [GATE - 9, GATE + 9], around(path.LEN, START, -52, 64)], // the bridge, the fallen tree, the market street
};
export const SHORTCUTS = [
  { points: across(path.F, path.LEN, 100, 198), ground: true, color: 0x7a5230, trim: 0xd9b26a },
  { points: across(path.F, path.LEN, 592, 708), ground: true, color: 0x6a4428, trim: 0xd9b26a },
];
