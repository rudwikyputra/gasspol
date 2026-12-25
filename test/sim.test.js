// Run with: node --test test/
import test from 'node:test';
import assert from 'node:assert/strict';
import { createRace, stepRace, results, botInput, progress, NO_INPUT, WALL, BOOST, STEP } from '../web/js/sim.js';
import { track } from '../web/js/track.js';

const five = ['nara', 'bimo', 'kelip', 'rangga', 'baut', 'guri'].map((id, i) => ({ id, kart: ['kancil', 'badai', 'gerobak', 'ombak'][i % 4], bot: true }));
const run = (race, seconds, input) => { for (let i = 0; i < seconds / STEP; i++) { stepRace(race, input ? [input(race, i)] : []); race.events.length = 0; } };
const solo = () => createRace(track, [{ id: 'nara', kart: 'kancil' }]);

test('a field of bots finishes three laps in a believable time', () => {
  for (const seed of [1, 2, 3]) {
    const race = createRace(track, five, { seed });
    run(race, 150);
    assert.equal(race.done, 6, `seed ${seed}: only ${race.done} finished`);
    for (const r of race.racers) assert.ok(r.finished > 60 && r.finished < 140, `${r.id} ${r.finished}`);
  }
});

test('nobody ever leaves the road', () => {
  const race = createRace(track, five);
  for (let i = 0; i < 60 / STEP; i++) { stepRace(race); race.events.length = 0; for (const r of race.racers) assert.ok(Math.abs(r.x) <= WALL + 1e-9 && Number.isFinite(r.s + r.v + r.psi + r.yaw)); }
});

test('same seed, same race', () => {
  const a = createRace(track, five, { seed: 9 }), b = createRace(track, five, { seed: 9 });
  run(a, 40); run(b, 40);
  assert.deepEqual(a.racers.map((r) => [r.s, r.x, r.v]), b.racers.map((r) => [r.s, r.x, r.v]));
});

test('gas pressed just before GO gives a start boost, holding it from the beginning does not', () => {
  const late = solo(); run(late, 3.05, (race) => ({ ...NO_INPUT, gas: race.time > -0.5 }));
  assert.ok(late.racers[0].boost > 0.8);
  const early = solo(); run(early, 3.05, () => ({ ...NO_INPUT, gas: true }));
  assert.equal(early.racers[0].boost, 0);
});

const driftingRace = () => {
  const race = solo(); run(race, 6, () => ({ ...NO_INPUT, gas: true }));
  const r = race.racers[0]; r.x = 0; r.psi = 0; r.boost = 0;
  return { race, r, hold: (extra) => { stepRace(race, [{ ...NO_INPUT, gas: true, drift: true, steer: 0.4, ...extra }]); r.x = 0; r.psi = 0; } };
};

test('drifting fills the boost meter, and it stays full until the button is pressed', () => {
  const { race, r, hold } = driftingRace();
  for (let t = 0; t < BOOST.fill / 2; t += STEP) hold();
  assert.ok(r.power > 0.45 && r.power < 0.55, `half way, got ${r.power}`);
  hold({ turbo: true }); hold();
  assert.equal(r.boost, 0, 'a half-full meter does nothing');
  stepRace(race, [{ ...NO_INPUT, gas: true }]);
  assert.ok(r.power > 0.45, 'letting go keeps what was collected');
  for (let t = 0; t < BOOST.fill; t += STEP) hold();
  assert.equal(r.power, 1); assert.equal(r.boost, 0);
  stepRace(race, [{ ...NO_INPUT, gas: true }]); assert.equal(r.power, 1);
  stepRace(race, [{ ...NO_INPUT, gas: true, turbo: true }]);
  assert.equal(r.power, 0); assert.ok(r.boost > BOOST.time - 0.1);
});

test('the meter does not fill without drifting', () => {
  const race = solo(); run(race, 12, () => ({ ...NO_INPUT, gas: true }));
  assert.equal(race.racers[0].power, 0);
});

test('bots collect and spend boost', () => {
  const race = createRace(track, five, { seed: 4 }); let boosts = 0;
  for (let i = 0; i < 100 / STEP; i++) { stepRace(race); boosts += race.events.filter((e) => e.type === 'boost' && e.meter).length; race.events.length = 0; }
  assert.ok(boosts >= 3, `only ${boosts}`);
});

test('a snowball spins the kart ahead', () => {
  const race = createRace(track, [{ id: 'nara', kart: 'kancil' }, { id: 'bimo', kart: 'badai' }]);
  run(race, 5, () => ({ ...NO_INPUT }));
  const [me, bot] = race.racers; bot.s = me.s + 18; bot.x = me.x; bot.v = 0; bot.safe = 0; me.item = 'bola';
  let hitBot = false;
  for (let i = 0; i < 90; i++) { stepRace(race, [{ ...NO_INPUT, item: i === 0 }, { ...NO_INPUT }]); hitBot ||= race.events.some((e) => e.type === 'hit' && e.r === 1); race.events.length = 0; }
  assert.ok(hitBot);
});

test('results list every racer once, winner first', () => {
  const race = createRace(track, five); run(race, 150);
  const list = results(race);
  assert.equal(new Set(list.map((x) => x.index)).size, 6);
  assert.ok(list.every((x, i) => !i || x.time >= list[i - 1].time));
  assert.ok(progress(race, race.racers[list[0].index]) >= 3 * track.len);
  assert.equal(typeof botInput(race, race.racers[0]).steer, 'number');
});
