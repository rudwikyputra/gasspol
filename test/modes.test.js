// Adventure modes: each one can be passed by a decent driver and failed by a sloppy one, on every track.
import test from 'node:test';
import assert from 'node:assert/strict';
import { TRACKS } from '../web/js/tracks/index.js';
import { createRace, stepRace, botInput, player, KART_STATS, NO_INPUT, STEP } from '../web/js/sim.js';
import { judge, describeGoal, starGoals, hudFor, timeTarget } from '../web/js/adventure/goals.js';

const RIVALS = [['bimo', 'badai'], ['kelip', 'gerobak'], ['rangga', 'ombak'], ['baut', 'kancil'], ['guri', 'ombak']].map(([id, kart]) => ({ id, kart, bot: true }));
const gas = { ...NO_INPUT, gas: true };

/* Two ways to drive the player: like the game's own computer driver, or late, wobbly and blind to the mode. */
const decent = () => botInput;
function sloppy() {
  const late = []; let i = 0;
  return (race, r) => {
    const b = botInput({ ...race, mode: null, thief: null, coins: null, holes: null }, r); i++;
    late.push({ ...b, drift: false, turbo: false, gas: Math.abs(b.steer) < 0.6 || r.v < 14, steer: Math.max(-1, Math.min(1, b.steer + 0.7 * Math.sin(i / 45))) });
    return late.length > 18 ? late.shift() : late[0];
  };
}
function play(t, { kind, goal = {}, rivals = 0, ...rules }, style, seed = 7) {
  const race = createRace(t.rules, [...RIVALS.slice(0, rivals), { id: 'nara', kart: 'kancil' }], { laps: 3, difficulty: 'santai', ...rules, mode: { kind, goal }, seed });
  const me = race.racers.findIndex((r) => !r.bot), drive = style(), inputs = [], seen = {};
  for (let i = 0; i < 300 / STEP; i++) {
    inputs[me] = drive(race, race.racers[me]); stepRace(race, inputs);
    for (const e of race.events) seen[e.type] = (seen[e.type] || 0) + 1;
    race.events.length = 0;
    const verdict = judge(race, me); if (verdict) return { ...verdict, race, seen };
  }
  assert.fail('the race never ended');
}

const LEVELS = [
  { kind: 'race', goal: { place: 3 }, rivals: 5, items: false },
  { kind: 'duel', goal: { place: 1 }, rivals: 1, items: false },
  { kind: 'time', goal: { pace: 1 } },
  { kind: 'coins', goal: { coins: 20 } },
  { kind: 'lava', goal: {} },
  { kind: 'bakso', goal: { soup: 30 } },
  { kind: 'chase', goal: { bumps: 5 }, rivals: 1 },
];
for (const t of TRACKS) for (const level of LEVELS) {
  test(`${t.id}: ${level.kind} is won by driving well and lost by driving badly`, () => {
    const good = play(t, level, decent), bad = play(t, level, sloppy);
    assert.ok(good.passed && good.stars >= 1 && good.stars <= 3, good.why);
    assert.ok(!bad.passed && bad.stars === 0, bad.why);
    for (const v of [good, bad]) assert.ok(v.why.length > 3 && Number.isFinite(v.time) && v.time > 0 && v.place >= 1);
  });
}

const beku = TRACKS[0];
const start = (kind, goal, extra = [], rules = {}) => createRace(beku.rules, [{ id: 'nara', kart: 'kancil' }, ...extra], { mode: { kind, goal }, laps: 2, ...rules });
const steps = (race, n, input = gas) => { const seen = []; for (let i = 0; i < n; i++) { stepRace(race, [input]); seen.push(...race.events); race.events.length = 0; } return seen; };

test('a plain race has no mode, its crates and no gauge', () => {
  const race = createRace(beku.rules, RIVALS);
  assert.ok(race.boxes.length > 0 && race.mode === null && race.over === null);
  for (const k of ['coins', 'lava', 'thief', 'holes']) assert.equal(race[k], undefined);
  assert.equal(hudFor(race, 0), null); assert.equal(judge(race, 0), null);
  assert.equal(createRace(beku.rules, RIVALS, { items: false }).boxes.length, 0);
  for (const kind of ['time', 'lava', 'bakso']) assert.equal(start(kind).boxes.length, 0, 'never crates in ' + kind);
});

test('an entry can bring its own stats, look and name', () => {
  const stats = { top: 30, accel: 2, turn: 2 }, look = { hat: 'helm-hitam' };
  const race = createRace(beku.rules, [{ id: 'nara', kart: 'kancil', stats, look, name: 'Si Helm Hitam' }, { id: 'baut', kart: 'badai', bot: true }]);
  assert.deepEqual([race.racers[0].stats, race.racers[0].look, race.racers[0].name], [stats, look, 'Si Helm Hitam']);
  assert.equal(race.racers[1].stats, KART_STATS.badai); assert.equal(player(race), race.racers[0]);
});

