// Screens, controls and the game loop. Garage (pick a driver and kart) -> race -> results.
import * as THREE from 'three';
import { Stage, DRIVERS, KARTS } from '../kart/stage.js';
import { unpack, canUnpack } from '../kart/baked.js';
import { createRace, stepRace, results, progress, STEP, LAPS, DRIFT, KART_STATS } from './sim.js';
import { track } from './track.js';
import { F } from './curve.js';
import * as audio from './audio.js';

const $ = (id) => document.getElementById(id);
const coarse = matchMedia('(pointer: coarse)').matches, still = matchMedia('(prefers-reduced-motion: reduce)').matches;
const NAME = Object.fromEntries([...DRIVERS, ...KARTS].map((x) => [x.id, x.name]));
const ABOUT = {
  nara: 'Montir termuda di garasi ini.', bimo: 'Badak jawa yang paling kalem, sampai ada yang nyenggol.', kelip: 'Tarsius yang jarang tidur.', rangga: 'Rangkong yang sayang banget sama jaketnya.', baut: 'Robot rakitan dari penanak nasi dan TV bekas.', guri: 'Gurita dengan delapan lengan buat satu setir.',
};
const COLOR = Object.fromEntries(DRIVERS.map((d) => [d.id, d.color]));
const ITEM = { turbo: ['Turbo', '»'], bola: ['Bola salju', '●'], ranjau: ['Ranjau es', '▲'] };

/* ---------- saved choices ---------- */
const store = {
  get(k, d) { try { return JSON.parse(localStorage.getItem('kart-es:' + k)) ?? d; } catch { return d; } },
  set(k, v) { try { localStorage.setItem('kart-es:' + k, JSON.stringify(v)); } catch { /* private mode */ } },
};
const pickFrom = (v, list, d) => (list.includes(v) ? v : d);
const state = { driver: 'nara', kart: 'kancil', diff: 'normal', gfx: 'auto', sound: true, fps: true, autoGas: coarse };
function restore(saved) {
  Object.assign(state, store.get('pilihan', {}), saved || {});
  state.driver = pickFrom(state.driver, DRIVERS.map((d) => d.id), 'nara'); state.kart = pickFrom(state.kart, KARTS.map((k) => k.id), 'kancil');
  state.diff = pickFrom(state.diff, ['santai', 'normal', 'ngebut'], 'normal'); state.gfx = pickFrom(state.gfx, ['auto', 'ringan', 'tinggi'], 'auto');
}
const save = () => store.set('pilihan', { ...state });

let screen = 'load'; // load | garage | building | race
let frameId = 0;
const run = (loop) => { cancelAnimationFrame(frameId); frameId = requestAnimationFrame(loop); }; // only ever one loop
function fail(msg) { screen = 'error'; $('load').hidden = false; $('load').classList.add('stop'); $('msg').textContent = msg; }
const loading = (p, text) => { $('bar').style.width = Math.round(p * 100) + '%'; if (text) $('msg').textContent = text; };

