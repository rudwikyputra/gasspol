// The Adventure screens: level map, story, result card, and the small goal meter in a race.
// Reads the level data and a progress object; the app decides what happens after each button.
import { CHAPTERS, LEVELS } from './chapters.js';
import { describeGoal, starGoals } from './goals.js';
import { trackById } from '../tracks/index.js';
import { DRIVER_LIST, KART_LIST } from '../roster.js';

const DRIVER = Object.fromEntries(DRIVER_LIST.map((d) => [d.id, d]));
const KART = Object.fromEntries(KART_LIST.map((k) => [k.id, k.name]));
const KIND = { race: 'Balapan', duel: 'Duel', time: 'Lawan waktu', coins: 'Kumpulin koin', lava: 'Bonus: Kabur dari lahar', bakso: 'Bonus: Antar bakso', chase: 'Bonus: Kejar pencuri' };

const svg = (body, box = 24) => `<svg viewBox="0 0 ${box} ${box}" aria-hidden="true" focusable="false">${body}</svg>`;
const STAR = svg('<path d="M12 1.8l3.1 6.5 7.1.9-5.2 4.9 1.3 7.1L12 17.7l-6.3 3.5L7 14.1 1.8 9.2l7.1-.9z" fill="currentColor"/>');
const COIN = svg('<circle cx="12" cy="12" r="10" fill="#e8952c"/><circle cx="12" cy="12" r="7.6" fill="#ffd25e"/><path d="M12 7.2v9.6M9.4 9.2h3.6a1.9 1.9 0 010 3.8H10m0 0h3.4a1.9 1.9 0 010 1.9H9.4" stroke="#8a4c08" stroke-width="1.7" fill="none" stroke-linecap="round"/>');
const LOCK = svg('<path d="M7.5 10V7.5a4.5 4.5 0 019 0V10" fill="none" stroke="currentColor" stroke-width="2.4"/><rect x="5" y="10" width="14" height="10.5" rx="2.5" fill="currentColor"/>');
const BACK = svg('<path d="M14.5 5l-7 7 7 7" fill="none" stroke="currentColor" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round"/>');
const SHOP = svg('<path d="M4 9.5h16l-1.2 10.7H5.2zM8 9.5V8a4 4 0 018 0v1.5" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linejoin="round" stroke-linecap="round"/>');
const FLAG = svg('<path d="M5 22V3" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/><path d="M6 3.5h13l-3 4.2 3 4.3H6z" fill="currentColor"/>');
const GIFT = svg('<path d="M4 11h16v9.5H4zM3 7h18v4H3zM12 7v13.5M12 7C7 7 6.500 2.500 9 2.500S12 7 12 7s.5-4.500 3-4.500S17 7 12 7" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linejoin="round"/>');
const MARK = {
  duel: '<b>VS</b>',
  time: svg('<circle cx="12" cy="13.500" r="7.800" fill="none" stroke="currentColor" stroke-width="2.4"/><path d="M12 9.500v4l2.600 1.700M9.500 2.500h5" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/>'),
  coins: COIN,
  lava: svg('<path d="M12.500 1.800c1 4.400 6 6.200 6 12.200a6.500 6.500 0 01-13 0c0-3 1.700-4.500 2.700-6.500.8 1.600 1.300 2.300 2.300 2.800.9-2.800.7-5.500 2-8.500z" fill="currentColor"/>'),
  bakso: svg('<path d="M2.500 12h19c0 5-3.500 9-9.500 9s-9.500-4-9.500-9z" fill="currentColor"/><circle cx="8.500" cy="9" r="2.700" fill="currentColor"/><circle cx="14.500" cy="8.500" r="3" fill="currentColor"/>'),
  chase: svg('<circle cx="12" cy="12" r="8.500" fill="none" stroke="currentColor" stroke-width="2.3"/><circle cx="12" cy="12" r="3" fill="currentColor"/><path d="M12 1v5M12 18v5M1 12h5M18 12h5" stroke="currentColor" stroke-width="2.3"/>'),
};
const HELMET = svg('<rect width="100" height="100" fill="#39455f"/><path d="M18 100c2-15 14-20 32-20s30 5 32 20z" fill="#11151f"/><path d="M50 12c24 0 36 16 36 38 0 14-3 24-8 32H22c-5-8-8-18-8-32 0-22 12-38 36-38z" fill="#171b27"/><path d="M20 42c10-5 50-5 60 0 2 8 1 15-3 21-14 4-40 4-54 0-4-6-5-13-3-21z" fill="#05070c"/><path d="M27 46c8-3 18-3.500 24-3.500L38 60c-5 0-9-.5-12-1.500-1-4-1-8 1-12.500z" fill="#5d7096" opacity=".55"/><path d="M30 24c5-5 12-7 19-7" stroke="#5a6684" stroke-width="4" fill="none" stroke-linecap="round"/>', 100);
const PLUG = svg('<rect width="100" height="100" fill="#234a6e"/><circle cx="50" cy="50" r="37" fill="#2f6390"/><g transform="rotate(24 50 50)"><rect x="45" y="10" width="10" height="9" rx="2" fill="#c98a20"/><path d="M41 19h18l3 26H38z" fill="#fff3d6"/><path d="M40.500 27h19M39.700 34h20.600" stroke="#e2c48b" stroke-width="2.500"/><rect x="32" y="45" width="36" height="11" rx="2.500" fill="#ffc54a"/><path d="M39 56h22v20H39z" fill="#e8a52e"/><path d="M39 61h22M39 66h22M39 71h22" stroke="#a96c12" stroke-width="2"/><path d="M50 76v6M59 76v11H49" stroke="#ffe3a0" stroke-width="3" fill="none"/></g>', 100);

