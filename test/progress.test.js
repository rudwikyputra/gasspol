// Adventure progress: stars, coins, unlocks, and buying, with a made-up level list of the real shape.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createProgress, REWARD, TOP_LIMIT } from '../web/js/adventure/progress.js';
import { CATALOG, GOODS } from '../web/js/adventure/catalog.js';
import { KART_STATS } from '../web/js/sim.js';

const LEVELS = [5, 7, 8, 10, 10, 6, 6].flatMap((n, c) => Array.from({ length: n }, (_, i) => ({
  id: `b${c + 1}-${i + 1}`, chapter: `b${c + 1}`, kind: i === n - 1 ? 'duel' : 'race', ...(c > 1 && i === 3 && { bonus: true }),
})));
const store = (value) => { const s = { value, get: (k, d) => s.value ?? d, set: (k, v) => { s.value = JSON.parse(JSON.stringify(v)); } }; return s; };
const make = (value) => { const s = store(value); return { s, p: createProgress(s, LEVELS) }; };
const pass = (stars) => ({ passed: true, stars, coins: 0 });
const play = (p, n, stars = 3) => LEVELS.slice(0, n).map((l) => p.record(l, pass(stars)));
const rich = (extra) => make({ coins: 99999, stars: Object.fromEntries(LEVELS.map((l) => [l.id, 3])), ...extra });

test('a new player has Nara, Kancil and one open level', () => {
  const { p } = make();
  assert.equal(p.coins(), 0); assert.equal(p.totalStars(), 0);
  assert.deepEqual(CATALOG.drivers.filter((d) => p.driverUnlocked(d.id)).map((d) => d.id), ['nara']);
  assert.deepEqual(CATALOG.karts.filter((k) => p.kartState(k.id) === 'owned').map((k) => k.id), ['kancil']);
  assert.deepEqual(LEVELS.filter((l) => p.isOpen(l.id)).map((l) => l.id), ['b1-1']);
  assert.equal(p.nextLevel().id, 'b1-1'); assert.equal(p.isOpen('nope'), false);
  assert.deepEqual(p.look('nara', 'kancil'), {}); assert.deepEqual(p.statsFor('kancil'), KART_STATS.kancil);
});

test('passing opens the next level, failing pays a little and opens nothing', () => {
  const { p } = make();
  assert.deepEqual(p.record(LEVELS[0], { passed: false, stars: 0, coins: 30 }), { coins: REWARD.lose, stars: 0, newStars: 0, unlocked: [] });
  assert.equal(p.isOpen('b1-2'), false);
  const r = p.record(LEVELS[0], pass(2));
  assert.equal(r.coins, 180); assert.equal(r.newStars, 2);
  assert.deepEqual(r.unlocked.map((u) => u.id), ['kacamata-hitam']);
  assert.equal(p.isOpen('b1-2'), true); assert.equal(p.nextLevel().id, 'b1-2');
});

test('a replay pays less, keeps the best stars and pays only for new ones', () => {
  const { p } = make();
  p.record(LEVELS[0], pass(2));
  assert.equal(p.record(LEVELS[0], pass(1)).coins, 50); assert.equal(p.levelStars('b1-1'), 2);
  const r = p.record(LEVELS[0], pass(3)); assert.equal(r.coins, 90); assert.equal(r.newStars, 1);
  assert.equal(p.record(LEVELS[0], { ...pass(3), coins: 20 }).coins, 70, 'coins picked up on the road count');
});

test('drivers join with their chapter or at a star total, and are announced once', () => {
  const { p } = make(), joined = [];
  LEVELS.forEach((l) => p.record(l, pass(2)).unlocked.filter((u) => u.type === 'driver').forEach((u) => joined.push([u.id, l.id])));
  assert.deepEqual(joined, [['guri', 'b1-5'], ['bimo', 'b2-7'], ['kelip', 'b3-8'], ['rangga', 'b4-3'], ['baut', 'b5-8'], ['uta', 'b5-10'], ['komo', 'b6-6']]);
  assert.equal(p.totalStars(), 104); assert.equal(p.nextLevel(), null);
  assert.deepEqual(play(p, LEVELS.length, 2).flatMap((r) => r.unlocked), []);
});

test('a free race pays by place', () => {
  const { p } = make();
  assert.equal(p.freeRace(1).coins, 40); assert.equal(p.freeRace(6).coins, 10);
  for (const odd of [0, 7, null, undefined, 'x']) assert.equal(p.freeRace(odd).coins, 0);
  assert.equal(p.coins(), 50);
});

