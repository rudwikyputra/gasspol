// Every track in the list has to be raceable.
import test from 'node:test';
import assert from 'node:assert/strict';
import { TRACKS } from '../web/js/tracks/index.js';
import { createRace, stepRace, WALL, STEP } from '../web/js/sim.js';

const field = ['nara', 'bimo', 'kelip', 'rangga', 'baut', 'guri'].map((id, i) => ({ id, kart: ['kancil', 'badai', 'gerobak', 'ombak'][i % 4], bot: true }));

for (const t of TRACKS) {
  test(`${t.id}: bots finish three laps without leaving the road`, () => {
    for (const seed of [1, 2]) {
      const race = createRace(t.rules, field, { seed });
      for (let i = 0; i < 160 / STEP; i++) { stepRace(race); race.events.length = 0; for (const r of race.racers) assert.ok(Math.abs(r.x) <= WALL + 1e-9 && Number.isFinite(r.s + r.v + r.psi)); }
      assert.equal(race.done, 6, `seed ${seed}: only ${race.done} finished`);
    }
  });

  test(`${t.id}: the road never runs into itself`, () => {
    const F = t.F, step = t.rules.len / F.length;
    let worst = Infinity;
    for (let i = 0; i < F.length; i += 2) for (let j = i + 2; j < F.length; j += 2) {
      const along = Math.min(j - i, F.length - (j - i)) * step;
      if (along < 45 || Math.abs(F[i].p.y - F[j].p.y) > 6) continue; // neighbours, or a bridge over the other part
      worst = Math.min(worst, Math.hypot(F[i].p.x - F[j].p.x, F[i].p.z - F[j].p.z));
    }
    assert.ok(worst > 17, `two parts of the road are ${worst.toFixed(1)} m apart`);
  });
}
