import { rules, F, SHORTCUTS } from '../../curve.js';

export default {
  id: 'beku',
  name: 'Puncak Beku',
  rules,
  F,
  shortcuts: SHORTCUTS,
  items: { bola: ['Bola salju', '●'], ranjau: ['Ranjau es', '▲'] },
  look: 'sore', // the slanted race screen (hud-sore.js)
  hazards: { kind: 'es', word: 'Nabrak bongkahan es!', count: 6 }, // in the way on the road (not in Adventure)
  scenery: () => import('./scenery.js'),
};
