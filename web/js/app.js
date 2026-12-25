// Screens, controls and the game loop. Garage (pick a driver and kart) -> race -> results.
import * as THREE from 'three';
import { Stage, DRIVERS, KARTS } from '../kart/stage.js';
import { unpack, canUnpack } from '../kart/baked.js';
import { createRace, stepRace, results, progress, STEP, LAPS, KART_STATS } from './sim.js';
import { TRACKS, trackById } from './tracks/index.js';
import * as audio from './audio.js';
import { songFor } from './songs.js';
import { touchPads, keepLandscape, goLandscape, local } from './controls.js';
import { available } from './net.js';
import { ITEM_NAMES } from './roster.js';
import { createHost, createGuest } from './party.js';
import qrcode from '../lib/qrcode.js';
import { ALL_KARTS } from '../kart/karts-special.js';
import { createProgress } from './adventure/progress.js';
import { CHAPTERS, LEVELS } from './adventure/chapters.js';
import { judge, hudFor } from './adventure/goals.js';
import { createAdventureUI } from './adventure/ui.js';
import { createShopUI } from './adventure/shop-ui.js';
import { createAccount, accountBase } from './akun.js';
import { RELAY } from './config.js';
import { setSore, speedo } from './hud-sore.js';

const $ = (id) => document.getElementById(id);
const coarse = matchMedia('(pointer: coarse)').matches, still = matchMedia('(prefers-reduced-motion: reduce)').matches;
const NAME = Object.fromEntries([...DRIVERS, ...ALL_KARTS].map((x) => [x.id, x.name]));
const ABOUT = {
  nara: 'Montir termuda di garasi ini.', bimo: 'Badak jawa yang paling kalem, sampai ada yang nyenggol.', kelip: 'Tarsius yang jarang tidur.', rangga: 'Rangkong yang sayang banget sama jaketnya.', baut: 'Robot rakitan dari penanak nasi dan TV bekas.', guri: 'Gurita dengan delapan lengan buat satu setir.', komo: 'Komodo yang gigit garis finis duluan.', uta: 'Orangutan santai, tangannya panjang, remnya jarang.',
};
const COLOR = Object.fromEntries(DRIVERS.map((d) => [d.id, d.color]));
let ITEM = {}, track = null; // the chosen track, and what its items are called
function useTrack(id) { track = trackById(id); ITEM = { turbo: ['Turbo', '»'], joss: ITEM_NAMES.joss, ...track.items }; $('race').setAttribute('aria-label', 'Balapan kart di ' + track.name); setSore(track.look === 'sore'); }

/* ---------- saved choices ---------- */
const store = {
  get(k, d) { try { return JSON.parse(localStorage.getItem('kart-es:' + k)) ?? d; } catch { return d; } },
  set(k, v) { try { localStorage.setItem('kart-es:' + k, JSON.stringify(v)); } catch { /* private mode */ } },
};
const pickFrom = (v, list, d) => (list.includes(v) ? v : d);
let account = null; // optional login (akun.js); every change to the progress is offered to it
const career = createProgress({ get: store.get, set: (k, v) => { store.set(k, v); account?.changed(); } });
const state = { driver: 'nara', kart: 'kancil', diff: 'normal', track: TRACKS[0].id, gfx: 'auto', sound: true, music: true, fps: true };
function restore(saved) {
  Object.assign(state, store.get('pilihan', {}), saved || {});
  state.driver = pickFrom(state.driver, DRIVERS.map((d) => d.id), 'nara'); state.kart = pickFrom(state.kart, ALL_KARTS.map((k) => k.id), 'kancil');
  if (!joining) { if (!career.driverUnlocked(state.driver)) state.driver = 'nara'; if (career.kartState(state.kart) !== 'owned') state.kart = 'kancil'; } // friends joining keep their pick
  if (!joining && !career.trackUnlocked(trackById(state.track).id)) state.track = TRACKS[0].id;
  state.diff = pickFrom(state.diff, ['santai', 'normal', 'ngebut'], 'normal'); state.gfx = pickFrom(state.gfx, ['auto', 'ringan', 'tinggi'], 'auto');
  state.track = trackById(state.track).id;
}
const save = () => store.set('pilihan', { ...state });

let screen = 'load'; // load | garage | adventure | building | race
let frameId = 0;
const run = (loop) => { cancelAnimationFrame(frameId); frameId = requestAnimationFrame(loop); }; // only ever one loop
function fail(msg) { screen = 'error'; audio.song(null); audio.motor(0, false, false, false); $('load').hidden = false; $('load').classList.add('stop'); $('msg').textContent = msg; }
const loading = (p, text) => { $('bar').style.width = Math.round(p * 100) + '%'; if (text) $('msg').textContent = text; };

