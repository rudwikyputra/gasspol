import { path, rules, SHORTCUTS } from './path.js';

export default {
  id: 'merapi',
  name: 'Lereng Merapi',
  rules,
  F: path.F,
  shortcuts: SHORTCUTS,
  items: { bola: ['Bola batu', '●'], ranjau: ['Ranjau bara', '▲'] },
  scenery: () => import('./scenery.js'),
};
