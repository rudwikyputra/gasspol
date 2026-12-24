// All sound is made on the spot with WebAudio, so there are no files to load.
let ctx = null, master, engine, engineGain, engineFilter, hiss, hissGain, muted = false;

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
    const n = ctx.sampleRate, buf = ctx.createBuffer(1, n, n), d = buf.getChannelData(0); for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
    hiss = ctx.createBufferSource(); hiss.buffer = buf; hiss.loop = true;
    const band = ctx.createBiquadFilter(); band.type = 'bandpass'; band.frequency.value = 2600; band.Q.value = 0.8;
    hissGain = ctx.createGain(); hissGain.gain.value = 0;
    hiss.connect(band).connect(hissGain).connect(master); hiss.start();
  } catch { ctx = null; }
}
export function setMuted(v) { muted = v; if (ctx) master.gain.value = v ? 0 : 0.7; }
export function motor(speed, drifting, boosting, on) {
  if (!ctx) return;
  const t = ctx.currentTime, v = Math.abs(speed), gear = (v % 9) / 9;
  engine.frequency.setTargetAtTime(48 + v * 2.4 + gear * 22 + (boosting ? 26 : 0), t, 0.05);
  engineFilter.frequency.setTargetAtTime(320 + v * 26 + (boosting ? 500 : 0), t, 0.08);
  engineGain.gain.setTargetAtTime(on ? 0.05 + Math.min(1, v / 26) * 0.05 : 0, t, 0.08);
  hissGain.gain.setTargetAtTime(on && drifting ? 0.07 : 0, t, 0.05);
}
function tone(freq, dur, { type = 'square', gain = 0.12, to = null, when = 0 } = {}) {
  if (!ctx) return;
  const t = ctx.currentTime + when, o = ctx.createOscillator(), g = ctx.createGain();
  o.type = type; o.frequency.setValueAtTime(freq, t); if (to) o.frequency.exponentialRampToValueAtTime(to, t + dur);
  g.gain.setValueAtTime(gain, t); g.gain.exponentialRampToValueAtTime(0.0008, t + dur);
  o.connect(g).connect(master); o.start(t); o.stop(t + dur + 0.02);
}
export const sfx = {
  count: () => tone(440, 0.18),
  go: () => tone(880, 0.5),
  boost: (level = 1) => tone(180 + level * 70, 0.45, { type: 'sawtooth', to: 700 + level * 200, gain: 0.13 }),
  miss: () => tone(160, 0.2, { to: 90 }),
  pickup: () => [660, 880, 1320].forEach((f, i) => tone(f, 0.09, { when: i * 0.06, type: 'triangle', gain: 0.16 })),
  throw: () => tone(900, 0.25, { to: 250, type: 'triangle', gain: 0.15 }),
  drop: () => tone(300, 0.18, { to: 120, type: 'triangle', gain: 0.16 }),
  hit: () => tone(220, 0.5, { to: 50, type: 'sawtooth', gain: 0.2 }),
  bump: () => tone(110, 0.1, { to: 60, type: 'triangle', gain: 0.18 }),
  lap: () => [523, 784].forEach((f, i) => tone(f, 0.16, { when: i * 0.11 })),
  finish: () => [523, 659, 784, 1047].forEach((f, i) => tone(f, i === 3 ? 0.5 : 0.14, { when: i * 0.13 })),
};