/* ---------- garage ---------- */
let stage, garageRenderer, last = 0, frames = 0, pr = 1, slow = 0;
const ready = new Set();
// a tile looks dimmed until its 3D model is in and it can be picked
const lit = (id) => { ready.add(id); $('pic-' + id)?.parentElement.classList.add('on'); };
async function loadModel(id) {
  if (!canUnpack()) return null;
  try { const res = await fetch('kart/baked/' + id + '.json'); if (!res.ok) throw Error(res.status); const file = await res.json(); return { file, geo: await unpack(file) }; } catch { return null; } // the stage sculpts it live instead
}
async function startGarage() {
  const canvas = $('garage');
  try { garageRenderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' }); } catch { return fail('Browser ini belum bisa menampilkan 3D. Coba buka di Chrome terbaru, atau nyalakan akselerasi grafis.'); }
  pr = Math.min(devicePixelRatio || 1, coarse ? 1.5 : 1.75); if (state.gfx === 'ringan' || softwareGL(garageRenderer)) pr = Math.min(pr, 1);
  garageRenderer.setPixelRatio(pr);
  canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); fail('Grafiknya berhenti. Muat ulang halaman ini.'); });
  loading(0.15, 'Buka pintu garasi');
  const [props, dg, kg] = await Promise.all([loadModel('garasi'), loadModel(state.driver), loadModel(state.kart)]);
  loading(0.8, 'Nyalain lampu');
  try { await Promise.race([document.fonts.load('40px "Lilita One"'), new Promise((r) => setTimeout(r, 1500))]); } catch { /* fallback lettering */ }
  await new Promise((r) => setTimeout(r, 30));
  const quality = state.gfx === 'ringan' || softwareGL(garageRenderer) ? 0 : coarse ? 1 : 2;
  stage = new Stage({ renderer: garageRenderer, still, quality, props, makeCanvas: (w, h) => Object.assign(document.createElement('canvas'), { width: w, height: h }) });
  if (dg) stage.give(state.driver, dg.geo); if (kg) stage.give(state.kart, kg.geo); lit(state.driver); lit(state.kart);
  screen = 'garage'; $('select').hidden = false; sizeGarage();
  stage.setKart(state.kart, true); stage.view = 'badan'; stage.setDriver(state.driver, true); stage.setView('badan'); stage.setLook(career.look(state.driver, state.kart)); for (let i = 0; i < 30; i++) stage.frame(0.05);
  showPick(); showSound(); $('load').hidden = true; last = performance.now(); run(garageLoop);
  for (const { id } of [...DRIVERS, ...rowKarts()]) {
    if (ready.has(id)) continue;
    await ensureModel(id); await new Promise((r) => setTimeout(r, 60));
  }
}
async function ensureModel(id) {
  if (ready.has(id)) return;
  const g = await loadModel(id); if (g && !ready.has(id)) stage.give(id, g.geo); lit(id);
}
function sizeGarage() {
  if (!stage) return; const ui = $('select'), w = ui.clientWidth, h = ui.clientHeight; if (!w || !h) return;
  if (shop.open) { const panel = document.querySelector('.shop-panel')?.offsetWidth || w * 0.45; stage.resize(w, h); stage.frameArea(-Math.min(panel, w * 0.7) / 2 / w, 0, Math.max(0.45, (w - panel) / w)); return; }
  const wide = w > 860, d = $('dock').offsetHeight - (wide ? 40 : 24), t = $('top').offsetHeight;
  stage.resize(w, h); stage.frameArea(wide ? 0.06 : 0, -(d - t * 0.7) / 2 / h, Math.max(0.3, (h - d - t * 0.7) / h) * 0.97);
}
function garageLoop(t) {
  if (screen !== 'garage') return;
  frameId = requestAnimationFrame(garageLoop); const dt = Math.min((t - last) / 1000, 0.1); last = t;
  stage.frame(dt); stage.render(); frames++;
  if (frames > 40 && ready.size >= 10) { slow = slow * 0.95 + dt * 0.05; if (slow > 0.034 && pr > 0.75) { slow = 0; pr = Math.max(0.75, pr * 0.8); garageRenderer.setPixelRatio(pr); sizeGarage(); stage.render(); } } // keep the garage smooth too
}
function showPick() {
  const D = DRIVERS.find((d) => d.id === state.driver), K = together() ? KART_STATS[state.kart] : career.statsFor(state.kart);
  const lock = together() ? '' : lockedWhy();
  $('name').textContent = D.name; $('desc').textContent = ABOUT[D.id]; $('kname').textContent = NAME[state.kart];
  // the reason floats above the dock, so nothing else moves when it shows
  $('lockmsg').textContent = lock; $('lockmsg').hidden = !lock;
  if (!joining) { $('go').textContent = lock ? 'Terkunci' : 'Balapan!'; $('go').disabled = !!lock; }
  $('advbtn').hidden = together(); // the story is played alone: close the room first
  $('purse').textContent = `★ ${career.totalStars()} · ${career.coins()} koin`;
  for (const b of document.querySelectorAll('#drivers [data-driver]')) b.classList.toggle('locked', !together() && !career.driverUnlocked(b.dataset.driver));
  for (const b of document.querySelectorAll('#karts [data-kart]')) b.classList.toggle('locked', !together() && career.kartState(b.dataset.kart) !== 'owned');
  const bar = (id, v, lo, hi) => { $(id).style.width = Math.round(Math.max(8, Math.min(100, 25 + (75 * (v - lo)) / (hi - lo)))) + '%'; };
  bar('s-top', K.top, 25.6, 27.4); bar('s-acc', K.accel, 1.2, 2.1); bar('s-turn', K.turn, 1.6, 1.85);
  for (const b of document.querySelectorAll('[data-driver]')) b.setAttribute('aria-pressed', b.dataset.driver === state.driver);
  for (const b of document.querySelectorAll('[data-kart]')) b.setAttribute('aria-pressed', b.dataset.kart === state.kart);
  for (const b of document.querySelectorAll('[data-diff]')) b.setAttribute('aria-pressed', b.dataset.diff === state.diff);
  for (const b of document.querySelectorAll('[data-gfx]')) b.setAttribute('aria-pressed', b.dataset.gfx === state.gfx);
  for (const b of document.querySelectorAll('[data-track]')) { b.setAttribute('aria-pressed', b.dataset.track === state.track); b.classList.toggle('locked', !together() && !career.trackUnlocked(b.dataset.track)); }
  $('trackpic').src = `img/track/${state.track}.webp`; $('trackname').textContent = trackById(state.track).name;
}
function choose(key, v) {
  if (guest()) return;
  if ((key === 'driver' || key === 'kart') && !ready.has(v)) return;
  state[key] = v; save(); if (key === 'track') useTrack(v);
  if (stage && key === 'driver') { stage.setDriver(v); if (stage.view === 'kart') stage.setView('badan'); }
  if (stage && key === 'kart') { stage.setKart(v); stage.setView('kart'); }
  if (stage && (key === 'driver' || key === 'kart')) stage.setLook(together() ? {} : career.look(state.driver, state.kart));
  showPick();
}
/* Friends playing together get everyone and standard karts; alone, only what has been earned. */
const together = () => !!joining || hosting();
function lockedWhy() {
  if (!career.driverUnlocked(state.driver)) return `${NAME[state.driver]} masih terkunci: lanjut cerita atau beli di Toko`;
  const k = career.kartState(state.kart); if (k !== 'owned') return `${NAME[state.kart]} ${k === 'buyable' ? 'bisa dibeli di Toko' : 'terkunci, kumpulkan bintang dulu'}`;
  if (!career.trackUnlocked(state.track)) return `${trackById(state.track).name} masih terkunci: lanjut cerita atau beli di Toko`;
  return '';
}

/* ---------- race ---------- */
let renderer, world, building, race, me = 3, views = [3], prev = [], view = [], slip = [], acc = 0, paused = false, field = [];
let party = null, server = null, start = null, seedNow = 1, diffNow = 'normal', endAt = null;
const joining = new URLSearchParams(location.search).get('join'), via = new URLSearchParams(location.search).get('via'), split = () => views.length > 1;
const hosting = () => party?.role === 'host', guest = () => party?.role === 'guest';
const ring = { sum: 0, n: 0, rest: 2, good: 0, ceil: 5, done: false };
let lapStart = 0, lapNow = 1, bestLap = null, shownResult = false, fpsSum = 0, fpsN = 0, hudTick = 0, noteT = 0;

function softwareGL(r) {
  const gl = r.getContext(), ext = gl.getExtension('WEBGL_debug_renderer_info');
  return /swiftshader|llvmpipe|software|basic render/i.test(String(gl.getParameter(ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER)));
}
const RANGE = { auto: [0, 5], ringan: [0, 2], tinggi: [4, 5] }; // detail levels each choice may use

async function buildWorld() {
  if (!renderer) {
    const canvas = $('race');
    renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); fail('Grafiknya berhenti. Muat ulang halaman ini.'); });
  }
  const { createWorld } = await import('./world.js');
  const weak = (navigator.hardwareConcurrency || 4) <= 2 || state.gfx === 'ringan' || softwareGL(renderer);
  const q = weak ? 'low' : coarse || Math.min($('app').clientWidth, $('app').clientHeight) < 500 ? 'mid' : 'high';
  world = await createWorld(renderer, q, track, loading);
}
/* The 3D world is built for one track; picking another one frees it and builds anew on the same canvas. */
let built = null;
async function loadTrack(id) {
  useTrack(id);
  if (built !== track.id) {
    built = track.id; const old = building;
    building = (async () => { await old?.catch(() => {}); world?.dispose(); world = null; await buildWorld(); })();
    drawMapBase();
  }
  await building;
}

async function startRace() {
  if (screen !== 'garage' && screen !== 'race') return;
  if (guest() && !start) return;
  if (!level && !together() && lockedWhy()) return;
  if (hosting() && party.mode === 'stik' && !party.players.size) { party.stop(); return openLobby(); }
  audio.unlock(); audio.song(null); goLandscape();
  screen = 'building'; $('result').hidden = $('pause').hidden = $('lobby').hidden = $('wait').hidden = true; $('select').hidden = true;
  $('load').hidden = false; loading(0.02, 'Menyiapkan lintasan');
  try {
    await loadTrack(guest() ? start.track : level ? level.track : state.track);
    if (guest()) { ({ field, seed: seedNow, difficulty: diffNow } = start); views = [start.you]; }
    else if (hosting()) { seedNow = (Math.random() * 1e9) | 0; diffNow = state.diff; ({ field, views } = party.begin(diffNow, seedNow)); }
    else if (level) {
      seedNow = (Math.random() * 1e9) | 0; diffNow = level.difficulty;
      const rivals = level.rivals.map((r) => ({ ...r, bot: true })), at = Math.min(3, rivals.length);
      const hero = { id: level.driver, kart: level.kart, bot: false, stats: career.statsFor(level.kart), look: career.look(level.driver, level.kart) };
      field = [...rivals.slice(0, at), hero, ...rivals.slice(at)]; views = [at];
    } else {
      seedNow = (Math.random() * 1e9) | 0; diffNow = state.diff;
      // six on the grid: five of the others, a different five each time
      const rest = DRIVERS.filter((d) => d.id !== state.driver), from = seedNow % rest.length;
      const others = [...rest.slice(from), ...rest.slice(0, from)].slice(0, 5).map((d) => ({ id: d.id, kart: d.kart, bot: true }));
      const hero = { id: state.driver, kart: state.kart, bot: false, stats: career.statsFor(state.kart), look: career.look(state.driver, state.kart) };
      field = [...others.slice(0, 3), hero, ...others.slice(3)]; views = [3];
    }
    me = views[0];
    await world.setField(field, views, loading);
    $('hud').hidden = false; newRace(); fit(); buildSplit();
    loading(0.97, 'Menghangatkan mesin');
    world.step(race, view, STEP); await world.warm(); tune();
  } catch (e) { console.error(e); building = null; built = null; return fail('Balapannya gagal dimuat. Cek koneksi, lalu muat ulang halaman ini.'); }
  $('load').hidden = true; screen = 'race'; last = performance.now(); $('race').focus(); run(raceLoop);
}