test('same seed, same mode race', () => {
  for (const kind of ['coins', 'bakso', 'chase']) {
    const [a, b] = [1, 2].map(() => { const race = start(kind, {}, [RIVALS[0]], { seed: 5 }); for (let i = 0; i < 1500; i++) { stepRace(race); race.events.length = 0; } return JSON.stringify([race.racers, race.coins, race.holes, race.thief]); });
    assert.equal(a, b);
  }
});

test('a coin counts once for the player, and comes back after a rival takes it', () => {
  const race = start('coins', { coins: 4 }, [RIVALS[0]]), [me, bot] = race.racers; race.time = 0;
  assert.ok(race.coins.length > 4);
  const [a, b] = race.coins; me.s = a.s; me.x = a.x; bot.s = b.s + 0.5; bot.x = b.x;
  race.coins.splice(2);
  const seen = steps(race, 1, NO_INPUT);
  assert.equal(seen.filter((e) => e.type === 'coin').length, 2);
  assert.deepEqual([me.coins, bot.coins, a.got, b.got], [1, 1, true, true]);
  me.s += 100; bot.s += 200; steps(race, 5 / STEP, NO_INPUT);
  assert.deepEqual([a.got, b.got], [true, false]);
});

test('standing still, the lava gets you', () => {
  const race = start('lava', {}), gap = race.racers[0].s - race.lava.s; assert.ok(gap > 15);
  const seen = steps(race, 12 / STEP, NO_INPUT);
  assert.ok(seen.some((e) => e.type === 'caught') && seen.filter((e) => e.type === 'over').length === 1);
  assert.equal(race.over.win, false); assert.equal(judge(race, 0).passed, false); assert.equal(judge(race, 0).stars, 0);
});

test('a pothole spills soup, an empty bowl ends it', () => {
  const race = start('bakso', { soup: 30 }), me = race.racers[0]; race.time = 0;
  me.s = race.holes[0].s; me.x = race.holes[0].x; me.v = 24;
  assert.ok(steps(race, 1).some((e) => e.type === 'spill' && e.by === 'lubang')); assert.ok(me.soup < 98 && me.soup > 85);
  me.soup = 0.0001; assert.ok(steps(race, 1).some((e) => e.type === 'over')); assert.equal(race.over.win, false);
  const calm = start('bakso', { soup: 30 }); steps(calm, 1); assert.equal(calm.racers[0].soup, 100, 'nothing spills in the countdown');
});

test('ramming the thief counts once at a time, and the last one stops it', () => {
  const race = start('chase', { bumps: 2 }, [RIVALS[3]]), [me, thief] = race.racers; race.time = 0;
  const ram = () => { thief.s = me.s + 1; thief.x = me.x; me.v = 25; thief.v = 15; return steps(race, 1).filter((e) => e.type === 'ram').length; };
  assert.equal(ram(), 1); assert.equal(ram(), 0, 'too soon'); steps(race, 3 / STEP);
  assert.equal(hudFor(race, 0).value, '1/2'); assert.equal(judge(race, 0), null);
  assert.equal(ram(), 1); assert.equal(race.over.win, true); assert.equal(judge(race, 0).passed, true);
  steps(race, 2 / STEP); assert.ok(thief.v < 2, 'the thief stands still'); assert.equal(race.thief.hits, 2);
});

test('goals, stars and gauges read well', () => {
  const T = beku.rules, line = (kind, goal, laps) => describeGoal({ kind, goal, laps }, T);
  assert.equal(line('race', { place: 3 }), 'Finis 3 besar'); assert.equal(line('race', { place: 1 }), 'Finis juara 1');
  assert.match(line('time', { pace: 1 }, 3), /^Finis di bawah \d:\d\d$/); assert.match(line('coins', { coins: 20 }), /20 koin/); assert.match(line('chase', { bumps: 5 }), /5 kali/);
  assert.ok(timeTarget(T, 3, 0.9) > timeTarget(T, 3, 1) && timeTarget(T, 3, 1) > timeTarget(T, 3, 1.05));
  for (const { kind, goal } of LEVELS) {
    assert.equal(starGoals({ kind, goal }, T).length, 3);
    const race = start(kind, goal, kind === 'chase' || kind === 'duel' ? [RIVALS[0]] : []), hud = hudFor(race, 0);
    if (kind === 'race' || kind === 'duel') assert.equal(hud, null);
    else assert.ok(hud.label && typeof hud.value === 'string' && hud.ratio >= 0 && hud.ratio <= 1 && !hud.warn, JSON.stringify(hud));
  }
});
