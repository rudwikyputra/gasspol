import { rules, F } from '../../curve.js';

export default {
  id: 'beku',
  name: 'Puncak Beku',
  rules,
  F,
  items: { bola: ['Bola salju', '●'], ranjau: ['Ranjau es', '▲'] },
  scenery: () => import('./scenery.js'),
};