/* What the picture needs of a racer; kept from step to step so frames can fall between two of them. */
const spot = (r) => ({ s: r.s, x: r.x, psi: r.psi, yaw: r.yaw, cut: r.cut, cd: r.cd });

function newRace() {
  race = createRace(track.rules, field, level ? { difficulty: diffNow, seed: seedNow, laps: level.laps, items: level.items, mode: { kind: level.kind, goal: level.goal } } : { difficulty: diffNow, seed: seedNow });
  verdict = reward = null; resultAt = 0; freeWon = 0; adv.setHud(null); $('rank').classList.toggle('solo', race.racers.length < 2);
  $('item').hidden = $('t-item').hidden = !race.boxes.length;
  prev = race.racers.map(spot); view = prev.map((p) => ({ ...p })); slip = prev.map(() => ({ s: 0, x: 0, psi: 0 }));
  acc = 0; paused = false; endAt = null; lapStart = 0; lapNow = 1; bestLap = level ? null : store.get(lapKey(), null); shownResult = false; noteT = 0;
  Object.assign(ring, { sum: 0, n: 0, rest: 3, good: 0 }); release(); audio.song(null); cue.place = 0; cue.ready = false;
  $('note').textContent = ''; $('result').hidden = $('pause').hidden = true; setItem(null); world.reset();
}

/* Pick a detail step by timing real frames; during the race keep watching and move down (or back up). */
function tune() {
  const gl = renderer.getContext(), one = new Uint8Array(4);
  const cost = () => { let t = 0; for (let i = 0; i < 4; i++) { if (i === 1) t = performance.now(); world.step(race, view, STEP); world.draw(); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, one); } return (performance.now() - t) / 3; };
  const [low, high] = range(); ring.ceil = coarse && state.gfx === 'auto' ? Math.min(3, high) : high; ring.done = false;
  if (softwareGL(renderer)) { world.setLevel(0); ring.ceil = 0; ring.done = true; note('Browser ini jalan tanpa akselerasi grafis, jadi gambarnya dibuat paling ringan.', 6); }
  else {
    const kept = store.get('detail-' + state.gfx, null), start = Number.isInteger(kept) ? kept : coarse ? Math.min(high, 2) : Math.min(high, 4);
    world.setLevel(Math.max(low, start)); let ms = cost();
    while (ms > 14 && world.level > low) { world.setLevel(world.level - (ms > 30 && world.level - 2 >= low ? 2 : 1)); ms = cost(); }
    if (ms < 6 && !coarse && !Number.isInteger(kept) && world.level === 4 && high === 5) { world.setLevel(5); if (cost() > 10) world.setLevel(4); }
  }
  world.reset();
}
// several pictures at once are only affordable with the light look
const range = () => { const [low, high] = RANGE[state.gfx]; return split() ? [Math.min(low, 2), Math.min(high, 3)] : [low, high]; };
function watchFrames(raw) {
  if (ring.done || raw > 0.4) return; if (ring.rest > 0) { ring.rest -= raw; return; }
  ring.sum += raw; if (++ring.n < 40) return; const avg = (ring.sum / ring.n) * 1000; ring.sum = ring.n = 0;
  const [low] = range();
  if (avg > 21 && world.level > low) { ring.ceil = world.level - 1; world.setLevel(Math.max(low, world.level - (avg > 45 ? 2 : 1))); store.set('detail-' + state.gfx, world.level); ring.rest = 1.2; ring.good = 0; return; }
  if (avg < 17.5 && world.level < ring.ceil) { if (++ring.good >= 8) { world.setLevel(world.level + 1); ring.good = 0; ring.rest = 1.2; } } else ring.good = 0;
}

function fit() { if (world) { world.resize(Math.max(2, $('app').clientWidth), Math.max(2, $('app').clientHeight), devicePixelRatio || 1); placeSplit(); } }

/* ---------- controls ---------- */
const held = new Set(), pads = touchPads(), touch = pads.state;
let steer = 0, tapTurbo = false, tapItem = false, seenTurbo = 0, seenItem = 0;
function release() { held.clear(); pads.release(); steer = 0; tapTurbo = tapItem = false; seenTurbo = touch.turbo; seenItem = touch.item; }
const any = (...codes) => codes.some((c) => held.has(c));
function readInput(dt) {
  const keys = (any('ArrowRight', 'KeyD') ? 1 : 0) - (any('ArrowLeft', 'KeyA') ? 1 : 0), goal = keys || touch.steer;
  const rate = !keys && touch.steer ? 16 : goal === 0 || Math.sign(goal) !== Math.sign(steer) ? 12 : 7;
  steer += Math.max(-rate * dt, Math.min(rate * dt, goal - steer));
  const brake = any('ArrowDown', 'KeyS') || touch.brake;
  const gas = any('ArrowUp', 'KeyW') || touch.gas || touch.drift; // sliding the thumb onto DRIFT keeps the gas on
  const input = { steer, gas, brake, drift: any('Space', 'KeyZ', 'KeyJ') || touch.drift, turbo: tapTurbo || touch.turbo !== seenTurbo, item: tapItem || touch.item !== seenItem };
  tapTurbo = tapItem = false; seenTurbo = touch.turbo; seenItem = touch.item; return input;
}
const GAME_KEYS = ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'];
addEventListener('keydown', (e) => {
  if (e.ctrlKey || e.metaKey || e.altKey || e.target.tagName === 'INPUT') return;
  if (screen === 'race') {
    if (e.code === 'Escape' || e.code === 'KeyP') { e.preventDefault(); if (!e.repeat) setPause(!paused); return; }
    if (paused || !$('result').hidden) return;
    if (GAME_KEYS.includes(e.code)) e.preventDefault();
    if (!e.repeat) { if (['ShiftLeft', 'ShiftRight', 'KeyK'].includes(e.code)) tapTurbo = true; if (['KeyE', 'KeyX', 'KeyL', 'Enter'].includes(e.code)) { e.preventDefault(); tapItem = true; } }
    held.add(e.code);
  } else if (screen === 'garage' && !shop.open) {
    const D = DRIVERS.map((d) => d.id), K = rowKarts().map((k) => k.id), next = (l, id, n) => l[(l.indexOf(id) + n + l.length) % l.length];
    const f = { ArrowRight: () => choose('driver', next(D, state.driver, 1)), ArrowLeft: () => choose('driver', next(D, state.driver, -1)), ArrowDown: () => choose('kart', next(K, state.kart, 1)), ArrowUp: () => choose('kart', next(K, state.kart, -1)) }[e.code];
    if (f) { e.preventDefault(); f(); }
  }
});
addEventListener('keyup', (e) => held.delete(e.code));
addEventListener('blur', release);
document.addEventListener('visibilitychange', () => { if (document.hidden && screen === 'race' && !guest() && $('result').hidden) setPause(true); });

$('item').addEventListener('pointerdown', (e) => { e.preventDefault(); tapItem = true; });
$('hud').addEventListener('contextmenu', (e) => e.preventDefault());