/* ---------- garage ---------- */
let stage, garageRenderer, last = 0, frames = 0, pr = 1, slow = 0;
const ready = new Set(), portraits = [];
async function loadModel(id) {
  if (!canUnpack()) return null;
  try { const res = await fetch('kart/baked/' + id + '.json'); if (!res.ok) throw Error(res.status); const file = await res.json(); return { file, geo: await unpack(file) }; } catch { return null; } // the stage sculpts it live instead
}
async function startGarage() {
  const canvas = $('garage');
  try { garageRenderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' }); } catch { return fail('Browser ini belum bisa menampilkan 3D. Coba buka di Chrome terbaru, atau nyalakan akselerasi grafis.'); }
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
  if (dg) stage.give(state.driver, dg.geo); if (kg) stage.give(state.kart, kg.geo); ready.add(state.driver).add(state.kart);
  screen = 'garage'; $('select').hidden = false; sizeGarage();
  stage.setKart(state.kart, true); stage.view = 'badan'; stage.setDriver(state.driver, true); stage.setView('badan'); for (let i = 0; i < 30; i++) stage.frame(0.05);
  showPick(); $('load').hidden = true; last = performance.now(); run(garageLoop);
  portraits.push(['driver', state.driver], ['kart', state.kart]);
  for (const [kind, id] of [...DRIVERS.map((d) => ['driver', d.id]), ...KARTS.map((k) => ['kart', k.id])]) {
    if (ready.has(id)) continue;
    const g = await loadModel(id); if (g) stage.give(id, g.geo); ready.add(id); portraits.push([kind, id]); await new Promise((r) => setTimeout(r, 60));
  }
}
function sizeGarage() {
  if (!stage) return; const ui = $('select'), w = ui.clientWidth, h = ui.clientHeight; if (!w || !h) return;
  const wide = w > 860, d = $('dock').offsetHeight - (wide ? 40 : 24), t = $('top').offsetHeight;
  stage.resize(w, h); stage.frameArea(wide ? 0.06 : 0, -(d - t * 0.7) / 2 / h, Math.max(0.3, (h - d - t * 0.7) / h) * 0.97);
}
function drawPortrait([kind, id]) {
  const c = $('pic-' + id), s = c.width, canvas = $('garage');
  if (s / garageRenderer.getPixelRatio() > canvas.clientHeight) return;
  stage.portrait(kind, id, s); c.getContext('2d').drawImage(canvas, 0, canvas.height - s, s, s, 0, 0, s, s); c.parentElement.classList.add('on');
}
function garageLoop(t) {
  if (screen !== 'garage') return;
  frameId = requestAnimationFrame(garageLoop); const dt = Math.min((t - last) / 1000, 0.1); last = t;
  if (portraits.length && frames > 3) drawPortrait(portraits.shift());
  stage.frame(dt); stage.render(); frames++;
  if (frames > 40 && !portraits.length && ready.size >= 10) { slow = slow * 0.95 + dt * 0.05; if (slow > 0.034 && pr > 0.75) { slow = 0; pr = Math.max(0.75, pr * 0.8); garageRenderer.setPixelRatio(pr); sizeGarage(); } } // keep the garage smooth too
}
function showPick() {
  const D = DRIVERS.find((d) => d.id === state.driver), K = KART_STATS[state.kart];
  $('name').textContent = D.name; $('desc').textContent = ABOUT[D.id]; $('kname').textContent = NAME[state.kart];
  const bar = (id, v, lo, hi) => { $(id).style.width = Math.round(25 + (75 * (v - lo)) / (hi - lo)) + '%'; };
  bar('s-top', K.top, 25.6, 27.4); bar('s-acc', K.accel, 1.2, 2.1); bar('s-turn', K.turn, 1.6, 1.85);
  for (const b of document.querySelectorAll('[data-driver]')) b.setAttribute('aria-pressed', b.dataset.driver === state.driver);
  for (const b of document.querySelectorAll('[data-kart]')) b.setAttribute('aria-pressed', b.dataset.kart === state.kart);
  for (const b of document.querySelectorAll('[data-diff]')) b.setAttribute('aria-pressed', b.dataset.diff === state.diff);
  for (const b of document.querySelectorAll('[data-gfx]')) b.setAttribute('aria-pressed', b.dataset.gfx === state.gfx);
}
function choose(key, v) {
  if ((key === 'driver' || key === 'kart') && !ready.has(v)) return;
  state[key] = v; save();
  if (stage && key === 'driver') { stage.setDriver(v); if (stage.view === 'kart') stage.setView('badan'); }
  if (stage && key === 'kart') { stage.setKart(v); stage.setView('kart'); }
  showPick();
}

/* ---------- race ---------- */
let renderer, world, building, race, me = 3, prev = [], view = [], acc = 0, paused = false, field = [];
const ring = { sum: 0, n: 0, rest: 2, good: 0, ceil: 5, done: false };
let lapStart = 0, lapNow = 1, bestLap = null, shownResult = false, fpsSum = 0, fpsN = 0, hudTick = 0, noteT = 0;

function softwareGL(r) {
  const gl = r.getContext(), ext = gl.getExtension('WEBGL_debug_renderer_info');
  return /swiftshader|llvmpipe|software|basic render/i.test(String(gl.getParameter(ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER)));
}
const RANGE = { auto: [0, 5], ringan: [0, 2], tinggi: [4, 5] }; // detail levels each choice may use

async function buildWorld() {
  const canvas = $('race');
  renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); fail('Grafiknya berhenti. Muat ulang halaman ini.'); });
  const { createWorld } = await import('./world.js');
  const weak = (navigator.hardwareConcurrency || 4) <= 2 || state.gfx === 'ringan' || softwareGL(renderer);
  const q = weak ? 'low' : coarse || Math.min(innerWidth, innerHeight) < 500 ? 'mid' : 'high';
  world = await createWorld(renderer, q, track.boxes, loading);
}

