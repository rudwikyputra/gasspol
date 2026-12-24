import { path, rules } from './path.js';

export default {
  id: 'merapi',
  name: 'Lereng Merapi',
  rules,
  F: path.F,
  items: { bola: ['Bola batu', '●'], ranjau: ['Ranjau bara', '▲'] },
  scenery: () => import('./scenery.js'),
};