/* ---------- on-screen information ---------- */
const clock = (t) => { const m = Math.floor(Math.max(0, t) / 60), s = Math.max(0, t) - m * 60; return `${m}:${s < 10 ? '0' : ''}${s.toFixed(2)}`; };
function note(text, seconds = 1.4, big = false) { const n = $('note'); n.textContent = text; n.classList.toggle('big', big); n.classList.toggle('long', text.length > 30); noteT = seconds; n.classList.remove('pop'); void n.offsetWidth; n.classList.add('pop'); }
function setItem(kind) { const b = $('item'); b.dataset.kind = kind || ''; $('item-icon').textContent = kind ? ITEM[kind][1] : ''; $('item-name').textContent = kind ? ITEM[kind][0] : 'Kosong'; b.setAttribute('aria-label', kind ? 'Pakai ' + ITEM[kind][0] : 'Belum ada item');
  const t = $('t-item'); t.dataset.kind = kind || ''; $('t-item-icon').textContent = kind ? ITEM[kind][1] : ''; $('t-item-name').textContent = kind ? ITEM[kind][0] : 'Kosong'; t.setAttribute('aria-label', b.getAttribute('aria-label'));
}
function react(e) {
  if (e.type === 'count') { note(String(e.n), 0.9, true); audio.sfx.count(); return; }
  if (e.type === 'go') { note('GAS!', 1, true); audio.sfx.go(); return; }
  // things that happen to someone else but are yours to hear about
  if (e.type === 'hit' && views.includes(e.from)) { audio.sfx.tag(); if (split()) tell(e.from, `Kena ${who(e.r)}!`); else if (e.from === me) note(`${who(e.r)} kena!`, 0.9); }
  if (e.type === 'knock' && !views.includes(e.r) && views.includes(e.other)) audio.sfx.knock();
  if (!views.includes(e.r)) { if (e.type === 'finish' && race.racers[me].finished === null) note(who(e.r) + ' sudah finis'); return; }
  const say = (text, big) => { if (split()) tell(e.r, text); else note(text, big ? 3 : 0.9, big); };
  if (e.type === 'start') { say('Start mantap!'); audio.sfx.boost(2); }
  else if (e.type === 'coin') audio.sfx.pickup();
  else if (e.type === 'spill') { say('Kuah tumpah!'); audio.sfx.bump(); world.bump(0.4, e.r); }
  else if (e.type === 'caught') { say('Kekejar lahar!', true); audio.sfx.hit(); }
  else if (e.type === 'ram') { say(`Kena! ${e.hits}/${level.goal.bumps}`); audio.sfx.smash(); world.bump(0.6, e.r); }
  else if (e.type === 'over') say(e.win ? 'Berhasil!' : 'Yah, gagal', true);
  else if (e.type === 'boost') { if (e.meter) say('BOOST!'); audio.sfx.boost(e.meter ? 3 : e.level); }
  else if (e.type === 'full') { if (!split()) say('Boost siap!'); }
  else if (e.type === 'pad') audio.sfx.boost(2);
  else if (e.type === 'pickup') { if (!split()) setItem(e.item); audio.sfx.pickup(); }
  else if (e.type === 'throw') audio.sfx.throw();
  else if (e.type === 'drop') audio.sfx.drop();
  else if (e.type === 'hit') { say(e.by === 'joss' ? 'Ketabrak Extrajoss!' : `Kena ${ITEM[e.by][0].toLowerCase()}!`); audio.sfx.hit(); world.bump(1, e.r); }
  else if (e.type === 'joss') { say('EXTRAJOSS!', true); audio.sfx.joss(); }
  else if (e.type === 'smash') { audio.sfx.smash(); world.bump(0.4, e.r); }
  else if (e.type === 'knock') { audio.sfx.knock(); world.bump(0.35, e.r); }
  else if (e.type === 'shortcut') { say('Jalan pintas!'); audio.sfx.shortcut(); }
  else if (e.type === 'bump') { audio.sfx.bump(); world.bump(Math.min(0.8, e.force), e.r); }
  else if (e.type === 'rough') { say(track.hazards.word); audio.sfx.bump(); world.bump(0.7, e.r); }
  else if (e.type === 'finish') { say('FINIS!', true); if (race.racers[e.r].place <= 3) audio.sfx.win(); else audio.sfx.finish(); if (e.r === me && !split()) release(); }
}
const lapKey = () => (track.id === 'beku' ? 'lap-terbaik' : 'lap-terbaik:' + track.id);
// a named bot (Si Helm Hitam) goes by that name alone, or it would give away who is under the helmet
const who = (i) => field[i].name ? (field[i].bot ? field[i].name : `${field[i].name} (${NAME[field[i].id]})`) : NAME[field[i].id];
const dot = (i) => (field[i]?.bot && field[i].name ? '#14161b' : COLOR[field[i].id]);

/* One small dashboard per player when the screen is shared. */
let panels = [];
function buildSplit() {
  $('hud').classList.toggle('split', split());
  $('hud').classList.toggle('pads', hosting() && party.mode === 'stik'); // the thumbs are on the phones
  panels = split() ? views.map((i) => { const d = document.createElement('div'); d.className = 'panel'; d.innerHTML = '<b class="p"></b><span class="n"></span><span class="l"></span><span class="it"></span><i class="m" hidden><i></i></i><em></em>'; d.querySelector('.n').textContent = who(i); d.style.setProperty('--who', dot(i)); return { i, d, t: 0 }; }) : [];
  $('split').replaceChildren(...panels.map((p) => p.d)); placeSplit();
}
function placeSplit() {
  if (!world || !panels.length) return;
  world.views().forEach((v, n) => { const d = panels[n]?.d; if (!d) return; Object.assign(d.style, { left: v.x + 'px', top: v.y + 'px', width: v.w + 'px', height: v.h + 'px' }); d.classList.toggle('r', v.x > 1); });
}
function tell(i, text) { const p = panels.find((x) => x.i === i); if (p) { p.d.querySelector('em').textContent = text; p.t = 1.4; } }
function splitHud(dt) {
  for (const p of panels) {
    const r = race.racers[p.i], $p = (s) => p.d.querySelector(s);
    if (p.t > 0 && (p.t -= dt) <= 0) $p('em').textContent = '';
    $p('.p').textContent = r.place; $p('.l').textContent = r.finished !== null ? 'Finis' : `Lap ${r.lap}/${race.laps}`; $p('.it').textContent = r.item ? `${ITEM[r.item][1]} ${ITEM[r.item][0]}` : '';
    const m = $p('.m'); m.hidden = r.finished !== null; if (!m.hidden) { m.firstChild.style.width = Math.round(r.power * 100) + '%'; m.dataset.state = r.power >= 1 ? 'ready' : 'fill'; }
  }
}