async function startRace() {
  if (screen !== 'garage' && screen !== 'race') return;
  audio.unlock(); audio.setMuted(!state.sound);
  screen = 'building'; $('result').hidden = $('pause').hidden = true; $('select').hidden = true;
  $('load').hidden = false; loading(0.02, 'Menyiapkan lintasan');
  try {
    await (building ||= buildWorld());
    const others = DRIVERS.filter((d) => d.id !== state.driver).map((d) => ({ id: d.id, kart: d.kart, bot: true }));
    field = [...others.slice(0, 3), { id: state.driver, kart: state.kart, bot: false }, ...others.slice(3)]; me = 3;
    await world.setField(field, me, loading);
    $('hud').hidden = false; newRace(); fit();
    loading(0.97, 'Menghangatkan mesin');
    world.step(race, view, STEP); await world.warm(); tune();
  } catch (e) { console.error(e); building = null; return fail('Balapannya gagal dimuat. Cek koneksi, lalu muat ulang halaman ini.'); }
  $('load').hidden = true; screen = 'race'; last = performance.now(); $('race').focus(); run(raceLoop);
}

function newRace() {
  race = createRace(track, field, { difficulty: state.diff, seed: (Math.random() * 1e9) | 0 });
  prev = race.racers.map((r) => ({ s: r.s, x: r.x, psi: r.psi, yaw: r.yaw })); view = prev.map((p) => ({ ...p }));
  acc = 0; paused = false; lapStart = 0; lapNow = 1; bestLap = store.get('lap-terbaik', null); shownResult = false; noteT = 0;
  Object.assign(ring, { sum: 0, n: 0, rest: 3, good: 0 }); release();
  $('note').textContent = ''; $('result').hidden = $('pause').hidden = true; setItem(null); world.reset();
}

/* Pick a detail step by timing real frames; during the race keep watching and move down (or back up). */
function tune() {
  const gl = renderer.getContext(), one = new Uint8Array(4);
  const cost = () => { let t = 0; for (let i = 0; i < 4; i++) { if (i === 1) t = performance.now(); world.step(race, view, STEP); world.draw(); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, one); } return (performance.now() - t) / 3; };
  const [low, high] = RANGE[state.gfx]; ring.ceil = coarse && state.gfx === 'auto' ? 3 : high; ring.done = false;
  if (softwareGL(renderer)) { world.setLevel(0); ring.ceil = 0; ring.done = true; note('Browser ini jalan tanpa akselerasi grafis, jadi gambarnya dibuat paling ringan.', 6); }
  else {
    const kept = store.get('detail-' + state.gfx, null), start = Number.isInteger(kept) ? kept : coarse ? Math.min(high, 2) : Math.min(high, 4);
    world.setLevel(Math.max(low, start)); let ms = cost();
    while (ms > 14 && world.level > low) { world.setLevel(world.level - (ms > 30 && world.level - 2 >= low ? 2 : 1)); ms = cost(); }
    if (ms < 6 && !coarse && !Number.isInteger(kept) && world.level === 4 && high === 5) { world.setLevel(5); if (cost() > 10) world.setLevel(4); }
  }
  world.reset();
}
function watchFrames(raw) {
  if (ring.done || raw > 0.4) return; if (ring.rest > 0) { ring.rest -= raw; return; }
  ring.sum += raw; if (++ring.n < 40) return; const avg = (ring.sum / ring.n) * 1000; ring.sum = ring.n = 0;
  const [low] = RANGE[state.gfx];
  if (avg > 21 && world.level > low) { ring.ceil = world.level - 1; world.setLevel(Math.max(low, world.level - (avg > 45 ? 2 : 1))); store.set('detail-' + state.gfx, world.level); ring.rest = 1.2; ring.good = 0; return; }
  if (avg < 17.5 && world.level < ring.ceil) { if (++ring.good >= 8) { world.setLevel(world.level + 1); ring.good = 0; ring.rest = 1.2; } } else ring.good = 0;
}