const el = (cls, html = '', tag = 'div') => { const n = document.createElement(tag); n.className = cls; n.innerHTML = html; return n; };
const btn = (cls, html, label) => { const b = el(cls, html, 'button'); b.type = 'button'; if (label) b.setAttribute('aria-label', label); return b; };
const span = (cls, text) => { const n = el(cls, '', 'span'); n.textContent = text; return n; };
const calm = () => matchMedia('(prefers-reduced-motion:reduce)').matches;
const num = (n) => Number(n || 0).toLocaleString('id-ID');
const clock = (t) => { const c = Math.round(t * 100), m = Math.floor(c / 6000), s = (c % 6000) / 100; return `${m}:${s < 10 ? '0' : ''}${s.toFixed(2).replace('.', ',')}`; };
const starRow = (n) => { const r = el('adv-stars', STAR.repeat(3), 'span'); [...r.children].forEach((s, i) => s.classList.toggle('on', i < n)); return r; };
const speaker = (who) => who === 'narator' ? 'Cerita' : who === 'helmhitam' ? 'Si Helm Hitam' : DRIVER[who]?.name || who;
function face(who) {
  const f = el('adv-face');
  if (DRIVER[who]) { const i = document.createElement('img'); i.src = `img/pick/${who}.webp`; i.alt = ''; i.width = i.height = 320; f.append(i); f.style.setProperty('--who', DRIVER[who].color); }
  else f.innerHTML = who === 'helmhitam' ? HELMET : PLUG;
  return f;
}

// what to aim for next: passing first, then one more star each time
const starLine = (level, stars) => `Bintang ${stars + 1}: ${starGoals(level, trackById(level.track).rules)[stars]}`;