const mapBase = document.createElement('canvas'), mapCtx = $('map').getContext('2d');
let mapXY;
function drawMapBase() {
  const F = track.F, xs = F.map((f) => f.p.x), zs = F.map((f) => f.p.z), x0 = Math.min(...xs), x1 = Math.max(...xs), z0 = Math.min(...zs), z1 = Math.max(...zs), S = 240, k = (S - 24) / Math.max(x1 - x0, z1 - z0);
  mapXY = (x, z) => [S / 2 + (x - (x0 + x1) / 2) * k, S / 2 + (z - (z0 + z1) / 2) * k];
  mapBase.width = mapBase.height = $('map').width = $('map').height = S; const c = mapBase.getContext('2d'); c.lineJoin = c.lineCap = 'round';
  c.beginPath(); F.forEach((f, i) => { const [x, y] = mapXY(f.p.x, f.p.z); if (i) c.lineTo(x, y); else c.moveTo(x, y); }); c.closePath(); c.strokeStyle = '#041028d0'; c.lineWidth = 17; c.stroke(); c.strokeStyle = '#cfe8ff'; c.lineWidth = 8; c.stroke();
  c.setLineDash([2, 9]); c.strokeStyle = '#ffd23f'; c.lineWidth = 5; // shortcuts
  for (const cut of track.rules.cuts) { c.beginPath(); cut.F.forEach((f, i) => { const [x, y] = mapXY(f.p.x, f.p.z); if (i) c.lineTo(x, y); else c.moveTo(x, y); }); c.stroke(); }
  c.setLineDash([]);
  const a = F[Math.round((track.rules.start / track.rules.len) * F.length) % F.length], [sx, sy] = mapXY(a.p.x, a.p.z); c.fillStyle = '#ffb45e'; c.fillRect(sx - 3, sy - 11, 6, 22);
}
function drawMap() {
  mapCtx.clearRect(0, 0, 240, 240); mapCtx.drawImage(mapBase, 0, 0);
  for (const r of [...race.racers].sort((a, b) => (views.includes(a.index) ? 1 : 0) - (views.includes(b.index) ? 1 : 0))) {
    const F = track.F, len = track.rules.len, on = r.cut === null ? null : track.rules.cuts[r.cut].onTrack(r.cd, r.x, 0, {}), f = on || F[Math.floor((((r.s % len) + len) % len) / len * F.length) % F.length], side = on ? 0 : r.x, [x, y] = mapXY(f.p.x + f.r.x * side, f.p.z + f.r.z * side), mine = views.includes(r.index);
    mapCtx.beginPath(); mapCtx.arc(x, y, mine ? 10 : 7, 0, 7); mapCtx.fillStyle = dot(r.index); mapCtx.fill(); mapCtx.lineWidth = mine ? 4 : 2; mapCtx.strokeStyle = mine ? '#fff' : '#041028'; mapCtx.stroke();
  }
}
function hud(dt) {
  const r = race.racers[me];
  if (shownResult) return;
  if (noteT > 0) { noteT -= dt; if (noteT <= 0) $('note').textContent = ''; }
  if (split()) { splitHud(dt); $('time').textContent = clock(race.time); if (++hudTick % 4 === 0) drawMap(); return; }
  const bar = $('drift'), full = r.power >= 1; bar.hidden = r.finished !== null;
  $('charge').style.width = Math.round(r.power * 100) + '%';
  bar.dataset.state = full ? 'ready' : 'fill'; $('t-turbo').classList.toggle('full', full);
  $('boost-label').textContent = full ? (coarse ? 'BOOST SIAP, tekan!' : 'BOOST SIAP, tekan Shift!') : 'Drift buat ngisi boost';
  if (++hudTick % 4) return;
  if (level) adv.setHud(hudFor(race, me));
  speedo(r.v);
  $('place').textContent = r.place; $('of').textContent = '/' + race.racers.length;
  $('lap').textContent = `Lap ${r.lap}/${race.laps}`; $('time').textContent = clock(r.finished ?? race.time);
  $('best').textContent = bestLap ? 'Lap terbaik ' + clock(bestLap) : '';
  if (!r.item && $('item').dataset.kind) setItem(null);
  drawMap();
}
function lapWatch() {
  const r = race.racers[me]; if (race.time < 0 || split()) return;
  const done = Math.floor(progress(race, r) / track.rules.len);
  if (done >= lapNow && lapNow <= race.laps) {
    const t = race.time - lapStart; lapStart = race.time; lapNow++;
    if (!party && !level && (!bestLap || t < bestLap)) { bestLap = t; store.set(lapKey(), t); }
    if (lapNow <= race.laps) { note(lapNow === race.laps ? 'Lap terakhir!' : `Lap ${lapNow}`, 1.6, true); audio.sfx.lap(); }
  }
}
function showResult() {
  shownResult = true; audio.song('menu', 0.6); release(); $('drift').hidden = true; $('note').textContent = '';
  const list = results(race), place = list.findIndex((x) => x.index === me) + 1;
  const best = list.findIndex((x) => views.includes(x.index));
  $('r-title').textContent = split() ? (best ? `${who(list[best].index)} terdepan di antara kalian` : `${who(list[best].index)} juara 1!`) : place === 1 ? 'Juara 1!' : `Finis ke-${place}`;
  $('r-list').replaceChildren(...list.map((x, i) => { const li = document.createElement('li'); if (views.includes(x.index)) li.className = 'me'; for (const [cls, text] of [['n', i + 1], ['who', who(x.index) + (x.index === me && !split() ? ' (kamu)' : '')], ['t', x.done ? clock(x.time) : '~' + clock(x.time)]]) { const s = document.createElement('span'); s.className = cls; s.textContent = text; li.append(s); } return li; }));
  if (!party) freeWon = career.freeRace(place).coins;
  $('r-lap').textContent = guest() ? 'Tunggu layar utama mulai lagi.' : [freeWon ? `+${freeWon} koin` : '', bestLap && !party ? 'Lap terbaikmu di perangkat ini: ' + clock(bestLap) : ''].filter(Boolean).join(' · ');
  $('again').hidden = guest(); $('back2').textContent = guest() ? 'Keluar' : 'Ke garasi';
  $('result').hidden = false; (guest() ? $('back2') : $('again')).focus();
}
/* Show the table a little after the players here are done (a shared screen waits for everyone, within reason). */
function resultWhenDue() {
  if (shownResult) return;
  if (level) { if (verdict && race.time >= resultAt) finishLevel(); return; }
  const done = views.filter((i) => race.racers[i].finished !== null);
  if (!done.length) return;
  if (done.length === views.length) endAt ??= race.time + 3.2; else endAt ??= race.time + 20;
  if (done.length === views.length) endAt = Math.min(endAt, Math.max(...done.map((i) => race.racers[i].finished)) + 3.2);
  if (race.time >= endAt) showResult();
}

/* ---------- loop ---------- */
function setPause(v) {
  if (screen !== 'race' || (v && (!$('result').hidden || (level && shownResult)))) return;
  if (guest()) { $('pause').hidden = !v; release(); if (v) { showSettings(); $('restart').hidden = true; $('back').textContent = 'Keluar'; } return; } // the race goes on for the others
  if (paused === v) return;
  paused = v; $('pause').hidden = !v; release(); audio.motor(0, false, false, false); audio.hold(v); ring.rest = 1; party?.pause(v);
  if (v) { showSettings(); $('resume').focus(); } else { last = performance.now(); $('race').focus(); }
}
function advance(dt) {
  if (guest()) {
    const shown = view.map((v) => ({ ...v })), events = party.sync(race);
    if (events) {
      // the screen's word moved things a little; ease the picture there instead of jumping
      race.racers.forEach((r, i) => { const s = slip[i], p = prev[i], a = acc / STEP, hop = shown[i].cut !== r.cut; p.s = r.s - r.v * STEP; p.x = r.x; p.psi = r.psi; p.yaw = r.yaw; p.cut = r.cut; p.cd = r.cd - (r.cut === null ? 0 : r.v * STEP); s.s = shown[i].s - (p.s + (r.s - p.s) * a); s.x = hop ? 0 : shown[i].x - r.x; s.psi = hop ? 0 : shown[i].psi - r.psi; if (Math.abs(s.s) > 8) s.s = s.x = s.psi = 0; });
      for (const e of events) react(e); lapWatch();
    }
  }
  acc += dt;
  while (acc >= STEP) {
    race.racers.forEach((r, i) => Object.assign(prev[i], spot(r)));
    let inputs = {};
    if (guest()) inputs = party.input(readInput(STEP));
    else {
      if (!views.includes(me) || split() || (hosting() && party.mode === 'stik')) inputs = {};
      else if (race.racers[me].finished === null) inputs[me] = readInput(STEP);
      if (hosting()) party.inputsFor(race, inputs);
    }
    stepRace(race, inputs);
    if (!guest()) { party?.collect(race.events); for (const e of race.events) react(e); }
    race.events.length = 0; if (!guest()) lapWatch();
    if (hosting()) party.after(race, inputs);
    acc -= STEP;
  }
  const a = acc / STEP, fade = Math.exp(-dt * 10);
  race.racers.forEach((r, i) => {
    const p = prev[i], v = view[i], s = slip[i], hop = p.cut !== r.cut; // onto or off a shortcut: x and psi mean something else, so no blending
    s.s *= fade; s.x *= fade; s.psi *= fade; if (hop) s.x = s.psi = 0;
    v.cut = r.cut; v.cd = hop ? r.cd : p.cd + (r.cd - p.cd) * a;
    v.s = (hop ? r.s : p.s + (r.s - p.s) * a) + s.s; v.x = (hop ? r.x : p.x + (r.x - p.x) * a) + s.x; v.psi = (hop ? r.psi : p.psi + (r.psi - p.psi) * a) + s.psi;
    v.yaw = p.yaw + Math.atan2(Math.sin(r.yaw - p.yaw), Math.cos(r.yaw - p.yaw)) * a;
  });
}
function raceLoop(now) {
  if (screen !== 'race') return;
  frameId = requestAnimationFrame(raceLoop);
  const raw = Math.max(0, (now - last) / 1000); last = now;
  audio.hold(paused);
  if (paused) { audio.motor(0, false, false, false); world.step(race, view, 0); world.draw(); return; }
  const dt = Math.min(raw, 0.1);
  advance(dt); world.step(race, view, dt); world.draw();
  // an Adventure level is judged once, the moment it is decided, and saved right away
  if (level && !verdict) { verdict = judge(race, me); if (verdict) { reward = career.record(level, verdict); resultAt = race.time + 3; release(); } }
  const r = race.racers[me]; audio.motor(r.v, !!r.drift, r.boost > 0 || r.joss > 0, !(level && shownResult), r.cut === null && Math.abs(r.x) > 6.2);
  soundtrack(r);
  hud(dt); watchFrames(raw);
  fpsSum += raw; if (++fpsN >= 30) { $('fps').textContent = state.fps ? Math.round(fpsN / fpsSum) + ' fps' : ''; fpsSum = fpsN = 0; }
  resultWhenDue();
}