function fit() { if (world) world.resize(Math.max(2, innerWidth), Math.max(2, innerHeight), devicePixelRatio || 1); }

/* ---------- controls ---------- */
const held = new Set(), touch = { left: false, right: false, drift: false, brake: false };
let steer = 0, tapTurbo = false, tapItem = false;
function release() { held.clear(); for (const k in touch) touch[k] = false; steer = 0; tapTurbo = tapItem = false; for (const b of document.querySelectorAll('.pad.on')) b.classList.remove('on'); }
const any = (...codes) => codes.some((c) => held.has(c));
function readInput(dt) {
  const goal = (any('ArrowRight', 'KeyD') || touch.right ? 1 : 0) - (any('ArrowLeft', 'KeyA') || touch.left ? 1 : 0);
  const rate = goal === 0 || Math.sign(goal) !== Math.sign(steer) ? 12 : 7;
  steer += Math.max(-rate * dt, Math.min(rate * dt, goal - steer));
  const brake = any('ArrowDown', 'KeyS') || touch.brake;
  const gas = any('ArrowUp', 'KeyW') || (state.autoGas && race.time >= 0 && !brake);
  const input = { steer, gas, brake, drift: any('Space', 'KeyZ', 'KeyJ') || touch.drift, turbo: tapTurbo, item: tapItem };
  tapTurbo = tapItem = false; return input;
}
const GAME_KEYS = ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'];
addEventListener('keydown', (e) => {
  if (e.ctrlKey || e.metaKey || e.altKey) return;
  if (screen === 'race') {
    if (e.code === 'Escape' || e.code === 'KeyP') { e.preventDefault(); if (!e.repeat) setPause(!paused); return; }
    if (paused || !$('result').hidden) return;
    if (GAME_KEYS.includes(e.code)) e.preventDefault();
    if (!e.repeat) { if (['ShiftLeft', 'ShiftRight', 'KeyK'].includes(e.code)) tapTurbo = true; if (['KeyE', 'KeyX', 'KeyL', 'Enter'].includes(e.code)) { e.preventDefault(); tapItem = true; } }
    held.add(e.code);
  } else if (screen === 'garage') {
    const D = DRIVERS.map((d) => d.id), K = KARTS.map((k) => k.id), next = (l, id, n) => l[(l.indexOf(id) + n + l.length) % l.length];
    const f = { ArrowRight: () => choose('driver', next(D, state.driver, 1)), ArrowLeft: () => choose('driver', next(D, state.driver, -1)), ArrowDown: () => choose('kart', next(K, state.kart, 1)), ArrowUp: () => choose('kart', next(K, state.kart, -1)) }[e.code];
    if (f) { e.preventDefault(); f(); }
  }
});
addEventListener('keyup', (e) => held.delete(e.code));
addEventListener('blur', release);
document.addEventListener('visibilitychange', () => { if (document.hidden && screen === 'race' && $('result').hidden) setPause(true); });

