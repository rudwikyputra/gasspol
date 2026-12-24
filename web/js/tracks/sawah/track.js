import { path, rules, SHORTCUTS } from './path.js';

export default {
  id: 'sawah',
  name: 'Sawah Terasering',
  rules,
  F: path.F,
  shortcuts: SHORTCUTS,
  items: { bola: ['Bola lumpur', '●'], ranjau: ['Duri salak', '✱'] },
  scenery: () => import('./scenery.js'),
};
