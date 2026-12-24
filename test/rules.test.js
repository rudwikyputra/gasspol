// Soft edges, shortcuts and the Extrajoss.
import test from 'node:test';
import assert from 'node:assert/strict';
import { TRACKS } from '../web/js/tracks/index.js';
import { createRace, stepRace, snapshot, restore, WALL, LIMIT, LANE, STEP, NO_INPUT } from '../web/js/sim.js';

const flat = (extra = {}) => ({ len: 1000, start: 20, sample: () => ({ k: 0, line: 0 }), pads: [], boxes: [], ...extra });
const two = [{ id: 'nara', kart: 'kancil' }, { id: 'bimo', kart: 'kancil' }];
const gas = { ...NO_INPUT, gas: true };
/* a race already running, both karts far enough apart not to touch */
function running(track) {
  const race = createRace(track, two);
  race.time = 0; race.racers[0].s = 100; race.racers[1].s = 400; race.racers[0].x = race.racers[1].x = 0;
  return race;
}
const drive = (race, seconds, input = gas) => { const seen = []; for (let i = 0; i < seconds / STEP; i++) { stepRace(race, [input]); seen.push(...race.events); race.events.length = 0; } return seen; };

test('off the road a kart gets slower the farther out it is, and only stops at the limit', () => {
  const speedAt = (x) => { const race = running(flat()), r = race.racers[0]; r.x = x; r.v = 20; drive(race, 4); assert.equal(r.x, x); return r.v; };
  const road = speedAt(0), verge = speedAt(7), field = speedAt(12), far = speedAt(17);
  assert.ok(road > verge && verge > field && field > far && far > 5, `${road} ${verge} ${field} ${far}`);
  const race = running(flat()), r = race.racers[0]; r.psi = 1; drive(race, 8);
  assert.ok(r.x > WALL && r.x <= LIMIT + 1e-9, `${r.x}`);
});

test('a walled stretch still holds karts on the road', () => {
  const race = running(flat({ walls: [[0, 999]] })), r = race.racers[0]; r.psi = 1; r.v = 20; drive(race, 3);
  assert.ok(r.x <= WALL + 1e-9);
});

test('an Extrajoss shrugs off traps and knocks rivals away, then wears off', () => {
  const race = running(flat()), [a, b] = race.racers;
  a.item = 'joss'; drive(race, STEP * 2, { ...gas, item: true });
  assert.ok(a.joss > 0 && a.item === null);
  race.mines.push({ id: 99, owner: 1, s: a.s + 3, x: 0, life: 10 }); a.v = 30;
  const first = drive(race, 0.5);
  assert.ok(a.spin === 0 && race.mines.length === 0 && first.some((e) => e.type === 'smash'));
  b.s = a.s + 1; b.x = 0.4; b.safe = 0;
  const events = drive(race, STEP);
  assert.ok(b.spin > 0 && a.spin === 0, 'the rival spins, the Extrajoss driver does not');
  assert.ok(events.some((e) => e.type === 'hit' && e.r === 1 && e.by === 'joss' && e.from === 0));
  drive(race, 7);
  assert.equal(a.joss, 0);
});

for (const t of TRACKS) {
  test(`${t.id}: every shortcut can be driven into, is shorter, and comes back out`, () => {
    const T = t.rules;
    assert.ok(T.cuts.length > 0);
    for (const [k, c] of T.cuts.entries()) {
      assert.ok(c.span - c.len > 8, `shortcut ${k} only saves ${(c.span - c.len).toFixed(0)} m`);
      const race = running(T), r = race.racers[0];
      r.s = c.from - 4 + (c.from - 4 < T.start ? T.len : 0); r.x = c.side * 4.5; r.v = 24; race.racers[1].s = r.s + T.len / 2;
      const before = r.s; let inside = 0, seen = false;
      for (let i = 0; i < 20 / STEP; i++) {
        // hands off: the lane's walls steer well enough to get to the end
        const was = r.s; r.boost = 1; stepRace(race); seen ||= race.events.some((e) => e.type === 'shortcut'); race.events.length = 0;
        if (r.cut !== null) { inside++; assert.ok(Math.abs(r.x) <= LANE + 1e-9); assert.ok(r.s >= was - 1e-9, 'progress never runs backwards'); }
        else if (inside) break;
      }
      assert.ok(seen && inside > 0 && r.cut === null, `shortcut ${k} was not driven through`);
      assert.ok(Math.abs(r.s - before - (c.span + 4)) < 3, `came out ${(r.s - before).toFixed(1)} m on`);
      assert.ok(Math.abs(r.x) <= WALL);
    }
  });
}

test('where a kart is on a shortcut travels with the snapshot', () => {
  const race = running(TRACKS[0].rules), r = race.racers[0];
  Object.assign(r, { cut: 0, cd: 12.5, es: 480, joss: 3 });
  const other = createRace(TRACKS[0].rules, two); restore(other, JSON.parse(JSON.stringify(snapshot(race))));
  assert.deepEqual([other.racers[0].cut, other.racers[0].cd, other.racers[0].es, other.racers[0].joss], [0, 12.5, 480, 3]);
});
