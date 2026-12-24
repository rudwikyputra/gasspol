// Playing together. The screen that opens a room is the host: it runs the race. Others either
// send it button presses from their phone ("stik"), or also draw the race on their own device ("each").
import { connect } from './net.js';
import { DRIVER_LIST } from './roster.js';
import { stepRace, snapshot, restore, NO_INPUT } from './sim.js';

export const HUMANS = { stik: 4, each: 6 };
const clean = (name, fallback) => (typeof name === 'string' ? name : '').replace(/[\u0000-\u001f<>]/g, '').trim().slice(0, 14) || fallback;
const num = (v) => (Number.isFinite(v) ? Math.max(-1, Math.min(1, v)) : 0);
const wire = (i) => ({ s: Math.round(i.steer * 100) / 100, g: +i.gas, b: +i.brake, d: +i.drift });
const unwire = (m) => ({ steer: num(m.s), gas: !!m.g, brake: !!m.b, drift: !!m.d, turbo: false, item: false });

/* ---------- the screen ---------- */
export async function createHost({ onChange, onClosed, pick }) {
  const players = new Map(); let link, code = null, mode = 'stik', racing = false, events = [], gone = [], tick = 0, resolveCode;
  const got = new Promise((r) => { resolveCode = r; });
  const taken = (except) => { const t = new Set(); for (const p of players.values()) if (p !== except) t.add(p.driver); if (mode === 'each') t.add(pick().driver); return t; };
  const freeDriver = (want, p) => { const t = taken(p); if (DRIVER_LIST.some((d) => d.id === want) && !t.has(want)) return want; return DRIVER_LIST.find((d) => !t.has(d.id))?.id; };
  const list = () => [...players.values()].map(({ id, name, driver, kart }) => ({ id, name, driver, kart }));
  function announce() {
    for (const p of players.values()) link.send({ k: 'lobby', mode, you: { name: p.name, driver: p.driver, kart: p.kart }, players: list(), racing }, p.id);
    onChange();
  }
  function hear(id, d) {
    if (!d || typeof d !== 'object') return;
    let p = players.get(id);
    if (d.k === 'hello') {
      if (p) return;
      if (players.size >= HUMANS[mode] - (mode === 'each' ? 1 : 0)) return link.send({ k: 'full' }, id);
      p = { id, name: clean(d.name, `Pemain ${id}`), kart: pick().karts.includes(d.kart) ? d.kart : 'kancil', driver: null, queue: [], last: NO_INPUT, tc: 0, ic: 0, seenT: 0, seenI: 0, ack: 0, idle: 0, index: -1 };
      p.driver = freeDriver(d.driver, p); players.set(id, p); return announce();
    }
    if (!p) return;
    if (d.k === 'pick' && !racing) { p.driver = freeDriver(d.driver, p); if (pick().karts.includes(d.kart)) p.kart = d.kart; announce(); }
    else if (d.k === 'in') {
      const input = unwire(d); p.tc = d.tc | 0; p.ic = d.ic | 0; p.idle = 0;
      if (mode === 'each') { p.queue.push({ q: d.q | 0, input, tc: p.tc, ic: p.ic }); if (p.queue.length > 10) p.queue.splice(0, p.queue.length - 4); } else p.last = input;
    }
  }
  link = await connect((m) => {
    if (m.t === 'hosted') { code = m.code; resolveCode(); }
    else if (m.t === 'msg') hear(m.from, m.d);
    else if (m.t === 'left') { const p = players.get(m.id); if (!p) return; players.delete(m.id); if (racing && p.index >= 0) gone.push(p.index); announce(); }
  }, onClosed);
  link.host(); await got;

  /* one step's worth of buttons for each remote racer */
  function inputsFor(race, out) {
    for (const i of gone.splice(0)) if (race.racers[i]) race.racers[i].bot = true; // the computer takes over an empty seat
    for (const p of players.values()) {
      if (p.index < 0) continue;
      if (++p.idle > 60) { p.last = NO_INPUT; p.queue.length = 0; } // a second of silence: let go of the buttons
      let input, tc = p.tc, ic = p.ic;
      if (mode === 'each') { const next = p.queue.shift(); if (next) { p.last = next.input; p.ack = next.q; tc = next.tc; ic = next.ic; } else { tc = p.seenT; ic = p.seenI; } input = { ...p.last }; }
      else input = { ...p.last, gas: p.last.gas || p.last.drift }; // same as on the game screen: DRIFT keeps the gas on
      input.turbo = tc !== p.seenT; input.item = ic !== p.seenI; p.seenT = tc; p.seenI = ic;
      out[p.index] = input;
    }
    return out;
  }
  return {
    role: 'host', code, players,
    get mode() { return mode; }, set mode(v) { if (racing || !HUMANS[v]) return; mode = v; const max = HUMANS[v] - (v === 'each' ? 1 : 0); for (const p of [...players.values()].slice(max)) { link.send({ k: 'full' }, p.id); players.delete(p.id); } for (const p of players.values()) p.driver = freeDriver(p.driver, p); announce(); },
    refresh() { if (racing) return; for (const p of players.values()) p.driver = freeDriver(p.driver, p); announce(); },
    /** grid order: bots in front, people at the back. views = the racers this screen follows. */
    begin(difficulty, seed) {
      const me = pick(), humans = [...players.values()];
      const used = new Set(humans.map((p) => p.driver)); if (mode === 'each') used.add(me.driver);
      const people = (mode === 'each' ? [{ id: me.driver, kart: me.kart, bot: false, name: me.name }] : []).concat(humans.map((p) => ({ id: p.driver, kart: p.kart, bot: false, name: p.name })));
      const bots = DRIVER_LIST.filter((d) => !used.has(d.id)).slice(0, 6 - people.length).map((d) => ({ id: d.id, kart: me.kartOf(d.id), bot: true }));
      const field = [...bots, ...people], first = bots.length, offset = mode === 'each' ? 1 : 0;
      humans.forEach((p, i) => { p.index = first + offset + i; p.queue = []; p.last = NO_INPUT; p.ack = 0; p.idle = 0; p.seenT = p.tc; p.seenI = p.ic; });
      racing = true; events = []; gone = []; tick = 0;
      if (mode === 'each') for (const p of humans) link.send({ k: 'start', field, difficulty, seed, you: p.index }, p.id);
      else link.send({ k: 'go' });
      return { field, views: mode === 'each' ? [first] : humans.map((p) => p.index) };
    },
    inputsFor,
    collect(list) { if (racing) events.push(...list); },
    /** after every step: tell the others what happened */
    after(race, inputs) {
      tick++;
      if (mode === 'each') {
        if (tick % 3) return;
        const held = {}; for (const i in inputs) held[i] = wire(inputs[i]);
        const ack = {}; for (const p of players.values()) ack[p.index] = p.ack;
        link.send({ k: 'snap', snap: snapshot(race), held, ack, ev: events.splice(0) });
      } else if (tick % 6 === 0) {
        for (const p of players.values()) { const r = race.racers[p.index]; if (r) link.send({ k: 'hud', place: r.place, of: race.racers.length, lap: r.lap, laps: race.laps, item: r.item, drift: r.drift, charge: Math.round(r.charge * 100) / 100, ready: !r.missed && r.chain < 3, spin: r.spin > 0, done: r.finished !== null, time: Math.round(race.time * 10) / 10 }, p.id); }
        events.length = 0;
      }
    },
    pause(v) { link.send({ k: 'pause', v }); },
    stop() { racing = false; for (const p of players.values()) p.index = -1; link.send({ k: 'wait' }); announce(); },
    close() { link.close(); },
    name: (index) => { for (const p of players.values()) if (p.index === index) return p.name; return null; },
  };
}