{ // steering zone: the thumb can slide from one arrow to the other
  const zone = $('steer'), fingers = new Map();
  const read = () => { const r = zone.getBoundingClientRect(), mid = r.left + r.width / 2; touch.left = touch.right = false; for (const x of fingers.values()) touch[x < mid ? 'left' : 'right'] = true; $('t-left').classList.toggle('on', touch.left); $('t-right').classList.toggle('on', touch.right); };
  zone.addEventListener('pointerdown', (e) => { e.preventDefault(); zone.setPointerCapture(e.pointerId); fingers.set(e.pointerId, e.clientX); read(); });
  zone.addEventListener('pointermove', (e) => { if (fingers.has(e.pointerId)) { fingers.set(e.pointerId, e.clientX); read(); } });
  for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) zone.addEventListener(n, (e) => { fingers.delete(e.pointerId); read(); });
}
for (const b of document.querySelectorAll('[data-pad]')) {
  const k = b.dataset.pad;
  b.addEventListener('pointerdown', (e) => { e.preventDefault(); b.setPointerCapture(e.pointerId); b.classList.add('on'); if (k === 'turbo') tapTurbo = true; else touch[k] = true; });
  for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) b.addEventListener(n, () => { b.classList.remove('on'); if (k !== 'turbo') touch[k] = false; });
}
$('item').addEventListener('pointerdown', (e) => { e.preventDefault(); tapItem = true; });
$('hud').addEventListener('contextmenu', (e) => e.preventDefault());

