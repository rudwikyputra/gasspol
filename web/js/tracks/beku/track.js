import { rules, F, SHORTCUTS } from '../../curve.js';

export default {
  id: 'beku',
  name: 'Puncak Beku',
  rules,
  F,
  shortcuts: SHORTCUTS,
  items: { bola: ['Bola salju', '●'], ranjau: ['Ranjau es', '▲'] },
  scenery: () => import('./scenery.js'),
};