test('buying needs stars, then coins, and is remembered', () => {
  const { s, p } = make();
  assert.equal(p.kartState('ombak'), 'locked'); assert.deepEqual(p.buy('ombak'), { ok: false, why: 'Bintang kurang 8' });
  p.record(LEVELS[0], pass(3)); p.record(LEVELS[1], pass(3)); p.record(LEVELS[2], pass(2));
  assert.equal(p.kartState('ombak'), 'buyable'); const had = p.coins();
  assert.deepEqual(p.buy('ombak'), { ok: true, why: null });
  assert.equal(p.coins(), had - 400); assert.equal(p.kartState('ombak'), 'owned');
  assert.equal(p.buy('ombak').ok, false); assert.equal(p.buy('helm-hitam').ok, false); assert.equal(p.buy('hitam', 'outfit').ok, false);
  assert.match(make().p.buy('caping').why, /Koin kurang 100/);
  const again = createProgress(s, LEVELS);
  assert.equal(again.coins(), p.coins()); assert.equal(again.owns('ombak'), true); assert.equal(again.totalStars(), 8);
});

test('batik paint and batik outfit are bought apart', () => {
  const { p } = rich(), had = p.coins();
  assert.equal(p.buy('batik').ok, false); assert.equal(p.coins(), had, 'no coins spent on a guess');
  assert.equal(p.buy('batik', 'outfit').ok, true);
  assert.equal(p.owns('batik', 'outfit'), true); assert.equal(p.owns('batik', 'paint'), false);
  assert.equal(p.equip('paint', 'kancil', 'batik').ok, false); assert.equal(p.equip('outfit', 'nara', 'batik').ok, true);
});

test('looks go on and come off per driver and per kart', () => {
  const { s, p } = rich();
  assert.equal(p.equip('hat', 'nara', 'caping').ok, false);
  p.buy('caping'); p.buy('emas');
  assert.equal(p.equip('hat', 'nara', 'caping').ok, true); assert.equal(p.equip('paint', 'kancil', 'emas').ok, true);
  assert.deepEqual(p.look('nara', 'kancil'), { paint: 'emas', hat: 'caping' });
  assert.deepEqual(createProgress(s, LEVELS).look('nara', 'kancil'), { paint: 'emas', hat: 'caping' });
  assert.deepEqual(p.look('guri', 'ombak'), {});
  p.equip('hat', 'nara', null); assert.deepEqual(p.look('nara', 'kancil'), { paint: 'emas' });
  assert.equal(p.equip('shoes', 'nara', 'caping').ok, false); assert.equal(p.equip('hat', 'kancil', 'caping').ok, false);
});

test('mods: three levels, only on your own kart, always a gain and never wild', () => {
  const { p } = rich();
  assert.equal(p.buyMod('badai', 'mesin').why, 'Beli mobilnya dulu'); assert.equal(p.buyMod('kancil', 'sayap').ok, false);
  for (const { id } of CATALOG.karts) {
    p.buy(id, 'kart'); assert.deepEqual(p.statsFor(id), KART_STATS[id]);
    for (const m of ['mesin', 'ban']) for (let n = 1; n <= 3; n++) {
      const old = p.statsFor(id); assert.equal(p.buyMod(id, m).ok, true); assert.equal(p.modLevel(id, m), n);
      const now = p.statsFor(id);
      if (m === 'mesin') assert.ok(now.top > old.top && now.accel > old.accel); else assert.ok(now.turn > old.turn);
    }
    assert.equal(p.buyMod(id, 'ban').why, 'Udah mentok'); assert.ok(p.statsFor(id).top <= TOP_LIMIT);
  }
  assert.ok(p.statsFor('kancil').top < KART_STATS.badai.top + 0.5);
  assert.equal(KART_STATS.kancil.top, 26, 'the shared stats stay untouched');
});

test('garbage in storage gives a playable game', () => {
  for (const bad of ['x', 7, [], true, { coins: 'banyak', stars: [], owned: 'semua', mods: 3, paint: null, wear: [1] }, { coins: NaN }, { coins: -5 }]) {
    const { p } = make(bad);
    assert.equal(p.coins(), 0); assert.equal(p.totalStars(), 0); assert.equal(p.kartState('kancil'), 'owned');
    assert.equal(p.record(LEVELS[0], pass(1)).coins, 140);
  }
  const { p } = make({ coins: 12.7, stars: { 'b1-1': 99, 'b9-9': 3, 'b1-2': '3' }, owned: ['hat:helm-hitam', 'hat:caping', null, 'kart:ufo'],
    mods: { kancil: { mesin: 50, ban: -1 }, badai: { mesin: 2 } }, paint: { kancil: 'emas' }, wear: { nara: { hat: 'caping', outfit: 'hitam' } } });
  assert.equal(p.coins(), 12); assert.equal(p.totalStars(), 3); assert.equal(p.owns('helm-hitam'), false);
  assert.equal(p.modLevel('kancil', 'mesin'), 3); assert.equal(p.modLevel('kancil', 'ban'), 0); assert.equal(p.modLevel('badai', 'mesin'), 0);
  assert.deepEqual(p.look('nara', 'kancil'), { hat: 'caping' });
});