/* ---------- a friend's own device in "each" mode ---------- */
export async function createGuest(code, hello, { onLobby, onStart, onPause, onWait, onError }) {
  let link, pending = null, me = -1, seq = 0, tc = 0, ic = 0, history = [], held = {}, events = [];
  link = await connect((m) => {
    if (m.t === 'joined') link.send({ k: 'hello', ...hello });
    else if (m.t === 'error') onError(m.why);
    else if (m.t === 'closed') onError('closed');
    else if (m.t === 'msg' && m.d) {
      const d = m.d;
      if (d.k === 'lobby') { if (d.mode !== 'each') return onError('stik'); onLobby(d); }
      else if (d.k === 'start') { me = d.you; seq = 0; history = []; pending = null; held = {}; events = []; onStart(d); }
      else if (d.k === 'snap') { events.push(...d.ev); pending = d; }
      else if (d.k === 'pause') onPause(d.v);
      else if (d.k === 'wait') { pending = null; onWait(); }
      else if (d.k === 'full') onError('full');
    }
  }, () => onError('closed'));
  link.join(code);
  const extrapolate = () => { const out = {}; for (const i in held) if (+i !== me) out[i] = unwire(held[i]); return out; };
  return {
    role: 'guest',
    get me() { return me; },
    pick(driver, kart) { link.send({ k: 'pick', driver, kart }); },
    /** buttons for this step: remembered until the screen confirms it has seen them, and sent to it */
    input(input) {
      if (input.turbo) tc++; if (input.item) ic++;
      history.push({ q: ++seq, input: { ...input, item: false } }); if (history.length > 90) history.shift();
      link.send({ k: 'in', q: seq, ...wire(input), tc, ic });
      return { ...extrapolate(), [me]: { ...input, item: false } };
    },
    /** take the latest word from the screen, then redo the steps it has not seen yet */
    sync(race) {
      if (!pending) return null;
      const { snap, ack } = pending; held = pending.held; pending = null;
      restore(race, snap);
      history = history.filter((h) => h.q > ack[me]);
      const item = race.racers[me].item;
      for (const h of history) { stepRace(race, { ...extrapolate(), [me]: h.input }); race.events.length = 0; }
      race.racers[me].item = item;
      return events.splice(0);
    },
    close() { link.close(); },
  };
}
