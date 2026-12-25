// Lereng Merapi: a lap on the mountain's southern slope. No DOM and no drawing: the race rules use this too.
import { makePath, across, around } from '../../path.js';

const P = [[-20, 4, 84], [36, 4, 86], [78, 6, 70], [92, 9, 32], [68, 12, 4], [84, 16, -32], [72, 22, -70], [36, 27, -90], [6, 24, -66], [-22, 28, -92], [-62, 26, -88], [-87, 20, -55], [-66, 15, -24], [-36, 12, -4], [-50, 9, 26], [-88, 7, 38], [-86, 5, 70], [-56, 4, 84]];
export const path = makePath(P);
const { nearestS } = path;

export const VOLCANO = { x: 6, z: -215, r: 175, h: 150 };
/* The lahar: a glowing stream from a vent inside the lap, running out to the west under a bridge. */
export const RIVER = [[-16, -46], [-46, -47], [-76, -40], [-108, -28], [-150, -22], [-230, -6]];
export const BRIDGE = nearestS(-77, -40);
export const ARCH = nearestS(79, -50);
export const START = nearestS(-12, 85);
export const rules = {
  ...path.rules({ start: START, pads: [[START + 48, 1.8], [ARCH + 26, -1.6], [BRIDGE + 34, 0]], boxes: [105, 300, 535] }),
  walls: [[BRIDGE - 18, BRIDGE + 18], [ARCH - 9, ARCH + 9], around(path.LEN, START, -52, 64)], // the bridge, the stone arch, the market street
};
export const SHORTCUTS = [
  { points: across(path.F, path.LEN, 35, 179), ground: true, color: 0x8a6445, trim: 0xf0d9a0 },
  { points: across(path.F, path.LEN, 294, 382), ground: true, color: 0x6e5a52, trim: 0xf0d9a0 },
  { points: across(path.F, path.LEN, 508, 610), ground: true, color: 0x5e4a48, trim: 0xffb060 }, // the sand miners' track
];
