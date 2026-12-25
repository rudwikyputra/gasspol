import { path, rules, shortcuts } from './path.js';

export default {
  id: 'jakarta',
  name: 'Jakarta Malam',
  rules,
  F: path.F,
  shortcuts,
  items: { bola: ['Bola bekel', '●'], ranjau: ['Ranjau paku', '✱'] },
  look: 'sore', // the slanted race screen (hud-sore.js)
  hazards: { kind: 'kerucut', word: 'Nabrak pembatas!', count: 6 }, // in the way on the road (not in Adventure)
  scenery: () => import('./scenery.js'),
};
