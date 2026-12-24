// Phone controls, shared by the game and anything else that steers: a stick on the left, round buttons on
// the right, and a screen that is always landscape (turned by hand if the phone won't turn it).
const coarse = () => matchMedia('(pointer: coarse)').matches;
let turned = false;

/** where a pointer is, measured inside the (possibly turned) screen */
export const local = (e) => (turned ? { x: e.clientY, y: innerWidth - e.clientX } : { x: e.clientX, y: e.clientY });

export function keepLandscape(onChange) {
  const fit = () => {
    turned = coarse() && innerHeight > innerWidth;
    const s = document.body.style;
    s.setProperty('--aw', (turned ? innerHeight : innerWidth) + 'px'); s.setProperty('--ah', (turned ? innerWidth : innerHeight) + 'px'); s.setProperty('--vw', innerWidth + 'px');
    document.body.classList.toggle('turned', turned); onChange?.();
  };
  addEventListener('resize', fit); addEventListener('orientationchange', () => setTimeout(fit, 250)); fit();
}
/** call from a tap: full screen and locked landscape where the browser allows it */
export function goLandscape() {
  if (!coarse() || document.fullscreenElement) return;
  try { document.documentElement.requestFullscreen?.({ navigationUI: 'hide' })?.then(() => screen.orientation?.lock?.('landscape'))?.catch(() => {}); } catch { /* not allowed here; the screen is turned by CSS instead */ }
}

const REACH = 46; // how far the stick travels
export function touchPads(root = document) {
  const state = { steer: 0, gas: false, drift: false, brake: false, turbo: 0, item: 0 }, changed = new Set();
  const tell = () => changed.forEach((f) => f());

  const zone = root.querySelector('#stick-zone'), stick = root.querySelector('#stick'), knob = root.querySelector('#knob');
  let thumb = null, from = null;
  const rest = () => { thumb = null; state.steer = 0; stick.style.left = stick.style.top = stick.style.bottom = ''; knob.style.transform = ''; stick.classList.remove('on'); };
  const move = (e) => {
    const p = local(e), dx = p.x - from.x, dy = p.y - from.y, far = Math.hypot(dx, dy), k = far > REACH ? REACH / far : 1;
    knob.style.transform = `translate(${dx * k}px, ${dy * k}px)`;
    const v = Math.max(-1, Math.min(1, dx / REACH)); state.steer = Math.abs(v) < 0.12 ? 0 : v; tell();
  };
  zone.addEventListener('pointerdown', (e) => {
    e.preventDefault(); if (thumb !== null) return; thumb = e.pointerId; zone.setPointerCapture(thumb); from = local(e);
    stick.style.left = from.x + 'px'; stick.style.top = from.y + 'px'; stick.style.bottom = 'auto'; stick.classList.add('on'); move(e);
  });
  zone.addEventListener('pointermove', (e) => { if (e.pointerId === thumb) move(e); });
  for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) zone.addEventListener(n, (e) => { if (e.pointerId === thumb) { rest(); tell(); } });

  // a thumb can slide from button to button, e.g. from GAS to DRIFT and back
  const buttons = [...root.querySelectorAll('[data-pad]')], fingers = new Map();
  const under = (e) => { let best = null, near = 1.15; for (const b of buttons) { const r = b.getBoundingClientRect(), d = Math.hypot(e.clientX - r.left - r.width / 2, e.clientY - r.top - r.height / 2) / (r.width / 2); if (d < near) { near = d; best = b; } } return best; };
  const apply = () => {
    const held = new Set(fingers.values());
    for (const b of buttons) b.classList.toggle('on', held.has(b));
    for (const k of ['gas', 'drift', 'brake']) state[k] = [...held].some((b) => b.dataset.pad === k);
    tell();
  };
  const enter = (id, b) => { if (!b || fingers.get(id) === b) return; fingers.set(id, b); const k = b.dataset.pad; if (k === 'turbo' || k === 'item') state[k]++; apply(); };
  for (const b of buttons) {
    b.addEventListener('pointerdown', (e) => { e.preventDefault(); b.setPointerCapture(e.pointerId); enter(e.pointerId, b); });
    b.addEventListener('pointermove', (e) => { if (fingers.has(e.pointerId)) enter(e.pointerId, under(e)); });
    for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) b.addEventListener(n, (e) => { if (fingers.delete(e.pointerId)) apply(); });
  }
  return { state, onChange: (f) => changed.add(f), release() { fingers.clear(); rest(); apply(); } };
}
