// All sound is made on the spot with WebAudio, so there are no files to load.
import { createBand, stepTime } from './music.js';
import { SONGS } from './songs.js';

let ctx = null, master, engine, engineGain, engineFilter, hiss, hissGain, rumbleGain, noise, muted = false;
// music: which song is wanted, and where in it we are
let band, tunes, tune = null, at = 0, next = 0, rate = 1, held = false, musicOn = true;
const MUSIC = 0.55;

export function unlock() {
  if (ctx) { if (ctx.state === 'suspended') ctx.resume().catch(() => {}); return; }
  const A = window.AudioContext || window.webkitAudioContext; if (!A) return;
  try {
    ctx = new A();
    master = ctx.createGain(); master.gain.value = muted ? 0 : 0.7; master.connect(ctx.destination);
    engine = ctx.createOscillator(); engine.type = 'sawtooth'; engine.frequency.value = 55;
    engineFilter = ctx.createBiquadFilter(); engineFilter.type = 'lowpass'; engineFilter.frequency.value = 500;
    engineGain = ctx.createGain(); engineGain.gain.value = 0;
    engine.connect(engineFilter).connect(engineGain).connect(master); engine.start();
    const n = ctx.sampleRate, buf = noise = ctx.createBuffer(1, n, n), d = buf.getChannelData(0); for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
    hiss = ctx.createBufferSource(); hiss.buffer = buf; hiss.loop = true;
    const band_ = ctx.createBiquadFilter(); band_.type = 'bandpass'; band_.frequency.value = 2600; band_.Q.value = 0.8;
    hissGain = ctx.createGain(); hissGain.gain.value = 0;
    hiss.connect(band_).connect(hissGain).connect(master); hiss.start();
    const low = ctx.createBiquadFilter(); low.type = 'lowpass'; low.frequency.value = 190; // the ground under the wheels, off the road
    rumbleGain = ctx.createGain(); rumbleGain.gain.value = 0; hiss.connect(low).connect(rumbleGain).connect(master);
    tunes = ctx.createGain(); tunes.gain.value = musicOn ? MUSIC : 0; tunes.connect(master);
    band = createBand(ctx, tunes);
    setInterval(pump, 90);
    document.addEventListener('visibilitychange', () => { (document.hidden ? ctx.suspend() : ctx.resume()).catch(() => {}); });
  } catch { ctx = null; }
}
// notes are booked a little ahead of the clock, so a busy frame doesn't make the tune stumble
function pump() {
  if (!ctx || !tune || held || muted || !musicOn || ctx.state !== 'running') return;
  const now = ctx.currentTime; if (next < now - 0.05) next = now + 0.05;
  while (next < now + 0.4) { band(SONGS[tune], at++, next); next += stepTime(SONGS[tune], rate); }
}
/** play this song from the top (null = silence). Asking for the one already playing changes nothing. */
export function song(name, delay = 0) { if (name === tune) return; tune = name; at = 0; rate = 1; held = false; next = ctx ? ctx.currentTime + 0.08 + delay : 0; }
export function hold(v) { held = v; }
export function tempo(v) { rate = v; }
export function setMusic(v) { musicOn = v; if (tunes) tunes.gain.value = v ? MUSIC : 0; }
export function setMuted(v) { muted = v; if (ctx) master.gain.value = v ? 0 : 0.7; }
export function motor(speed, drifting, boosting, on, rough = false) {
  if (!ctx) return;
  const t = ctx.currentTime, v = Math.abs(speed), gear = (v % 9) / 9;
  engine.frequency.setTargetAtTime(48 + v * 2.4 + gear * 22 + (boosting ? 26 : 0), t, 0.05);
  engineFilter.frequency.setTargetAtTime(320 + v * 26 + (boosting ? 500 : 0), t, 0.08);
  engineGain.gain.setTargetAtTime(on ? 0.05 + Math.min(1, v / 26) * 0.05 : 0, t, 0.08);
  hissGain.gain.setTargetAtTime(on && drifting ? 0.07 : 0, t, 0.05);
  rumbleGain.gain.setTargetAtTime(on && rough ? Math.min(1, v / 18) * 0.5 : 0, t, 0.06);
}
function tone(freq, dur, { type = 'square', gain = 0.12, to = null, when = 0 } = {}) {
  if (!ctx) return;
  const t = ctx.currentTime + when, o = ctx.createOscillator(), g = ctx.createGain();
  o.type = type; o.frequency.setValueAtTime(freq, t); if (to) o.frequency.exponentialRampToValueAtTime(to, t + dur);
  g.gain.setValueAtTime(gain, t); g.gain.exponentialRampToValueAtTime(0.0008, t + dur);
  o.connect(g).connect(master); o.start(t); o.stop(t + dur + 0.02);
}
/* A burst of filtered noise: crunches, thuds and whooshes. */
function burst(dur, { freq = 900, to = null, type = 'bandpass', gain = 0.2, when = 0, q = 0.9 } = {}) {
  if (!ctx) return;
  const t = ctx.currentTime + when, src = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
  src.buffer = noise; f.type = type; f.Q.value = q; f.frequency.setValueAtTime(freq, t); if (to) f.frequency.exponentialRampToValueAtTime(to, t + dur);
  g.gain.setValueAtTime(gain, t); g.gain.exponentialRampToValueAtTime(0.0008, t + dur);
  src.connect(f).connect(g).connect(master); src.start(t, Math.random() * 0.4); src.stop(t + dur + 0.02);
}
export const sfx = {
  count: () => tone(440, 0.18),
  go: () => tone(880, 0.5),
  boost: (level = 1) => tone(180 + level * 70, 0.45, { type: 'sawtooth', to: 700 + level * 200, gain: 0.13 }),
  miss: () => tone(160, 0.2, { to: 90 }),
  pickup: () => { burst(0.16, { freq: 3200, to: 900, gain: 0.22 }); [660, 880, 1320].forEach((f, i) => tone(f, 0.09, { when: 0.05 + i * 0.06, type: 'triangle', gain: 0.16 })); },
  throw: () => { burst(0.3, { freq: 500, to: 2600, gain: 0.16 }); tone(900, 0.25, { to: 250, type: 'triangle', gain: 0.15 }); },
  drop: () => tone(300, 0.18, { to: 120, type: 'triangle', gain: 0.16 }),
  hit: () => { burst(0.35, { freq: 1400, to: 200, type: 'lowpass', gain: 0.4 }); tone(220, 0.5, { to: 50, type: 'sawtooth', gain: 0.2 }); },
  /* your shot, trap or ram got someone */
  tag: () => [988, 1319, 1976].forEach((f, i) => tone(f, i === 2 ? 0.22 : 0.08, { when: i * 0.07, gain: 0.09 })),
  bump: () => { burst(0.12, { freq: 500, type: 'lowpass', gain: 0.3 }); tone(110, 0.1, { to: 60, type: 'triangle', gain: 0.18 }); },
  /* kart against kart */
  knock: () => { burst(0.09, { freq: 1800, gain: 0.22 }); tone(170, 0.09, { to: 80, type: 'square', gain: 0.1 }); tone(240, 0.07, { when: 0.05, to: 120, type: 'square', gain: 0.07 }); },
  /* an Extrajoss: a charge-up and a little fanfare */
  joss: () => { burst(0.7, { freq: 300, to: 5200, gain: 0.24, q: 3 }); tone(110, 0.55, { type: 'sawtooth', to: 880, gain: 0.16 }); [523, 784, 1047, 1568].forEach((f, i) => tone(f, i === 3 ? 0.35 : 0.1, { when: 0.3 + i * 0.09, gain: 0.11 })); },
  /* something broken through while on an Extrajoss */
  smash: () => { burst(0.25, { freq: 2600, to: 400, gain: 0.34 }); tone(160, 0.18, { to: 60, type: 'square', gain: 0.14 }); },
  shortcut: () => { burst(0.45, { freq: 600, to: 3600, gain: 0.2 }); [880, 1175, 1760].forEach((f, i) => tone(f, 0.1, { when: 0.1 + i * 0.08, type: 'triangle', gain: 0.13 })); },
  lap: () => [523, 784].forEach((f, i) => tone(f, 0.16, { when: i * 0.11 })),
  finish: () => [523, 659, 784, 1047].forEach((f, i) => tone(f, i === 3 ? 0.5 : 0.14, { when: i * 0.13 })),
  win: () => [[523, 0], [523, .14], [523, .28], [659, .42], [784, .7], [659, .92], [1047, 1.1]].forEach(([f, when]) => tone(f, when > 1 ? 0.8 : 0.16, { when, gain: 0.1 })),
  ready: () => tone(1180, 0.12, { type: 'triangle', to: 1760, gain: 0.14 }),
  pass: () => [784, 1175].forEach((f, i) => tone(f, 0.08, { when: i * 0.06, type: 'triangle', gain: 0.12 })),
  click: () => tone(620, 0.06, { type: 'triangle', to: 840, gain: 0.1 }),
};
