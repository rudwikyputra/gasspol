// The Puncak Beku lap as the rules see it. Built from the same curve the scenery uses.
import { F, N, LEN, START, TUNNEL, BRIDGE } from './curve.js';

const lerp = (a, b, t) => a + (b - a) * t;
const at = (s) => (((s % LEN) + LEN) % LEN);

export const track = {
  len: LEN,
  start: START,
  sample(s) {
    const f = (at(s) / LEN) * N, i = Math.floor(f) % N, a = F[i], b = F[(i + 1) % N], t = f - Math.floor(f);
    return { k: lerp(a.k, b.k, t), line: lerp(a.line, b.line, t) };
  },
  pads: [[START + 46, 1.8], [TUNNEL[1] + 24, -1.6], [BRIDGE + 44, 0]].map(([s, x]) => ({ s: at(s), x, len: 7.4, half: 1.9 })),
  boxes: [95, 280, 545].flatMap((d) => [-3.3, -1.1, 1.1, 3.3].map((x) => ({ s: at(START + d), x }))),
};
