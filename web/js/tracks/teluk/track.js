// Teluk Layang, the afternoon lap around a small island: the road and the rules. No DOM and no drawing.
import { makePath, across } from '../../path.js';

const P = [[-52, 2.3, 62], [-16, 2.3, 70], [24, 2.3, 68], [56, 3.0, 52], [74, 5.6, 22], [70, 9.6, -12], [45, 12.6, -28], [31, 13, -52], [4, 11.2, -70], [-28, 7.8, -65], [-42, 5.4, -42], [-62, 4.1, -28], [-85, 3.4, -6], [-80, 2.5, 32]];
export const path = makePath(P);
export const HALF = 6.1; // half the road; karts may go 5.8 to each side
export const LAGOON = { x: -72, z: -18, r: 25 };
export const START = 1.2; // the gate
// the beach street along the start straight, in metres before and after the start line (town.js draws it)
export const TOWN = [-84, 96];
const L = path.LEN;
// the lap is shorter than Puncak Beku's, so there is one more of them
export const rules = { ...path.rules({ start: START, pads: [[44, 2.4], [L * 0.30, -2.2], [L * 0.47, 2.2], [L * 0.69, -2]], boxes: [95, L * 0.42, L * 0.78] }), laps: 4,
  // shop houses and the sea wall line the street, so there is no driving off the road there
  walls: [[L + START + TOWN[0] - 2, START + TOWN[1] + 2]] };

export default {
  id: 'teluk',
  name: 'Teluk Layang',
  look: 'sore', // the slanted race screen (hud-sore.js)
  rules,
  F: path.F,
  shortcuts: [{ points: across(path.F, path.LEN, 190, 354), ground: true, color: 0xb98a55, trim: 0xfff0c8 }],
  items: { bola: ['Kelapa', '●'], ranjau: ['Bulu babi', '✱'] },
  hazards: { kind: 'kepiting', word: 'Nginjek kepiting!', count: 4, sway: 3.6, rate: 0.9 }, // in the way on the road (not in Adventure)
  scenery: () => import('./scenery.js'),
};