/* ---------- where the road goes ---------- */
// x in pixels, y in percent of the map height, so the road fits any screen
const SIGN = 250, STEP = 104, TAIL = 40, WAVE = [62, 42, 34, 52, 64, 48, 35, 44];
function layout() {
  const zones = [], points = []; let x = 0;
  for (const c of CHAPTERS) {
    const z = { c, x, w: SIGN + c.levels.length * STEP + TAIL };
    points.push({ x, y: 78 }, { x: x + 125, y: 82 });
    c.levels.forEach((level, i) => points.push({ x: x + SIGN + i * STEP, y: WAVE[i % WAVE.length], level }));
    zones.push(z); x += z.w;
  }
  points.push({ x, y: 78 });
  return { zones, points, width: x };
}
function curve(p) {
  const n = (v) => +v.toFixed(1); let d = `M${n(p[0].x)} ${n(p[0].y)}`;
  for (let i = 0; i < p.length - 1; i++) {
    const a = p[i - 1] || p[i], b = p[i], c = p[i + 1], e = p[i + 2] || c;
    d += `C${n(b.x + (c.x - a.x) / 6)} ${n(b.y + (c.y - a.y) / 6)} ${n(c.x - (e.x - b.x) / 6)} ${n(c.y - (e.y - b.y) / 6)} ${n(c.x)} ${n(c.y)}`;
  }
  return d;
}

