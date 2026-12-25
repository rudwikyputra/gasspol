// Savana Sumba: long sweeping curves over dry golden hills above the sea. No DOM and no drawing: the race rules use this too.
import { makePath, across, around } from '../../path.js';

const P = [[-40, 6, 90], [20, 6, 93], [66, 8, 84], [94, 11, 56], [90, 14, 22], [62, 16, 6], [58, 18, -24], [86, 17, -48], [84, 13, -82], [50, 11, -96], [22, 14, -72], [-6, 19, -54], [-34, 17, -68], [-66, 12, -96], [-96, 9, -78], [-94, 8, -42], [-62, 10, -26], [-30, 12, -4], [-44, 10, 28], [-80, 7, 30], [-98, 6, 58], [-78, 6, 84]];
export const path = makePath(P);
const { nearestS } = path;

/* West of here the land ends in cliffs over the sea. */
export const COAST = -132, SEA = -2;
export const START = nearestS(-10, 92);
export const ARCH = nearestS(-6, -54); // a white rock arch at the top of the climb
export const rules = {
  ...path.rules({ start: START, pads: [[START + 48, 1.8], [nearestS(58, -24) - 4, -1.6], [nearestS(-94, -42) + 4, 0]], boxes: [120, 320, 560] }),
  walls: [[ARCH - 9, ARCH + 9], around(path.LEN, START, -52, 64)], // the rock arch and the market street
};
export const SHORTCUTS = [
  { points: across(path.F, path.LEN, 112, 216), ground: true, color: 0xb98a52, trim: 0xf2dfae }, // over the grass hill
  { points: across(path.F, path.LEN, 692, 808), ground: true, color: 0xa97444, trim: 0xf2dfae }, // the horse trail home
];