/* ---------- on-screen information ---------- */
const clock = (t) => { const m = Math.floor(Math.max(0, t) / 60), s = Math.max(0, t) - m * 60; return `${m}:${s < 10 ? '0' : ''}${s.toFixed(2)}`; };
function note(text, seconds = 1.4, big = false) { const n = $('note'); n.textContent = text; n.classList.toggle('big', big); n.classList.toggle('long', text.length > 30); noteT = seconds; n.classList.remove('pop'); void n.offsetWidth; n.classList.add('pop'); }
function setItem(kind) { const b = $('item'); b.dataset.kind = kind || ''; $('item-icon').textContent = kind ? ITEM[kind][1] : ''; $('item-name').textContent = kind ? ITEM[kind][0] : 'Kosong'; b.setAttribute('aria-label', kind ? 'Pakai ' + ITEM[kind][0] : 'Belum ada item'); }
function react(e) {
  if (e.type === 'count') { note(String(e.n), 0.9, true); audio.sfx.count(); return; }
  if (e.type === 'go') { note('GAS!', 1, true); audio.sfx.go(); return; }
  if (e.r !== me) { if (e.type === 'finish' && race.racers[me].finished === null) note(NAME[field[e.r].id] + ' sudah finis'); return; }
  if (e.type === 'start') { note('Start mantap!'); audio.sfx.boost(2); }
  else if (e.type === 'boost') { if (race.racers[me].drift) note(e.level > 1 ? `TURBO x${e.level}` : 'TURBO', 0.8); audio.sfx.boost(e.level); }
  else if (e.type === 'pad') audio.sfx.boost(2);
  else if (e.type === 'miss') { note('Kecepetan', 0.8); audio.sfx.miss(); }
  else if (e.type === 'pickup') { setItem(e.item); audio.sfx.pickup(); }
  else if (e.type === 'throw') audio.sfx.throw();
  else if (e.type === 'drop') audio.sfx.drop();
  else if (e.type === 'hit') { note(e.by === 'bola' ? 'Kena bola salju!' : 'Kena ranjau es!'); audio.sfx.hit(); world.bump(1); }
  else if (e.type === 'bump') { audio.sfx.bump(); world.bump(Math.min(0.8, e.force)); }
  else if (e.type === 'finish') { note('FINIS!', 3, true); audio.sfx.finish(); release(); }
}
const mapBase = document.createElement('canvas'), mapCtx = $('map').getContext('2d');
let mapXY;
{ const xs = F.map((f) => f.p.x), zs = F.map((f) => f.p.z), x0 = Math.min(...xs), x1 = Math.max(...xs), z0 = Math.min(...zs), z1 = Math.max(...zs), S = 240, k = (S - 24) / Math.max(x1 - x0, z1 - z0);
  mapXY = (x, z) => [S / 2 + (x - (x0 + x1) / 2) * k, S / 2 + (z - (z0 + z1) / 2) * k];
  mapBase.width = mapBase.height = $('map').width = $('map').height = S; const c = mapBase.getContext('2d'); c.lineJoin = c.lineCap = 'round';
  c.beginPath(); F.forEach((f, i) => { const [x, y] = mapXY(f.p.x, f.p.z); if (i) c.lineTo(x, y); else c.moveTo(x, y); }); c.closePath(); c.strokeStyle = '#041028d0'; c.lineWidth = 17; c.stroke(); c.strokeStyle = '#cfe8ff'; c.lineWidth = 8; c.stroke();
  const a = F[Math.round((track.start / track.len) * F.length) % F.length], [sx, sy] = mapXY(a.p.x, a.p.z); c.fillStyle = '#ffb45e'; c.fillRect(sx - 3, sy - 11, 6, 22);
}
function drawMap() {
  mapCtx.clearRect(0, 0, 240, 240); mapCtx.drawImage(mapBase, 0, 0);
  for (const r of [...race.racers].sort((a, b) => (a.index === me ? 1 : 0) - (b.index === me ? 1 : 0))) {
    const f = F[Math.floor((((r.s % track.len) + track.len) % track.len) / track.len * F.length) % F.length], [x, y] = mapXY(f.p.x + f.r.x * r.x, f.p.z + f.r.z * r.x), mine = r.index === me;
    mapCtx.beginPath(); mapCtx.arc(x, y, mine ? 10 : 7, 0, 7); mapCtx.fillStyle = COLOR[r.id]; mapCtx.fill(); mapCtx.lineWidth = mine ? 4 : 2; mapCtx.strokeStyle = mine ? '#fff' : '#041028'; mapCtx.stroke();
  }
}
function hud(dt) {
  const r = race.racers[me];
  if (shownResult) return;
  if (noteT > 0) { noteT -= dt; if (noteT <= 0) $('note').textContent = ''; }
  const bar = $('drift'); bar.hidden = !r.drift;
  if (r.drift) {
    $('charge').style.width = Math.min(100, r.charge * 100) + '%';
    bar.dataset.state = r.missed || r.chain >= DRIFT.chain ? 'off' : r.charge >= DRIFT.zone ? 'ready' : 'fill';
    bar.querySelectorAll('i.pip').forEach((p, i) => p.classList.toggle('on', i < r.chain));
  }
  if (++hudTick % 4) return;
  $('place').textContent = r.place; $('of').textContent = '/' + race.racers.length;
  $('lap').textContent = `Lap ${r.lap}/${race.laps}`; $('time').textContent = clock(r.finished ?? race.time);
  $('best').textContent = bestLap ? 'Lap terbaik ' + clock(bestLap) : '';
  if (!r.item && $('item').dataset.kind) setItem(null);
  drawMap();
}
function lapWatch() {
  const r = race.racers[me]; if (race.time < 0) return;
  const done = Math.floor(progress(race, r) / track.len);
  if (done >= lapNow && lapNow <= LAPS) {
    const t = race.time - lapStart; lapStart = race.time; lapNow++;
    if (!bestLap || t < bestLap) { bestLap = t; store.set('lap-terbaik', t); }
    if (lapNow <= LAPS) { note(lapNow === LAPS ? 'Lap terakhir!' : `Lap ${lapNow}`, 1.6, true); audio.sfx.lap(); }
  }
}
function showResult() {
  shownResult = true; release(); $('drift').hidden = true; $('note').textContent = '';
  const list = results(race), place = list.findIndex((x) => x.index === me) + 1;
  $('r-title').textContent = place === 1 ? 'Juara 1!' : `Finis ke-${place}`;
  $('r-list').replaceChildren(...list.map((x, i) => { const li = document.createElement('li'); if (x.index === me) li.className = 'me'; for (const [cls, text] of [['n', i + 1], ['who', NAME[x.id] + (x.index === me ? ' (kamu)' : '')], ['t', x.done ? clock(x.time) : '~' + clock(x.time)]]) { const s = document.createElement('span'); s.className = cls; s.textContent = text; li.append(s); } return li; }));
  $('r-lap').textContent = bestLap ? 'Lap terbaikmu di perangkat ini: ' + clock(bestLap) : '';
  $('result').hidden = false; $('again').focus();
}