export function createAdventureUI(root, { onPlay, onClose, onShop } = {}) {
  const box = el('adv'); root.append(box);
  let screen = null, shownAt = 0, selected = null, timer = 0;
  const fresh = () => performance.now() - shownAt < 350; // a tap meant for the previous screen
  const inert = (s, v) => { s.hidden = !v; };

  /* ---------- map ---------- */
  const map = el('adv-map', `
    <div class="adv-top">
      <button type="button" class="adv-back" aria-label="Balik ke garasi">${BACK}<span>Garasi</span></button>
      <h2>Busi Emas</h2>
      <div class="adv-tabs" role="group" aria-label="Lompat ke bab"></div>
      <span class="adv-purse"><span class="adv-pill adv-total">${STAR}<b></b></span><span class="adv-pill adv-coins">${COIN}<b></b></span></span>
      <button type="button" class="adv-shop" aria-label="Buka toko">${SHOP}<span>Toko</span></button>
    </div>
    <div class="adv-scroll"><div class="adv-world"></div></div>
    <div class="adv-info"><div class="adv-who"></div><div class="adv-about" aria-live="polite"><p class="adv-meta"></p><h3></h3><p class="adv-goal">${FLAG}<span></span></p></div><button type="button" class="primary adv-play">Main</button></div>`, 'section');
  map.setAttribute('aria-label', 'Peta Adventure');
  const $ = (s) => map.querySelector(s);
  const scroll = $('.adv-scroll'), worldBox = $('.adv-world'), tabs = $('.adv-tabs'), play = $('.adv-play');
  const plan = layout(), at = new Map(plan.points.filter((p) => p.level).map((p) => [p.level.id, p])), nodes = new Map();
  let progress = null;

  worldBox.style.width = plan.width + 'px';
  for (const z of plan.zones) {
    const s = el('adv-zone', `<img src="img/track/${z.c.track}.webp" alt="" draggable="false">`);
    s.dataset.track = z.c.track; s.style.left = z.x + 'px'; s.style.width = z.w + 'px';
    const sign = el('adv-sign'); sign.append(span('adv-no', `Bab ${z.c.no}`), el('adv-title', '', 'strong'), el('adv-sum', '', 'span'));
    sign.querySelector('.adv-title').textContent = z.c.title; s.append(sign); worldBox.append(s); z.el = s;
    const t = btn('', String(z.c.no), `Bab ${z.c.no}: ${z.c.title}`);
    t.onclick = () => { const l = z.c.levels; select(l.find((v) => progress.isOpen(v.id) && !progress.levelStars(v.id)) || (progress.isOpen(l[0].id) && progress.levelStars(l[0].id) ? l[l.length - 1] : l[0])); };
    tabs.append(t); z.tab = t;
  }
  const road = el('', `<svg class="adv-road" viewBox="0 0 ${plan.width} 100" preserveAspectRatio="none" aria-hidden="true"><path class="edge" d="${curve(plan.points)}"/><path class="tar" d="${curve(plan.points)}"/><path class="gone"/><path class="dash" d="${curve(plan.points)}"/></svg>`).firstChild;
  road.style.width = plan.width + 'px'; worldBox.append(road);
  const gone = road.querySelector('.gone');
  const list = el('adv-levels'); list.setAttribute('role', 'group'); list.setAttribute('aria-label', 'Level'); worldBox.append(list);
  for (const { level, x, y } of at.values()) {
    const b = btn('adv-node', ''); b.style.left = x + 'px'; b.style.top = y + '%';
    b.dataset.kind = level.kind; if (level.bonus || ['lava', 'bakso', 'chase'].includes(level.kind)) b.dataset.bonus = '';
    b.onclick = () => select(level); list.append(b); nodes.set(level.id, b);
  }
  const pin = el('adv-pin'); list.append(pin);

  const labelOf = (l) => { const c = CHAPTERS.find((v) => v.id === l.chapter); return `${c.no}-${c.levels.indexOf(l) + 1}`; };
  const scrollTo = (x, soft) => scroll.scrollTo({ left: x - scroll.clientWidth / 2, behavior: soft && !calm() ? 'smooth' : 'auto' });
  function select(level, soft = true) {
    const had = [...nodes.values()].includes(document.activeElement);
    selected = level;
    for (const [id, b] of nodes) { const on = id === level.id; b.setAttribute('aria-pressed', on); b.tabIndex = on ? 0 : -1; }
    const open = progress.isOpen(level.id), done = progress.levelStars(level.id), track = trackById(level.track);
    for (const z of plan.zones) z.tab.setAttribute('aria-pressed', z.c.id === level.chapter);
    $('.adv-who').replaceChildren(face(level.driver));
    const rival = level.kind === 'duel' && level.rivals[0];
    const versus = rival ? ` lawan ${rival.look?.hat === 'helm-hitam' ? 'Si Helm Hitam' : DRIVER[rival.id]?.name || ''}` : '';
    $('.adv-meta').textContent = [labelOf(level), KIND[level.kind] + versus, track.name, `${level.laps} lap`, `${DRIVER[level.driver]?.name} naik ${KART[level.kart]}`].join(' · ');
    $('h3').textContent = level.title;
    $('.adv-goal').classList.toggle('shut', !open);
    $('.adv-goal>span').textContent = open ? (done > 0 && done < 3 ? starLine(level, done) : describeGoal(level, track.rules)) : 'Masih kekunci. Lulusin dulu level sebelumnya.';
    play.disabled = !open; play.textContent = !open ? 'Kekunci' : done ? 'Main lagi' : 'Main';
    if (had) nodes.get(level.id).focus({ preventScroll: true });
    scrollTo(at.get(level.id).x, soft);
  }
  function step(n) { select(LEVELS[Math.max(0, Math.min(LEVELS.length - 1, LEVELS.indexOf(selected) + n))]); }

  $('.adv-back').onclick = () => onClose?.();
  $('.adv-shop').onclick = () => onShop?.();
  play.onclick = () => { if (selected && progress.isOpen(selected.id)) onPlay?.(selected); };
  scroll.addEventListener('wheel', (e) => { if (Math.abs(e.deltaY) > Math.abs(e.deltaX)) { e.preventDefault(); scroll.scrollLeft += e.deltaY * (e.deltaMode ? 30 : 1); } }, { passive: false });
  // drag with a mouse; fingers scroll by themselves
  let grab = null;
  scroll.addEventListener('pointerdown', (e) => { if (e.pointerType === 'mouse' && !e.button) grab = { x: e.clientX, left: scroll.scrollLeft, moved: false }; });
  addEventListener('pointermove', (e) => { if (!grab) return; const d = e.clientX - grab.x; if (Math.abs(d) > 6) grab.moved = true; if (grab.moved) scroll.scrollLeft = grab.left - d; });
  addEventListener('pointerup', () => { const g = grab; grab = null; if (g?.moved) { scroll.addEventListener('click', swallow, { capture: true }); setTimeout(() => scroll.removeEventListener('click', swallow, { capture: true }), 0); } });
  addEventListener('pointercancel', () => { grab = null; });
  const swallow = (e) => { e.stopPropagation(); e.preventDefault(); };

  function showMap(p, played) {
    if (played) selected = played;
    const again = progress === p ? selected : null; progress = p;
    const raw = p.nextLevel(), next = (typeof raw === 'string' ? LEVELS.find((l) => l.id === raw) : raw) || null;
    $('.adv-total b').textContent = num(p.totalStars()); $('.adv-total').setAttribute('aria-label', `${num(p.totalStars())} bintang`);
    $('.adv-coins b').textContent = num(p.coins()); $('.adv-coins').setAttribute('aria-label', `${num(p.coins())} koin`);
    for (const z of plan.zones) {
      const open = p.isOpen(z.c.levels[0].id), got = z.c.levels.reduce((n, l) => n + p.levelStars(l.id), 0);
      z.el.classList.toggle('shut', !open); z.tab.classList.toggle('shut', !open);
      const sum = z.el.querySelector('.adv-sum'); sum.innerHTML = open ? STAR : LOCK; sum.append(open ? `${got}/${z.c.levels.length * 3}` : `Lulusin Bab ${z.c.no - 1} dulu`);
    }
    for (const l of LEVELS) {
      const b = nodes.get(l.id), open = p.isOpen(l.id), stars = p.levelStars(l.id), now = next?.id === l.id;
      b.classList.toggle('shut', !open); b.classList.toggle('done', stars > 0); b.classList.toggle('now', now);
      b.innerHTML = `<span class="adv-disc"><span>${!open ? LOCK : MARK[l.kind] || `<b>${labelOf(l).split('-')[1]}</b>`}</span></span>`;
      if (stars > 0) b.append(starRow(stars));
      b.setAttribute('aria-label', `Level ${labelOf(l)}, ${KIND[l.kind]}: ${l.title}. ${!open ? 'Kekunci' : stars ? `${stars} dari 3 bintang` : 'Belum lulus'}`);
      if (now) b.setAttribute('aria-current', 'step'); else b.removeAttribute('aria-current');
    }
    pin.hidden = !next;
    if (next) { const q = at.get(next.id); pin.style.left = q.x + 'px'; pin.style.top = q.y + '%'; pin.replaceChildren(face(next.driver)); }
    const end = next ? plan.points.indexOf(at.get(next.id)) + 1 : plan.points.length;
    gone.setAttribute('d', curve(plan.points.slice(0, end)));
    swap('map');
    // after a win the map moves on to the new level; otherwise it stays where the player was
    const keep = again && !(p.levelStars(again.id) && next) ? again : null;
    select(keep || next || LEVELS[LEVELS.length - 1], false);
    play.focus({ preventScroll: true });
  }

  /* ---------- story ---------- */
  const story = el('adv-story', `<img class="adv-back-pic" alt="" hidden><button type="button" class="adv-skip">Lewati</button>
    <div class="adv-talk"><div class="adv-side"></div><div class="adv-bubble"><b class="adv-name"></b><p aria-live="polite"></p><div class="adv-foot"><span class="adv-count"></span><button type="button" class="primary adv-next">Lanjut</button></div></div></div>`, 'section');
  story.setAttribute('role', 'dialog'); story.setAttribute('aria-label', 'Cerita');
  const S = (s) => story.querySelector(s);
  let lines = [], line = 0, told = null;
  function say() {
    const { who, text } = lines[line];
    S('.adv-side').replaceChildren(face(who)); S('.adv-name').textContent = speaker(who); S('p').textContent = text;
    story.classList.toggle('narator', who === 'narator');
    S('.adv-count').textContent = `${line + 1}/${lines.length}`;
    S('.adv-count').setAttribute('aria-label', `Bagian ${line + 1} dari ${lines.length}`);
    S('.adv-skip').hidden = lines.length < 2;
    const t = S('.adv-talk'); t.classList.remove('in'); void t.offsetWidth; t.classList.add('in');
    const n = lines[line + 1]; if (n && DRIVER[n.who]) new Image().src = `img/pick/${n.who}.webp`;
  }
  function endStory() { if (screen !== 'story') return; const f = told; told = null; hide(); f?.(); }
  function tell() { if (fresh()) return; if (++line < lines.length) say(); else endStory(); }
  story.onclick = (e) => { if (e.target.closest('.adv-skip')) { if (!fresh()) endStory(); } else tell(); };
  // track (optional): which track picture sits behind the talk; default is the level last picked on the map
  function showStory(next, onDone, { track = selected?.track } = {}) {
    if (!next?.length) { hide(); onDone?.(); return; }
    lines = next; line = 0; told = onDone;
    const pic = S('.adv-back-pic'); pic.hidden = !track; if (track) pic.src = `img/track/${track}.webp`;
    swap('story'); say(); S('.adv-next').focus({ preventScroll: true });
  }

  /* ---------- result ---------- */
  const result = el('adv-result', `<div class="adv-card" role="dialog" aria-label="Hasil level"><div class="adv-score"><div class="adv-big"></div><h2></h2><p class="adv-why"></p><p class="adv-facts"></p><p class="adv-hint"></p></div><div class="adv-gain"></div>
    <div class="adv-acts"><button type="button" class="adv-to-map">Peta</button><button type="button" class="adv-retry">Ulangi</button><button type="button" class="adv-go">Level berikutnya</button></div></div>`, 'section');
  const R = (s) => result.querySelector(s);
  const TYPE = { driver: 'Pembalap baru', kart: 'Mobil baru di toko', item: 'Barang baru di toko', track: 'Map baru', gift: 'Mobil baru di garasi' };
  let acts = {};
  const press = (name) => () => { if (screen !== 'result' || fresh()) return; const f = acts[name]; hide(); f?.(); };
  R('.adv-to-map').onclick = press('onMap'); R('.adv-retry').onclick = press('onRetry'); R('.adv-go').onclick = press('onNext');
  function showResult({ level, verdict, reward }, handlers = {}) {
    acts = handlers; const v = verdict, r = reward || {}, last = level && LEVELS[LEVELS.length - 1].id === level.id;
    const big = R('.adv-big'); big.replaceChildren(starRow(v.stars)); big.setAttribute('role', 'img'); big.setAttribute('aria-label', `${v.stars} dari 3 bintang`);
    R('h2').textContent = !v.passed ? 'Belum lulus' : v.stars === 3 ? 'Sempurna!' : v.stars === 2 ? 'Mantap!' : 'Lulus!';
    const goal = level ? describeGoal(level, trackById(level.track).rules) : '';
    R('.adv-why').textContent = v.why || (v.passed ? goal : `Target: ${goal}`);
    const kind = level?.kind, facts = [];
    if (['race', 'duel'].includes(kind) && v.place) facts.push(`Posisi ${v.place}`);
    if (v.time > 0) facts.push(`Waktu ${clock(v.time)}`);
    if (kind === 'coins') facts.push(`${v.coins || 0} koin diambil`);
    if (kind === 'bakso') facts.push(`Kuah ${Math.round(v.soup || 0)}%`);
    R('.adv-facts').textContent = facts.join(' · ');
    R('.adv-hint').textContent = level && v.passed && v.stars < 3 ? starLine(level, v.stars) : '';
    const gain = R('.adv-gain'); gain.replaceChildren();
    const purse = el('adv-line', COIN); purse.append(span('adv-plus', `+${num(r.coins)}`), span('', 'koin')); gain.append(purse);
    if (r.newStars > 0) { const s = el('adv-line star', STAR); s.append(span('adv-plus', `+${r.newStars}`), span('', 'bintang baru')); gain.append(s); }
    for (const u of r.unlocked || []) {
      const c = el('adv-new'), art = el('adv-art', GIFT);
      if (DRIVER[u.id] || KART[u.id] || u.type === 'track') { const i = document.createElement('img'); i.alt = ''; i.src = `img/${u.type === 'track' ? 'track' : 'pick'}/${u.id}.webp`; art.replaceChildren(i); }
      const t = el('adv-what'); t.append(span('', TYPE[u.type] || 'Kebuka'), el('', '', 'b')); t.lastChild.textContent = u.name;
      c.append(art, t); gain.append(c);
    }
    if (handlers.note) { const n = el('adv-note', '', 'p'); n.textContent = handlers.note; gain.append(n); }
    const go = R('.adv-go'), retry = R('.adv-retry'), forward = v.passed && !!handlers.onNext;
    go.hidden = !forward; go.textContent = last ? 'Lanjut' : 'Level berikutnya'; retry.textContent = v.passed ? 'Ulangi' : 'Coba lagi';
    go.classList.toggle('primary', forward); retry.classList.toggle('primary', !forward);
    swap('result');
    timer = setTimeout(() => (forward ? go : retry).focus({ preventScroll: true }), 360); // keys still held from the race must not press it
  }

  /* ---------- goal meter in the race ---------- */
  const hud = el('adv-hud', '<span></span><b></b><i><u></u></i>'); hud.hidden = true;
  const [hl, hv, hb] = hud.children; let seen = '';
  function setHud(info) {
    if (!info) { if (seen) { seen = ''; hud.hidden = true; } return; }
    const ratio = info.ratio == null ? '' : Math.round(Math.max(0, Math.min(1, info.ratio)) * 200) / 2, now = `${info.label}|${info.value}|${ratio}|${!!info.warn}`;
    if (now === seen) return; seen = now;
    hl.textContent = info.label; hv.textContent = info.value; hb.hidden = ratio === ''; hb.firstChild.style.width = ratio + '%';
    hud.classList.toggle('warn', !!info.warn); hud.hidden = false;
  }

  /* ---------- which screen ---------- */
  const screens = { map, story, result };
  function swap(name) {
    clearTimeout(timer); screen = name; shownAt = performance.now();
    for (const [k, s] of Object.entries(screens)) inert(s, k === name);
  }
  function hide() { swap(null); told = null; }
  box.append(hud, map, story, result); hide();

  addEventListener('keydown', (e) => {
    const on = document.activeElement;
    if (!screen || e.ctrlKey || e.metaKey || e.altKey || (on && on !== document.body && !box.contains(on))) return;
    const push = e.code === 'Enter' || e.code === 'NumpadEnter' || e.code === 'Space', take = () => { e.preventDefault(); e.stopPropagation(); };
    if (push && (e.repeat || fresh())) return take();
    if (e.code === 'Escape') { take(); if (e.repeat) return; if (screen === 'map') onClose?.(); else if (screen === 'story') endStory(); else press('onMap')(); return; }
    if (screen === 'story' && push && on?.tagName !== 'BUTTON') { take(); tell(); return; }
    if (screen === 'map') {
      const f = { ArrowRight: () => step(1), ArrowLeft: () => step(-1), ArrowUp: () => {}, ArrowDown: () => {}, Home: () => select(LEVELS[0]), End: () => select(LEVELS[LEVELS.length - 1]) }[e.code];
      if (f) { take(); f(); return; }
    }
    e.stopPropagation(); // the garage and the race also listen for keys
  }, { capture: true });

  return { showMap, showStory, showResult, setHud, hide, get open() { return screen !== null; } };
}
