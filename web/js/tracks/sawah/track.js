import { path, rules, SHORTCUTS } from './path.js';

export default {
  id: 'sawah',
  name: 'Sawah Terasering',
  rules,
  F: path.F,
  shortcuts: SHORTCUTS, // the scenery draws these two itself
  items: { bola: ['Bola lumpur', '●'], ranjau: ['Duri salak', '✱'] },
  look: 'sore', // the slanted race screen (hud-sore.js)
  scenery: () => import('./scenery.js'),
};