/* ---------- loop ---------- */
function setPause(v) {
  if (screen !== 'race' || paused === v || (v && !$('result').hidden)) return;
  paused = v; $('pause').hidden = !v; release(); audio.motor(0, false, false, false); ring.rest = 1;
  if (v) { showSettings(); $('resume').focus(); } else { last = performance.now(); $('race').focus(); }
}
function advance(dt) {
  acc += dt;
  while (acc >= STEP) {
    race.racers.forEach((r, i) => { const p = prev[i]; p.s = r.s; p.x = r.x; p.psi = r.psi; p.yaw = r.yaw; });
    stepRace(race, race.racers[me].finished === null ? { [me]: readInput(STEP) } : {});
    for (const e of race.events) react(e); race.events.length = 0; lapWatch();
    acc -= STEP;
  }
  const a = acc / STEP;
  race.racers.forEach((r, i) => { const p = prev[i], v = view[i]; v.s = p.s + (r.s - p.s) * a; v.x = p.x + (r.x - p.x) * a; v.psi = p.psi + (r.psi - p.psi) * a; v.yaw = p.yaw + Math.atan2(Math.sin(r.yaw - p.yaw), Math.cos(r.yaw - p.yaw)) * a; });
}
function raceLoop(now) {
  if (screen !== 'race') return;
  frameId = requestAnimationFrame(raceLoop);
  const raw = Math.max(0, (now - last) / 1000); last = now;
  if (paused) { world.step(race, view, 0); world.draw(); return; }
  const dt = Math.min(raw, 0.1);
  advance(dt); world.step(race, view, dt); world.draw();
  const r = race.racers[me]; audio.motor(r.v, !!r.drift, r.boost > 0, true);
  hud(dt); watchFrames(raw);
  fpsSum += raw; if (++fpsN >= 30) { $('fps').textContent = state.fps ? Math.round(fpsN / fpsSum) + ' fps' : ''; fpsSum = fpsN = 0; }
  if (!shownResult && r.finished !== null && race.time - r.finished > 3.2) showResult();
}

