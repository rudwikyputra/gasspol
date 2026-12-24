import { path, rules, shortcuts } from './path.js';

export default {
  id: 'jakarta',
  name: 'Jakarta Malam',
  rules,
  F: path.F,
  shortcuts,
  items: { bola: ['Bola bekel', '●'], ranjau: ['Ranjau paku', '✱'] },
  scenery: () => import('./scenery.js'),
};