test('economy: something to buy every few levels, everything after some replaying', () => {
  const { p } = make(); let since = 0, worst = 0;
  const cheapest = () => GOODS.filter((g) => !p.owns(g.id, g.slot) && g.stars <= p.totalStars()).sort((a, b) => a.price - b.price)[0];
  for (const l of LEVELS.slice(0, 20)) { // an average player, two stars a level, buying looks and karts only
    p.record(l, pass(2)); since++; const g = cheapest();
    if (g && p.buy(g.id, g.slot).ok) { worst = Math.max(worst, since); since = 0; }
  }
  assert.ok(worst <= 4, `waited ${worst} levels`);
  const perfect = make().p; play(perfect, LEVELS.length);
  // drivers, maps and chapter karts come with the story anyway; coins only get them sooner
  const goods = GOODS.filter((g) => !g.chapter && !['driver', 'track'].includes(g.slot)).reduce((a, g) => a + g.price, 0), mods = CATALOG.mods.flatMap((m) => m.levels).reduce((a, l) => a + l.price, 0);
  const all = goods + mods * CATALOG.karts.length;
  assert.ok(goods + mods < perfect.coins(), 'one perfect run buys every item and one fully modded kart');
  const replays = (all - perfect.coins()) / 80;
  assert.ok(replays > 10 && replays < 70, `${all} to buy, ${perfect.coins()} earned, about ${Math.round(replays)} replays`);
  assert.ok(GOODS.every((g) => g.stars <= 90), 'reachable without perfect stars');
});

test('new drivers, their karts and the forest open with their chapter', () => {
  const { p } = make();
  assert.ok(!p.driverUnlocked('uta') && !p.trackUnlocked('hutan') && p.trackUnlocked('beku'));
  assert.equal(p.kartState('angkot'), 'buyable');
  play(p, 39); assert.ok(!p.driverUnlocked('uta'), 'not before the final is won');
  const last = p.record(LEVELS[39], pass(3));
  assert.ok(p.driverUnlocked('uta') && p.trackUnlocked('hutan') && !p.driverUnlocked('komo'));
  assert.equal(p.kartState('angkot'), 'owned');
  assert.deepEqual(last.unlocked.filter((u) => ['uta', 'hutan', 'angkot'].includes(u.id)).map((u) => u.type).sort(), ['driver', 'gift', 'track']);
});

test('a given kart keeps its upgrades after a reload, without ever being bought', () => {
  const { p, s } = make(); play(p, 40);
  assert.ok(p.buyMod('angkot', 'mesin').ok);
  assert.equal(createProgress(s).modLevel('angkot', 'mesin'), 1);
});

test('coins buy a driver or a map early; vouchers open them for nothing and only once', () => {
  const { p, s } = make(); play(p, 12);
  const coins = p.coins();
  assert.ok(p.buy('uta', 'driver').ok); assert.equal(p.coins(), coins - 1500);
  assert.equal(p.buy('uta', 'driver').ok, false);
  assert.deepEqual(p.grant(['track:hutan', 'driver:uta', 'kart:becak', 'hat:mahkota', 'nonsense']), ['Becak Turbo', 'Hutan Kalimantan']);
  assert.equal(p.coins(), coins - 1500);
  assert.ok(!p.owns('mahkota', 'hat'), 'vouchers open karts, drivers and maps only');
  assert.deepEqual(p.grant(['track:hutan']), []);
  assert.equal(p.grant(['driver:utaa']), null);
  assert.ok(createProgress(s).trackUnlocked('hutan'));
  p.grant(['semua']);
  for (const id of ['komo', 'rangga', 'baut']) assert.ok(p.driverUnlocked(id), id);
  assert.equal(p.kartState('pinisi'), 'owned');
});

test('a kart bought early is not announced again when its chapter opens', () => {
  const { p } = make(); play(p, 39);
  assert.ok(p.buy('angkot', 'kart').ok);
  assert.ok(!p.record(LEVELS[39], pass(3)).unlocked.some((u) => u.id === 'angkot'));
});