/* ---------- menus ---------- */
function showSettings() {
  $('o-sound').setAttribute('aria-pressed', state.sound); $('o-gas').setAttribute('aria-pressed', state.autoGas); $('o-fps').setAttribute('aria-pressed', state.fps);
  for (const b of document.querySelectorAll('[data-gfx]')) b.setAttribute('aria-pressed', b.dataset.gfx === state.gfx);
}
function setGfx(v) {
  state.gfx = v; save(); store.set('detail-' + v, null);
  if (world) { const [low, high] = RANGE[v]; ring.ceil = high; ring.done = false; ring.rest = 1; ring.good = 0; world.setLevel(Math.max(low, Math.min(high, v === 'ringan' ? 2 : 4))); }
  showSettings();
}
function toGarage() {
  screen = 'garage'; audio.motor(0, false, false, false); release(); $('result').hidden = $('pause').hidden = $('hud').hidden = true; $('select').hidden = false;
  sizeGarage(); showPick(); last = performance.now(); run(garageLoop);
}
const tile = (k, x) => `<button type="button" data-${k}="${x.id}" aria-pressed="false"><canvas id="pic-${x.id}" width="144" height="144" aria-hidden="true"></canvas><span>${x.name}</span></button>`;
$('drivers').innerHTML = DRIVERS.map((d) => tile('driver', d)).join(''); $('karts').innerHTML = KARTS.map((k) => tile('kart', k)).join('');
document.addEventListener('click', (e) => {
  const b = e.target.closest('button'); if (!b) return;
  for (const k of ['driver', 'kart', 'diff']) if (b.dataset[k]) choose(k, b.dataset[k]);
  if (b.dataset.gfx) setGfx(b.dataset.gfx);
  if (b.id === 'go' || b.id === 'again') startRace();
  if (b.id === 'restart') { newRace(); last = performance.now(); $('race').focus(); }
  if (b.id === 'resume') setPause(false);
  if (b.id === 'pausebtn') setPause(true);
  if (b.id === 'back' || b.id === 'back2') toGarage();
  if (b.id === 'o-sound') { state.sound = !state.sound; audio.unlock(); audio.setMuted(!state.sound); save(); showSettings(); }
  if (b.id === 'o-gas') { state.autoGas = !state.autoGas; save(); showSettings(); }
  if (b.id === 'o-fps') { state.fps = !state.fps; save(); showSettings(); if (!state.fps) $('fps').textContent = ''; }
});
// garage: drag to turn, wheel to move closer
{ let at = null; const c = $('garage');
  c.addEventListener('pointerdown', (e) => { c.setPointerCapture(e.pointerId); at = [e.clientX, e.clientY]; });
  c.addEventListener('pointermove', (e) => { if (!at || !stage) return; stage.drag(e.clientX - at[0], e.clientY - at[1]); at = [e.clientX, e.clientY]; });
  for (const n of ['pointerup', 'pointercancel']) c.addEventListener(n, () => { at = null; });
  c.addEventListener('wheel', (e) => { if (!stage) return; e.preventDefault(); stage.zoom = Math.min(1.35, Math.max(0.5, stage.zoom * Math.exp(e.deltaY * 0.0012))); }, { passive: false });
}
new ResizeObserver(() => { if (screen === 'garage') sizeGarage(); fit(); }).observe(document.body);
new ResizeObserver(() => { if (screen === 'garage') sizeGarage(); }).observe($('dock'));
document.body.classList.toggle('touch', coarse);
addEventListener('touchstart', () => document.body.classList.add('touch'), { once: true, passive: true });

const hot = window.claude?.hot; hot?.snapshot?.(() => ({ ...state }));
let booted = false;
const boot = (saved) => { if (booted) return; booted = true; restore(saved); startGarage().catch((e) => { console.error(e); fail('Ada yang gagal dimuat. Coba muat ulang halaman ini.'); }); };
if (hot?.ready) hot.ready(boot); else boot(hot?.data);

/* a small window into the game for automated checks */
window.kartGame = { get screen() { return screen; }, get race() { return race; }, get me() { return me; }, get level() { return world?.level; }, get world() { return world; }, setGfx,
  bench(level, frames = 4) { const gl = renderer.getContext(), one = new Uint8Array(4), info = world.info(); world.setLevel(level); info.autoReset = false; let t = 0; for (let i = 0; i <= frames; i++) { if (i === 1) t = performance.now(); info.reset(); world.step(race, view, STEP); world.draw(); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, one); } const out = { level, ms: Math.round((performance.now() - t) / frames), calls: info.render.calls, triangles: info.render.triangles, size: [renderer.domElement.width, renderer.domElement.height] }; info.autoReset = true; return out; }, skip(seconds) { if (!race) return; for (let i = 0; i < seconds / STEP; i++) { stepRace(race); for (const e of race.events) react(e); race.events.length = 0; lapWatch(); } prev.forEach((p, i) => Object.assign(p, race.racers[i])); acc = 0; world.reset(); } };
