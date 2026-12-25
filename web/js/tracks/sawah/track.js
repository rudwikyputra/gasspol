import { path, rules, SHORTCUTS } from './path.js';

export default {
  id: 'sawah',
  name: 'Sawah Terasering',
  rules,
  F: path.F,
  shortcuts: SHORTCUTS, // the scenery draws these two itself
  items: { bola: ['Bola lumpur', '●'], ranjau: ['Duri salak', '✱'] },
  look: 'sore', // the slanted race screen (hud-sore.js)
  hazards: { kind: 'bebek', word: 'Bebek nyebrang!', count: 5, sway: 3.8, rate: 0.7 }, // in the way on the road (not in Adventure)
  scenery: () => import('./scenery.js'),
};