/* ---------- music and cues ---------- */
const cue = { place: 0, ready: false, at: 0 };
/* The track's tune runs from GO until the results, a bit faster on the last lap. */
function soundtrack(r) {
  if (shownResult) return;
  audio.song(race.time >= 0 ? songFor(track.id) : null);
  audio.tempo((views.some((i) => race.racers[i].lap >= race.laps) ? 1.09 : 1) * (views.some((i) => race.racers[i].joss > 0) ? 1.18 : 1));
  if (split()) return;
  const ready = r.power >= 1;
  if (ready && !cue.ready) audio.sfx.ready();
  cue.ready = ready;
  if (cue.place && r.place < cue.place && race.time > 3 && r.finished === null && race.time - cue.at > 1.5) { audio.sfx.pass(); cue.at = race.time; }
  if (race.time < cue.at) cue.at = 0;
  cue.place = r.place;
}
/* Browsers only let sound start after a tap or a key. */
function wake() {
  audio.unlock(); audio.setMuted(!state.sound); audio.setMusic(state.music);
  if (screen === 'garage') audio.song('menu');
}
for (const type of ['pointerdown', 'keydown']) addEventListener(type, wake, { capture: true });
function showSound() {
  for (const b of document.querySelectorAll('[data-set]')) b.setAttribute('aria-pressed', state[b.dataset.set]);
}

/* ---------- playing together ---------- */
const pickNow = () => ({ track: state.track, driver: state.driver, kart: KARTS.some((k) => k.id === state.kart) ? state.kart : 'kancil', name: store.get('nama', 'Tuan rumah'), karts: KARTS.map((k) => k.id), kartOf: (id) => DRIVERS.find((d) => d.id === id).kart });
async function openLobby() {
  if (party) { party.refresh(); $('lobby').hidden = false; return showLobby(); }
  try { party = await createHost({ onChange: showLobby, onClosed: () => { if (party) fail('Sambungan multiplayernya putus. Muat ulang halaman ini.'); }, pick: pickNow }); }
  catch { return fail('Ruangannya nggak bisa dibuat. Cek internet, lalu muat ulang halaman ini.'); }
  $('lobby').hidden = false; showLobby();
}
function closeParty() { party?.close(); party = null; $('lobby').hidden = true; showPick(); }
function inviteLink() {
  const here = new URL('.', location.href), local = /^(localhost|127\.|\[::1\])/.test(location.hostname);
  const base = local && server.lan[0] ? server.lan[0] + '/' : here.href;
  return base + (party.mode === 'stik' ? 'stik.html?code=' : '?join=') + party.code + (party.route === 'p2p' ? '&via=p2p' : '');
}
let drawn = '';
function showLobby() {
  if (!party || party.role !== 'host') return;
  for (const b of document.querySelectorAll('[data-mode]')) b.setAttribute('aria-pressed', b.dataset.mode === party.mode);
  const link = inviteLink(); $('code').textContent = party.code; $('link').textContent = link;
  $('where').textContent = trackById(state.track).name; $('wherepic').src = `img/track/${state.track}.webp`;
  $('route').textContent = 'Jalur: ' + { server: 'server di laptop ini', relay: 'Cloudflare', p2p: 'langsung antar perangkat' }[party.route];
  if (link !== drawn) { drawn = link; const q = qrcode(0, 'M'); q.addData(link); q.make(); const n = q.getModuleCount(), k = 6, c = $('qr'), g = c.getContext('2d'); c.width = c.height = (n + 4) * k; g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.fillStyle = '#000'; for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (q.isDark(y, x)) g.fillRect((x + 2) * k, (y + 2) * k, k, k); }
  $('how').textContent = party.mode === 'stik' ? 'Scan pakai HP, HP-nya jadi stik. Balapannya tampil di layar ini (sampai 4 orang).' : 'Scan pakai HP atau buka link-nya, tiap orang main di perangkatnya sendiri. Layar ini ikut balapan.';
  const people = [...party.players.values()];
  $('people').replaceChildren(...(party.mode === 'each' ? [{ name: 'Kamu (layar ini)', driver: state.driver, kart: pickNow().kart }] : []).concat(people).map((p) => { const li = document.createElement('li'), dot = document.createElement('span'), who = document.createElement('span'), t = document.createElement('span'); dot.className = 'dot'; dot.style.background = COLOR[p.driver]; who.textContent = p.name; t.textContent = `${NAME[p.driver]} · ${NAME[p.kart]}`; li.append(dot, who, t); return li; }));
  $('lobby-go').disabled = !people.length; $('lobby-go').textContent = people.length ? 'Mulai balapan' : 'Nunggu pemain';
}
async function joinRoom() {
  if (party) return;
  audio.unlock(); goLandscape();
  const name = $('myname').value.trim(); store.set('nama', name);
  const waiting = (text) => { $('wait-text').textContent = text; };
  $('wait').hidden = false; waiting('Menyambung…'); $('wait-people').replaceChildren();
  const leave = (text) => { screen = 'error'; $('wait').hidden = false; waiting(text); $('wait-people').replaceChildren(); $('result').hidden = $('pause').hidden = $('hud').hidden = $('load').hidden = true; };
  try {
    party = await createGuest(joining, { name, driver: state.driver, kart: state.kart }, {
      onLobby: (d) => {
        state.driver = d.you.driver; state.kart = d.you.kart;
        waiting(d.racing ? 'Balapan lagi jalan. Kamu ikut di ronde berikutnya.' : `Masuk sebagai ${NAME[d.you.driver]}. Tunggu layar utama mulai.`);
        $('wait-people').replaceChildren(...d.players.map((p) => { const li = document.createElement('li'), a = document.createElement('span'), b = document.createElement('span'), c = document.createElement('span'); a.className = 'dot'; a.style.background = COLOR[p.driver]; b.textContent = p.name; c.textContent = NAME[p.driver]; li.append(a, b, c); return li; }));
      },
      onStart: (d) => { start = d; if (screen === 'race') screen = 'garage'; startRace(); },
      onPause: (v) => { paused = v; note(v ? 'Dijeda layar utama' : '', v ? 3600 : 0.01); if (!v) last = performance.now(); },
      onWait: () => { screen = 'garage'; start = null; paused = false; audio.motor(0, false, false, false); audio.song('menu'); $('result').hidden = $('pause').hidden = $('hud').hidden = $('load').hidden = true; $('select').hidden = false; $('wait').hidden = false; waiting('Tunggu layar utama mulai lagi.'); sizeGarage(); last = performance.now(); run(garageLoop); },
      onError: (why) => { if (why === 'stik') { location.replace('stik.html?code=' + encodeURIComponent(joining) + (via ? '&via=p2p' : '')); return; } leave(why === 'nocode' ? 'Kode ruangannya nggak ketemu. Scan ulang dari layar utama.' : why === 'full' ? 'Ruangannya udah penuh.' : why === 'nolink' ? 'Nggak bisa nyambung ke layar utama. Coba satu Wi-Fi, lalu scan ulang.' : 'Sambungan ke layar utama putus.'); },
    }, via);
  } catch { leave('Nggak bisa nyambung. Cek internet atau Wi-Fi, lalu coba lagi.'); }
}

