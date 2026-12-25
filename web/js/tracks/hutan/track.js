import { path, rules, SHORTCUTS } from './path.js';

export default {
  id: 'hutan',
  name: 'Hutan Kalimantan',
  rules,
  F: path.F,
  shortcuts: SHORTCUTS,
  items: { bola: ['Bola rotan', '●'], ranjau: ['Duri rotan', '✱'] },
  look: 'sore', // the slanted race screen (hud-sore.js)
  hazards: { kind: 'kayu', word: 'Nabrak batang kayu!', count: 7 }, // in the way on the road (not in Adventure)
  scenery: () => import('./scenery.js'),
};
