// The phone as a game pad: join a screen's room, pick a driver, then only send button presses.
// The race is drawn on the screen; all this page gets back is a few numbers to show.
import { connect } from './net.js';
import { touchPads, keepLandscape, goLandscape } from './controls.js';
import { DRIVER_LIST, KART_LIST, ITEM_NAMES } from './roster.js';
import { DRIFT } from './sim.js';

const $ = (id) => document.getElementById(id);
const store = {
  get(k, d) { try { return JSON.parse(localStorage.getItem('kart-es:' + k)) ?? d; } catch { return d; } },
  set(k, v) { try { localStorage.setItem('kart-es:' + k, JSON.stringify(v)); } catch { /* private mode */ } },
};
const params = new URLSearchParams(location.search);
const saved = store.get('pilihan', {});
const pick = { driver: saved.driver || 'nara', kart: saved.kart || 'kancil' };
let link = null, code = (params.get('code') || '').toUpperCase(), racing = false, seq = 0, spun = false, you = null;

const pads = touchPads(), touch = pads.state;
function send() {
  if (!link || !racing) return;
  link.send({ k: 'in', q: ++seq, s: Math.round(touch.steer * 100) / 100, g: +touch.gas, b: +touch.brake, d: +touch.drift, tc: touch.turbo, ic: touch.item });
}
pads.onChange(send);
setInterval(send, 100); // so the screen knows this thumb is still here

function chips() {
  const one = (key, x) => `<button type="button" data-${key}="${x.id}" aria-pressed="${pick[key] === x.id}">${x.color ? `<i style="background:${x.color}"></i>` : ''}${x.name}</button>`;
  $('drivers').innerHTML = DRIVER_LIST.map((d) => one('driver', d)).join('');
  $('karts').innerHTML = KART_LIST.map((k) => one('kart', k)).join('');
}
const say = (text) => { $('status').textContent = text; };
function view(name) {
  $('app').classList.toggle('form', name !== 'pad'); // the form needs the keyboard, so it stays upright
  $('join').hidden = name === 'pad'; $('hud').hidden = name !== 'pad';
  if (name !== 'pad') { racing = false; pads.release(); $('paused').hidden = true; }
}
function end(text) {
  link?.close(); link = null; view('join'); say(text);
  $('go').hidden = false; $('go').textContent = 'Coba lagi'; $('codebox').hidden = false;
}

async function join() {
  if (link) return;
  code = $('code').value.trim().toUpperCase(); const name = $('myname').value.trim();
  if (code.length !== 4) return say('Kode ruangannya 4 huruf, lihat di layar utama.');
  store.set('nama', name); goLandscape(); awake(); say('Menyambung…'); $('go').hidden = true;
  try {
    link = await connect((m) => {
      if (m.t === 'joined') link.send({ k: 'hello', name, ...pick });
      else if (m.t === 'error') end(m.why === 'nocode' ? 'Kodenya nggak ketemu. Cek lagi di layar utama.' : 'Ruangannya udah penuh.');
      else if (m.t === 'closed') end('Layar utama nutup ruangannya.');
      else if (m.t === 'msg' && m.d) hear(m.d);
    }, () => end('Sambungan putus.'));
    link.join(code);
  } catch { end('Server nggak bisa dihubungi. Cek Wi-Fi.'); }
}

function hear(d) {
  if (d.k === 'lobby') {
    if (d.mode !== 'stik') return location.replace('./?join=' + encodeURIComponent(code));
    you = d.you; $('myname').disabled = true; pick.driver = you.driver; pick.kart = you.kart; chips(); $('codebox').hidden = true; $('go').hidden = true;
    say(d.racing ? 'Balapan lagi jalan. Kamu ikut di ronde berikutnya.' : `Masuk! ${d.players.length} pemain. Tunggu layar utama mulai.`);
  } else if (d.k === 'full') end('Ruangannya udah penuh.');
  else if (d.k === 'go') {
    racing = true; spun = false; view('pad'); $('hud').style.setProperty('--who', DRIVER_LIST.find((x) => x.id === you?.driver)?.color || '#dff1ff');
    $('who').textContent = you ? `${you.name} · ${DRIVER_LIST.find((x) => x.id === you.driver)?.name}` : '';
    $('place').textContent = $('lap').textContent = ''; $('news').textContent = 'Lihat layar utama'; goLandscape(); send();
  } else if (d.k === 'hud' && racing) show(d);
  else if (d.k === 'pause') $('paused').hidden = !d.v;
  else if (d.k === 'wait') { view('join'); say('Masuk! Tunggu layar utama mulai lagi.'); }
}

function show(h) {
  $('place').textContent = `${h.place}/${h.of}`;
  $('lap').textContent = h.done ? '' : `Lap ${h.lap}/${h.laps}`;
  $('news').textContent = h.done ? `Finis ke-${h.place}!` : h.time < 0 ? 'Siap-siap…' : h.spin ? 'Kena!' : '';
  const item = h.item ? ITEM_NAMES[h.item] : null, b = $('t-item');
  b.dataset.kind = h.item || ''; $('t-item-icon').textContent = item ? item[1] : ''; $('t-item-name').textContent = item ? item[0] : 'Kosong';
  const m = $('meter'); m.hidden = !h.drift; if (h.drift) { m.firstElementChild.style.width = Math.min(100, h.charge * 100) + '%'; m.dataset.state = !h.ready ? 'off' : h.charge >= DRIFT.zone ? 'ready' : 'fill'; }
  if (h.spin && !spun) navigator.vibrate?.(250);
  spun = h.spin;
}

// keep the phone from dozing off in the middle of a race
function awake() { navigator.wakeLock?.request('screen').catch(() => {}); }
document.addEventListener('visibilitychange', () => { if (document.hidden) { pads.release(); send(); } else if (link) awake(); });

document.addEventListener('click', (e) => {
  const b = e.target.closest('button'); if (!b) return;
  for (const key of ['driver', 'kart']) if (b.dataset[key]) { pick[key] = b.dataset[key]; store.set('pilihan', { ...store.get('pilihan', {}), ...pick }); chips(); link?.send({ k: 'pick', ...pick }); }
  if (b.id === 'go') join();
  if (b.id === 'leave') location.reload();
});
$('hud').addEventListener('contextmenu', (e) => e.preventDefault());

keepLandscape();
chips(); view('join');
$('code').value = code; $('codebox').hidden = code.length === 4; $('myname').value = store.get('nama', '');