/* ---------- Adventure ---------- */
let level = null, verdict = null, reward = null, resultAt = 0, freeWon = 0;
const adv = createAdventureUI($('app'), { onPlay: playLevel, onClose: leaveMap, onShop: () => openShop(true) });
/* at: the level just played, so the map opens there */
function openMap(at) {
  if ((screen !== 'garage' && screen !== 'adventure') || together()) return;
  closeSheets(); level = null; screen = 'adventure'; audio.song('menu'); adv.showMap(career, at);
}
function backToGarage() { screen = 'garage'; last = performance.now(); run(garageLoop); sizeGarage(); showPick(); }
function leaveMap() { adv.hide(); backToGarage(); }
function playLevel(lv) {
  audio.unlock();
  const chapter = CHAPTERS.find((c) => c.id === lv.chapter), lines = [...(chapter.levels[0].id === lv.id ? chapter.intro : []), ...lv.story];
  adv.showStory(lines, () => startLevel(lv), { track: lv.track });
}
function startLevel(lv) { level = lv; if (screen !== 'race') screen = 'garage'; startRace(); }
function finishLevel() {
  const lv = level, v = verdict, at = LEVELS.findIndex((l) => l.id === lv.id), next = v.passed ? LEVELS[at + 1] : null, chapter = CHAPTERS.find((c) => c.id === lv.chapter);
  shownResult = true; audio.song('menu', 0.6); audio.motor(0, false, false, false); release(); adv.setHud(null); $('drift').hidden = true; $('note').textContent = ''; $('hud').hidden = true;
  const card = () => adv.showResult({ level: lv, verdict: v, reward }, {
    onNext: next ? () => playLevel(next) : undefined,
    onRetry: () => startLevel(lv),
    note: loginOn && !account.signedIn() && reward?.newStars > 0 ? 'Progres cuma ada di HP ini. Masuk lewat Menu biar nggak hilang.' : '',
    onMap: () => { toGarage(); openMap(lv); },
  });
  if (!v.passed) return card();
  adv.showStory([...lv.win, ...(chapter.levels.at(-1).id === lv.id ? chapter.outro : [])], card, { track: lv.track });
}

/* ---------- garage shop ---------- */
let shopFromMap = false, previewNo = 0, shownKart = null;
const shop = createShopUI($('app'), { progress: career, preview: shopPreview, onClose: closeShop });
async function shopPreview({ driver, kart, look }) {
  if (!stage || !shop.open) return;
  const n = ++previewNo; await ensureModel(driver); await ensureModel(kart); if (n !== previewNo || !shop.open) return;
  stage.setDriver(driver); stage.setKart(kart); stage.setLook(look);
  if (kart !== shownKart) { shownKart = kart; stage.setView('kart'); } else stage.setView('badan');
}
function openShop(fromMap) {
  if (screen !== 'garage' && screen !== 'adventure') return;
  closeSheets(); adv.hide(); shopFromMap = fromMap; shownKart = state.kart;
  if (screen !== 'garage') { screen = 'garage'; last = performance.now(); run(garageLoop); }
  $('select').classList.add('shopping'); shop.show({ driver: state.driver, kart: state.kart }); sizeGarage();
}
function closeShop() {
  previewNo++; $('select').classList.remove('shopping'); renderTiles();
  if (!together() && career.kartState(state.kart) !== 'owned') state.kart = 'kancil';
  if (stage) { stage.setDriver(state.driver); stage.setKart(state.kart); stage.setView('badan'); stage.setLook(career.look(state.driver, state.kart)); }
  sizeGarage(); showPick();
  if (shopFromMap) openMap();
}

/* ---------- menus ---------- */
function showSettings() {
  showSound(); if (!guest()) $('back').textContent = level ? 'Ke peta' : 'Ke garasi';
  for (const b of document.querySelectorAll('[data-gfx]')) b.setAttribute('aria-pressed', b.dataset.gfx === state.gfx);
}
function setGfx(v) {
  state.gfx = v; save(); store.set('detail-' + v, null);
  if (world) { const [low, high] = range(); ring.ceil = high; ring.done = false; ring.rest = 1; ring.good = 0; world.setLevel(Math.max(low, Math.min(high, v === 'ringan' ? 2 : 4))); }
  showSettings();
}
function toGarage() {
  if (guest()) { location.reload(); return; }
  party?.stop(); screen = 'garage'; level = null; verdict = null; adv.setHud(null); $('rank').classList.remove('solo'); $('item').hidden = $('t-item').hidden = false; audio.motor(0, false, false, false); audio.song('menu'); release(); $('result').hidden = $('pause').hidden = $('hud').hidden = true; $('select').hidden = false;
  sizeGarage(); showPick(); last = performance.now(); run(garageLoop);
}
const tile = (k, x) => `<button type="button" data-${k}="${x.id}" aria-pressed="false"><img id="pic-${x.id}" src="img/pick/${x.id}.webp" alt="" width="320" height="320"><span>${x.name}</span></button>`;
$('tracks').innerHTML = TRACKS.map((t) => `<button type="button" data-track="${t.id}" aria-pressed="false"><img src="img/track/${t.id}.webp" alt="" width="640" height="360"><b>${t.name}</b><small>${t.rules.laps || LAPS} lap</small></button>`).join('');
/* the two sheets over the garage */
const closeSheets = () => { $('menu').hidden = $('tracksheet').hidden = true; };
function openSheet(id) { closeSheets(); showSound(); disarm(); notice = ''; $('kode-status').textContent = ''; showAccount(); $(id).hidden = false; $(id).querySelector('[aria-pressed=true]')?.focus(); }
for (const id of ['menu', 'tracksheet']) $(id).addEventListener('click', (e) => { if (e.target === $(id)) closeSheets(); });
addEventListener('keydown', (e) => { if (e.code === 'Escape' && screen === 'garage') closeSheets(); });
// shop karts join the row once they are yours
function rowKarts() { return ALL_KARTS.filter((k) => KARTS.some((x) => x.id === k.id) || career.kartState(k.id) === 'owned'); }
function renderTiles() {
  $('drivers').innerHTML = DRIVERS.map((d) => tile('driver', d)).join('');
  $('karts').innerHTML = rowKarts().map((k) => tile('kart', k)).join('');
  for (const id of ready) lit(id);
}
renderTiles();
document.addEventListener('click', (e) => {
  const b = e.target.closest('button'); if (!b) return;
  if (!b.classList.contains('pad') && b.id !== 'item') audio.sfx.click();
  for (const k of ['driver', 'kart', 'diff', 'track']) if (b.dataset[k]) choose(k, b.dataset[k]);
  if (b.dataset.track) closeSheets();
  if (b.id === 'menubtn') openSheet('menu');
  if (b.id === 'advbtn' && screen === 'garage') openMap();
  if (b.id === 'shopbtn' && screen === 'garage') openShop(false);
  if (b.id === 'trackbtn') openSheet('tracksheet');
  if ('close' in b.dataset) closeSheets();
  if (['masuk', 'keluar', 'hapus'].includes(b.id)) accountPress(b.id);
  if (b.id === 'pakai') useVoucher();
  if (b.dataset.gfx) setGfx(b.dataset.gfx);
  if (b.id === 'go') { if (joining) joinRoom(); else if (hosting()) openLobby(); else startRace(); }
  if (b.id === 'again') startRace();
  if (b.id === 'restart') { if (hosting()) startRace(); else if (!party) { newRace(); last = performance.now(); $('race').focus(); } }
  if (b.id === 'party') openLobby();
  if (b.id === 'lobby-go' && party.players.size) startRace();
  if (b.id === 'lobby-close') closeParty();
  if (b.id === 'wait-close') location.reload();
  if (b.dataset.mode && hosting()) { party.mode = b.dataset.mode; showLobby(); }
  if (b.id === 'resume') setPause(false);
  if (b.id === 'pausebtn') setPause(true);
  if (b.id === 'back' || b.id === 'back2') { const lv = level; toGarage(); if (lv) openMap(lv); }
  if (b.dataset.set) {
    const key = b.dataset.set; state[key] = !state[key]; save(); showSound();
    if (key === 'sound') audio.setMuted(!state.sound); else if (key === 'music') audio.setMusic(state.music); else if (!state.fps) $('fps').textContent = '';
  }
});
// garage: drag to turn, wheel to move closer
{ let at = null; const c = $('garage');
  c.addEventListener('pointerdown', (e) => { c.setPointerCapture(e.pointerId); const p = local(e); at = [p.x, p.y]; });
  c.addEventListener('pointermove', (e) => { if (!at || !stage) return; const p = local(e); stage.drag(p.x - at[0], p.y - at[1]); at = [p.x, p.y]; });
  for (const n of ['pointerup', 'pointercancel']) c.addEventListener(n, () => { at = null; });
  c.addEventListener('wheel', (e) => { if (!stage) return; e.preventDefault(); stage.zoom = Math.min(1.35, Math.max(0.5, stage.zoom * Math.exp(e.deltaY * 0.0012))); }, { passive: false });
}
keepLandscape();
new ResizeObserver(() => { if (screen === 'garage') sizeGarage(); fit(); }).observe($('app'));
new ResizeObserver(() => { if (screen === 'garage') sizeGarage(); }).observe($('dock'));
document.body.classList.toggle('touch', coarse);
addEventListener('touchstart', () => document.body.classList.add('touch'), { once: true, passive: true });

