import { path, rules, SHORTCUTS } from './path.js';

export default {
  id: 'sumba',
  name: 'Savana Sumba',
  rules,
  F: path.F,
  shortcuts: SHORTCUTS,
  items: { bola: ['Bola jerami', '●'], ranjau: ['Duri lontar', '✱'] },
  look: 'sore', // the slanted race screen (hud-sore.js)
  hazards: { kind: 'kambing', word: 'Nabrak kambing!', count: 6, sway: 3.4, rate: 0.85 }, // goats strolling across (not in Adventure)
  scenery: () => import('./scenery.js'),
};
