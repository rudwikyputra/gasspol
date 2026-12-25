import { path, rules, SHORTCUTS } from './path.js';

export default {
  id: 'merapi',
  name: 'Lereng Merapi',
  rules,
  F: path.F,
  shortcuts: SHORTCUTS,
  items: { bola: ['Bola batu', '●'], ranjau: ['Ranjau bara', '▲'] },
  look: 'sore', // the slanted race screen (hud-sore.js)
  hazards: { kind: 'batu', word: 'Nabrak batu!', count: 6 }, // in the way on the road (not in Adventure)
  scenery: () => import('./scenery.js'),
};