/* ---------- optional account ---------- */
let loginOn = false, armed = null; // armed: a button that asked "sure?" and waits for a second press
account = createAccount({
  base: accountBase(RELAY), storage: store, onChange: showAccount, go: (url) => location.assign(url),
  progress: { snapshot: () => career.snapshot(), reload: () => career.reload(), replace: (data) => { career.replace(data); progressArrived(); } },
});
const SAVED = { menyimpan: 'Menyimpan progres…', tersimpan: 'Progres tersimpan di akun.', gagal: 'Belum tersimpan. Cek koneksi internet.', habis: 'Sesi masuk udah habis. Masuk lagi ya.', hilang: 'Akun ini udah dihapus. Progres di HP ini tetap ada.' };
let notice = ''; // the answer to the last thing pressed, until the menu is opened again
function showAccount(message) {
  const inside = account.signedIn();
  $('akun').hidden = !!joining || (!loginOn && !inside);
  $('akun-tamu').hidden = inside; $('akun-masuk').hidden = !inside;
  $('masuk').disabled = together(); // logging in leaves the page, which would close the room
  if (document.activeElement !== $('akun-nama')) $('akun-nama').value = account.name();
  if (typeof message === 'string') notice = message;
  $('akun-status').textContent = typeof message === 'string' ? message : SAVED[account.status()] || notice;
}
function disarm() { armed = null; $('keluar').textContent = 'Keluar'; $('hapus').textContent = 'Hapus akun'; }
/* stars, coins and things from another device: the garage must show them */
async function progressArrived() {
  if (joining || screen !== 'garage' || !stage || shop.open) return;
  if (!together()) { // with friends in the room everything is open, so their host keeps the picks
    if (!career.driverUnlocked(state.driver)) state.driver = 'nara';
    if (career.kartState(state.kart) !== 'owned') state.kart = 'kancil';
    if (!career.trackUnlocked(state.track)) { state.track = TRACKS[0].id; useTrack(state.track); }
  }
  renderTiles(); showPick();
  for (const { id } of [...rowKarts(), { id: state.driver }]) await ensureModel(id);
  if (screen !== 'garage' || shop.open) return;
  stage.setDriver(state.driver); stage.setKart(state.kart); stage.setLook(career.look(state.driver, state.kart)); showPick();
}
// the one-time login code only lasts two minutes, so it is used before the garage has loaded
const returning = joining ? Promise.resolve(null) : account.finish(location.hash);
if (/^#masuk/.test(location.hash)) history.replaceState(null, '', location.pathname + location.search);
async function startAccount() {
  if (joining) { account.sync(); return; }
  const back = await returning;
  const server = await account.available(); loginOn = server.login; $('voucher').hidden = !server.voucher; showAccount();
  if (back === 'gagal') { openSheet('menu'); showAccount('Gagal masuk. Coba lagi.'); }
  if (back === 'masuk') openSheet('menu');
  await account.sync();
}
async function accountPress(id) {
  if (id === 'masuk') return account.login(location.origin + location.pathname);
  if (id === 'keluar') {
    const force = armed === 'keluar'; disarm();
    if (!(await account.logout(force))) { armed = 'keluar'; $('keluar').textContent = 'Tetap keluar'; showAccount('Belum tersimpan di akun. Kalau tetap keluar, perubahan terakhir hilang.'); }
    else showAccount('Kamu udah keluar. Progresmu aman di akun, masuk lagi buat ambil.');
  }
  if (id === 'hapus') {
    if (armed !== 'hapus') { disarm(); armed = 'hapus'; $('hapus').textContent = 'Yakin hapus? Tekan lagi'; return; }
    disarm(); showAccount(await account.remove() ? 'Akun udah dihapus. Progres di HP ini tetap ada.' : 'Gagal menghapus. Coba lagi.');
  }
}
const VOUCHER = { salah: 'Kodenya nggak ketemu. Cek lagi ejaannya.', banyak: 'Kebanyakan coba. Tunggu 10 menit ya.', gagal: 'Belum bisa dicek. Cek koneksi internet.' };
async function useVoucher() {
  const code = $('kode').value.trim(); if (!code || $('pakai').disabled) return;
  $('pakai').disabled = true; $('kode-status').textContent = 'Ngecek kode…';
  const { grants, why } = await account.redeem(code);
  $('pakai').disabled = false;
  if (why) { $('kode-status').textContent = VOUCHER[why]; return; }
  const names = career.grant(grants);
  if (!names) { $('kode-status').textContent = 'Kodenya benar, tapi isinya nggak dikenali. Kabarin pembuat game.'; return; }
  $('kode').value = ''; $('kode-status').textContent = names.length ? `Kebuka: ${names.join(', ')}.` : 'Isi kode ini udah kebuka semua.';
  progressArrived();
}
$('kode').addEventListener('keydown', (e) => { if (e.key === 'Enter') useVoucher(); });
$('akun-nama').addEventListener('change', async () => {
  const name = $('akun-nama').value.trim();
  if (await account.rename(name)) { if (name) store.set('nama', name); } else showAccount('Nama belum tersimpan. Coba lagi.');
});
addEventListener('online', () => account.sync());
// another tab of the game saved, logged in or logged out
addEventListener('storage', (e) => { if (e.key === 'kart-es:adventure') { career.reload(); progressArrived(); } else if (e.key === 'kart-es:akun') showAccount(); });
document.addEventListener('visibilitychange', () => { account.sync(); }); // save on the way out, fetch on the way back

/* The preview page has no room server, so the button only shows when there is one. */
async function offerParty() {
  if (joining) { $('go').textContent = 'Gabung'; $('myname').hidden = false; $('myname').value = store.get('nama', '') || account.name(); $('diffrow').hidden = $('trackbtn').hidden = $('advbtn').hidden = $('shopbtn').hidden = true; return; }
  server = await available(); $('party').hidden = !server;
}
const hot = window.claude?.hot; hot?.snapshot?.(() => ({ ...state }));
let booted = false;
const boot = (saved) => { if (booted) return; booted = true; restore(saved); useTrack(state.track); offerParty(); startGarage().then(startAccount).catch((e) => { console.error(e); fail('Ada yang gagal dimuat. Coba muat ulang halaman ini.'); }); };
if (hot?.ready) hot.ready(boot); else boot(hot?.data);

/* a small window into the game for automated checks */
window.kartGame = { get screen() { return screen; }, get race() { return race; }, get me() { return me; }, get level() { return world?.level; }, get world() { return world; }, setGfx,
  bench(level, frames = 4) { const gl = renderer.getContext(), one = new Uint8Array(4), info = world.info(); world.setLevel(level); info.autoReset = false; let t = 0; for (let i = 0; i <= frames; i++) { if (i === 1) t = performance.now(); info.reset(); world.step(race, view, STEP); world.draw(); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, one); } const out = { level, ms: Math.round((performance.now() - t) / frames), calls: info.render.calls, triangles: info.render.triangles, size: [renderer.domElement.width, renderer.domElement.height] }; info.autoReset = true; return out; }, skip(seconds) { if (!race) return; for (let i = 0; i < seconds / STEP; i++) { stepRace(race); for (const e of race.events) react(e); race.events.length = 0; lapWatch(); } prev.forEach((p, i) => Object.assign(p, race.racers[i])); acc = 0; world.reset(); } };
