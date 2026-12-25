// The Adventure story and its levels: the shape every other module counts on, see docs/adventure.md.
import test from 'node:test';
import assert from 'node:assert/strict';
import { CHAPTERS, LEVELS, levelById } from '../web/js/adventure/chapters.js';
import { TRACKS } from '../web/js/tracks/index.js';
import { DRIVER_LIST, KART_LIST } from '../web/js/roster.js';

const DRIVERS = DRIVER_LIST.map((d) => d.id), KARTS = KART_LIST.map((k) => k.id), TRACK_IDS = TRACKS.map((t) => t.id);
const RACES = ['race', 'time', 'coins'], BONUS = ['lava', 'bakso', 'chase'];
const PLAN = [ // chapter, races, bonus, who drives what where, who waits in the duel
  ['b1', 4, null, 'nara', 'kancil', 'sawah', 'rangga'], ['b2', 6, null, 'guri', 'ombak', 'teluk', 'rangga'], ['b3', 6, 'lava', 'bimo', 'badai', 'merapi', 'rangga'],
  ['b4', 8, 'bakso', 'kelip', 'gerobak', 'beku', 'Si Helm Hitam'], ['b5', 8, 'chase', 'nara', 'kancil', 'jakarta', 'rangga'],
  ['b6', 4, 'chase', 'uta', 'angkot', 'hutan', 'Si Helm Hitam'], ['b7', 4, 'bakso', 'komo', 'pinisi', 'teluk', 'Si Helm Hitam'],
];
const each = (f) => { for (const l of LEVELS) f(l, l.id); };

test('seven chapters with the planned number of races, one bonus in the middle, and a duel at the end', () => {
  assert.equal(CHAPTERS.length, PLAN.length);
  PLAN.forEach(([id, races, bonus, driver, kart, track, foe], i) => {
    const c = CHAPTERS[i], n = c.levels.length;
    assert.deepEqual([c.id, c.no, c.driver, c.kart, c.track], [id, i + 1, driver, kart, track]);
    assert.ok(c.title);
    assert.equal(c.levels.filter((l) => RACES.includes(l.kind)).length, races, id);
    assert.deepEqual(c.levels.filter((l) => BONUS.includes(l.kind)).map((l) => l.kind), bonus ? [bonus] : [], id);
    if (bonus) assert.equal(c.levels.findIndex((l) => l.kind === bonus), races / 2, id + ' bonus sits in the middle');
    assert.deepEqual(c.levels.filter((l) => l.kind === 'duel'), [c.levels[n - 1]], id + ' ends with its only duel');
    const r = c.levels[n - 1].rivals[0]; assert.equal(r.name || r.id, foe, id);
  });
  assert.equal(LEVELS.length, 52);
});

test('ids are unique, in order, and can be looked up', () => {
  assert.equal(new Set(LEVELS.map((l) => l.id)).size, LEVELS.length);
  assert.equal(new Set(LEVELS.map((l) => l.title)).size, LEVELS.length);
  for (const c of CHAPTERS) c.levels.forEach((l, i) => { assert.equal(l.id, `${c.id}-${i + 1}`); assert.equal(l.chapter, c.id); assert.equal(levelById(l.id), l); });
  assert.equal(levelById('b9-1'), undefined);
});

test('levels use tracks, drivers and karts that exist, and nobody races twice', () => {
  each((l, id) => {
    const c = CHAPTERS.find((x) => x.id === l.chapter);
    assert.equal(l.driver, c.driver, id); assert.equal(l.kart, c.kart, id);
    assert.ok(TRACK_IDS.includes(l.track), id); assert.ok(l.title, id);
    assert.ok([1, 2, 3].includes(l.laps), id); assert.ok(['santai', 'normal', 'ngebut'].includes(l.difficulty), id);
    for (const r of l.rivals) { assert.ok(DRIVERS.includes(r.id), id); assert.ok(KARTS.includes(r.kart), id); }
    const ids = [l.driver, ...l.rivals.map((r) => r.id)];
    assert.equal(new Set(ids).size, ids.length, id + ' has a driver twice');
  });
});

