// The pieces that let several people play: rooms, the server, and sending a race between devices.
import test from 'node:test';
import assert from 'node:assert/strict';
import WebSocket from 'ws';
import { createRooms } from '../server/rooms.js';
import { startServer } from '../server/server.js';
import { createRace, stepRace, snapshot, restore, NO_INPUT, STEP } from '../web/js/sim.js';
import { track } from '../web/js/track.js';
import { DRIVER_LIST, KART_LIST } from '../web/js/roster.js';
import { DRIVERS } from '../web/kart/drivers.js';
import { KARTS } from '../web/kart/karts.js';

const fake = () => { const got = []; return { got, send: (m) => got.push(m), last: () => got.at(-1) }; };

test('a phone joins a room by code and only talks to its own screen', () => {
  const rooms = createRooms(), screen = fake(), a = fake(), b = fake(), other = fake();
  rooms.handle(screen, { t: 'host' }); const code = screen.last().code;
  assert.match(code, /^[A-Z]{4}$/);
  rooms.handle(a, { t: 'join', code: code.toLowerCase() }); rooms.handle(b, { t: 'join', code }); rooms.handle(other, { t: 'host' });
  assert.equal(a.last().t, 'joined'); assert.notEqual(a.got[0].id, b.got[0].id);
  rooms.handle(a, { t: 'msg', d: 'hi', to: b.got[0].id });
  assert.deepEqual(screen.last(), { t: 'msg', from: a.got[0].id, d: 'hi' });
  assert.equal(b.got.length, 1, 'phones cannot message each other');
  rooms.handle(screen, { t: 'msg', d: 'one', to: b.got[0].id }); assert.equal(b.last().d, 'one'); assert.equal(a.got.length, 1);
  rooms.handle(screen, { t: 'msg', d: 'all' }); assert.equal(a.last().d, 'all'); assert.equal(b.last().d, 'all');
  rooms.leave(a); assert.deepEqual(screen.last(), { t: 'left', id: a.got[0].id });
  rooms.leave(screen); assert.equal(b.last().t, 'closed');
});

test('a relay that serves one code takes one screen', () => {
  const rooms = createRooms(Math.random, 'ABCD'), screen = fake(), second = fake();
  rooms.handle(screen, { t: 'host' }); assert.deepEqual(screen.last(), { t: 'hosted', code: 'ABCD' });
  rooms.handle(second, { t: 'host' }); assert.deepEqual(second.last(), { t: 'error', why: 'taken' });
  rooms.leave(screen); rooms.handle(second, { t: 'host' }); assert.equal(second.last().t, 'hosted');
});

test('a wrong code and a full room are refused', () => {
  const rooms = createRooms(), screen = fake(), stranger = fake();
  rooms.handle(stranger, { t: 'join', code: 'ZZZZ' }); assert.deepEqual(stranger.last(), { t: 'error', why: 'nocode' });
  rooms.handle(screen, { t: 'host' }); const { code } = screen.last();
  for (let i = 0; i < 8; i++) rooms.handle(fake(), { t: 'join', code });
  const late = fake(); rooms.handle(late, { t: 'join', code }); assert.deepEqual(late.last(), { t: 'error', why: 'full' });
});

test('the server serves the game and relays over WebSocket, and nothing outside web/', async () => {
  const s = await startServer({ port: 0, host: '127.0.0.1' }), base = `127.0.0.1:${s.port}`;
  try {
    assert.equal((await (await fetch(`http://${base}/api/info`)).json()).multiplayer, true);
    for (const page of ['/', '/stik.html', '/js/party.js']) assert.equal((await fetch(`http://${base}${page}`)).status, 200, page);
    for (const bad of ['/..%2fpackage.json', '/%2e%2e/package.json', '/..%2fserver/server.js']) assert.ok((await fetch(`http://${base}${bad}`)).status >= 400, bad);
    const open = async () => { const ws = new WebSocket(`ws://${base}/ws`), queue = [], waiting = []; ws.on('message', (d) => { const m = JSON.parse(d); (waiting.shift() || ((x) => queue.push(x)))(m); }); await new Promise((r) => ws.once('open', r)); return { send: (m) => ws.send(JSON.stringify(m)), next: () => (queue.length ? Promise.resolve(queue.shift()) : new Promise((r) => waiting.push(r))), close: () => ws.close() }; };
    const screen = await open(), phone = await open();
    screen.send({ t: 'host' }); const { code } = await screen.next();
    phone.send({ t: 'join', code }); assert.equal((await phone.next()).t, 'joined'); assert.equal((await screen.next()).t, 'peer');
    const odd = await open(); odd.send({ t: 'join', code: { toString: 1 } }); assert.equal((await odd.next()).why, 'nocode'); odd.close();
    phone.send({ t: 'msg', d: { k: 'hello' } }); assert.deepEqual((await screen.next()).d, { k: 'hello' });
    screen.close(); assert.equal((await phone.next()).t, 'closed'); phone.close();
  } finally { await s.close(); }
});

test('a race sent as a snapshot carries on the same on the other device', () => {
  const field = ['nara', 'bimo', 'kelip'].map((id) => ({ id, kart: 'kancil', bot: false }));
  const drive = (race) => field.map((_, i) => ({ ...NO_INPUT, gas: true, steer: Math.sin(race.time + i) * 0.5, drift: (race.time | 0) % 4 === i }));
  const a = createRace(track, field, { seed: 4 }), b = createRace(track, field, { seed: 4 });
  for (let i = 0; i < 12 / STEP; i++) { stepRace(a, drive(a)); a.events.length = 0; }
  restore(b, JSON.parse(JSON.stringify(snapshot(a))));
  for (let i = 0; i < 1 / STEP; i++) { stepRace(a, drive(a)); stepRace(b, drive(b)); }
  a.racers.forEach((r, i) => { assert.ok(Math.abs(r.s - b.racers[i].s) < 0.05, `s ${r.s} ${b.racers[i].s}`); assert.ok(Math.abs(r.x - b.racers[i].x) < 0.05); });
});

test('the names shown on phones match the models', () => {
  assert.deepEqual(DRIVER_LIST, DRIVERS.map(({ id, name, color }) => ({ id, name, color })));
  assert.deepEqual(KART_LIST, KARTS.map(({ id, name }) => ({ id, name })));
});
