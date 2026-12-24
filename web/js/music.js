// Plays songs.js with a few home-made instruments. Works on any AudioContext, so it can also be
// rendered to a file (renderSong) to listen to or check.
import { SONGS, FORM } from './songs.js';

const hz = (midi) => 440 * 2 ** ((midi - 69) / 12);
const pitch = (song, degree) => { const n = song.scale.length, i = ((degree % n) + n) % n; return song.root + song.scale[i] + 12 * Math.floor(degree / n); };
export const stepTime = (song, rate = 1) => 60 / (song.bpm * rate) / 4;

export function createBand(ctx, out) {
  const buf = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate), d = buf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;

  function env(t, dur, gain, attack = 0.004) {
    const g = ctx.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(gain, t + attack); g.gain.exponentialRampToValueAtTime(0.0001, t + dur); g.connect(out); return g;
  }
  function osc(type, freq, t, dur, gain, { to = null, attack } = {}) {
    const o = ctx.createOscillator(); o.type = type; o.frequency.setValueAtTime(freq, t); if (to) o.frequency.exponentialRampToValueAtTime(to, t + dur * 0.7);
    o.connect(env(t, dur, gain, attack)); o.start(t); o.stop(t + dur + 0.02);
  }
  function noise(t, dur, gain, type, freq) {
    const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(); s.buffer = buf; f.type = type; f.frequency.value = freq;
    s.connect(f).connect(env(t, dur, gain, 0.002)); s.start(t, Math.random() * 0.5); s.stop(t + dur + 0.02);
  }
  const voices = {
    bell(f, t) { osc('sine', f, t, 0.7, 0.16); osc('sine', f * 2.01, t, 0.4, 0.06); osc('sine', f * 3, t, 0.2, 0.035); },
    marimba(f, t) { osc('sine', f, t, 0.34, 0.22); osc('sine', f * 3.98, t, 0.07, 0.07); },
    gamelan(f, t) { osc('sine', f, t, 0.55, 0.14); osc('sine', f * 1.007, t, 0.55, 0.08); osc('sine', f * 2.76, t, 0.16, 0.07); },
    bass(f, t, len) { osc('triangle', f, t, len, 0.24); osc('square', f, t, len * 0.5, 0.025); },
  };
  const drums = {
    kick: (t) => osc('sine', 140, t, 0.2, 0.4, { to: 45 }),
    snare: (t) => { noise(t, 0.13, 0.16, 'bandpass', 1900); osc('triangle', 210, t, 0.08, 0.08); },
    hat: (t) => noise(t, 0.045, 0.07, 'highpass', 7500),
    sleigh: (t, i) => { noise(t, 0.09, i % 4 ? 0.04 : 0.07, 'highpass', 6000); osc('sine', 4200, t, 0.05, 0.008); },
    shaker: (t, i) => noise(t, 0.04, i % 4 === 2 ? 0.07 : 0.028, 'highpass', 5200),
    kendang: (t, i, hit) => (hit === 'k' ? noise(t, 0.06, 0.2, 'bandpass', 900) : osc('sine', 190, t, 0.22, 0.26, { to: 95 })),
  };

  /* everything that sounds on step n (counted in 16ths from the start of the song) */
  return function step(song, n, t) {
    const i = n % 16, bar = Math.floor(n / 16), part = song[FORM[Math.floor(bar / 4) % FORM.length]], at = bar % 4, chord = part.chords[at], len = stepTime(song);
    const note = part.melody[at].split(' ')[i];
    if (note !== '.') voices[song.lead](hz(pitch(song, Number(note)) + 12), t);
    const low = song.bass.split(' ')[i];
    if (low !== '.') voices.bass(hz(pitch(song, chord) - 12 + (low === 'f' ? 7 : low === 'o' ? 12 : 0)), t, len * 2.2);
    if (song.pad && i === 0) for (const k of [0, 2, 4]) osc('triangle', hz(pitch(song, chord + k)), t, len * 15, 0.035, { attack: len * 3 });
    if (song.stab?.[i] === 'x') for (const k of [0, 2, 4]) osc('sine', hz(pitch(song, chord + k) + 12), t, 0.16, 0.05);
    if (song.answer?.split(' ')[i] === 'x') voices.gamelan(hz(pitch(song, chord + (i % 8 === 2 ? 2 : 4)) + 24), t);
    for (const name in song.drums) { const hit = song.drums[name][i]; if (hit && hit !== '.') drums[name](t, i, hit); }
  };
}

/** A stretch of one song, for an OfflineAudioContext. */
export function renderSong(ctx, name, seconds) {
  const out = ctx.createGain(); out.gain.value = 0.6; out.connect(ctx.destination);
  const song = SONGS[name], step = createBand(ctx, out);
  for (let n = 0, t = 0.05; t < seconds - 0.6; n++, t += stepTime(song)) step(song, n, t);
}