test('a track is never used before its chapter', () => {
  const open = new Set();
  for (const c of CHAPTERS) { open.add(c.track); for (const l of c.levels) assert.ok(open.has(l.track), `${l.id} on ${l.track}`); }
});

test('rivals, goals and items fit the kind of level', () => {
  const COUNT = { race: [3, 5], duel: [1], time: [0], coins: [0, 1, 2, 3], lava: [0], bakso: [0], chase: [1] };
  const between = (v, lo, hi, id) => assert.ok(v >= lo && v <= hi, `${id}: ${v}`);
  each((l, id) => {
    assert.ok(COUNT[l.kind]?.includes(l.rivals.length), id + ' rivals');
    assert.equal(typeof l.items, 'boolean', id);
    if (['time', ...BONUS].includes(l.kind)) assert.equal(l.items, false, id);
    assert.equal(!!l.bonus, BONUS.includes(l.kind), id);
    if (l.kind === 'race') assert.ok([1, 3].includes(l.goal.place), id);
    if (l.kind === 'duel') assert.deepEqual(l.goal, { place: 1 }, id);
    if (l.kind === 'time') between(l.goal.pace, 0.9, 1.03, id);
    if (l.kind === 'coins') between(l.goal.coins, 12, 30, id);
    if (l.kind === 'lava') assert.deepEqual(l.goal, {}, id);
    if (l.kind === 'bakso') assert.deepEqual(l.goal, { soup: 30 }, id);
    if (l.kind === 'chase') { assert.deepEqual(l.goal, { bumps: 5 }, id); assert.equal(l.rivals[0].name, 'Si Helm Hitam', id); }
  });
});

test('neighbours differ, and it gets harder along the way', () => {
  const level = ['santai', 'normal', 'ngebut'], rises = (list, what) => list.forEach((v, i) => assert.ok(!i || v >= list[i - 1], `${what} drops at ${i}`));
  LEVELS.forEach((l, i) => { const p = LEVELS[i - 1]; if (p) assert.notEqual(l.kind + JSON.stringify(l.goal), p.kind + JSON.stringify(p.goal), l.id); });
  for (const c of CHAPTERS) rises(c.levels.map((l) => level.indexOf(l.difficulty)), c.id + ' difficulty'); // a new chapter may start gentler
  for (const season of [['b1', 'b2', 'b3', 'b4', 'b5'], ['b6', 'b7']]) { // a new season starts gentler again
    const its = LEVELS.filter((l) => season.includes(l.chapter));
    rises(its.filter((l) => l.kind === 'time').map((l) => l.goal.pace), 'pace');
    rises(its.filter((l) => l.kind === 'coins').map((l) => l.goal.coins), 'coins');
  }
});

test('Kancil stays in the workshop between chapters 1 and 5', () => {
  for (const l of LEVELS) if (['b2', 'b3', 'b4'].includes(l.chapter)) assert.ok(![l, ...l.rivals].some((r) => r.kart === 'kancil'), l.id);
});

test('every level and chapter tells its story in short lines', () => {
  const who = [...DRIVERS, 'helmhitam', 'narator'];
  const lines = (list, id, lo, hi) => {
    assert.ok(list.length >= lo && list.length <= hi, `${id}: ${list.length} lines`);
    for (const { who: w, text } of list) {
      assert.ok(who.includes(w), `${id}: ${w}`); assert.ok(text.trim() && text.length <= 110, `${id}: ${text.length} letters: ${text}`);
      assert.ok(!text.includes('—'), id);
    }
  };
  each((l, id) => { lines(l.story, id + ' story', 1, 3); lines(l.win, id + ' win', 1, 1); });
  for (const c of CHAPTERS) { lines(c.intro, c.id + ' intro', 2, 10); lines(c.outro, c.id + ' outro', 2, 10); }
});
