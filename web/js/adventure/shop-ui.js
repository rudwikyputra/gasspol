// Garage and shop of the Adventure mode: karts, upgrades and cosmetics. Everything picked is shown on the 3D model at once.
import { CATALOG } from './catalog.js';
import { KART_STATS } from '../sim.js';
import { TRACKS } from '../tracks/index.js';

const TABS = [['kart', 'Mobil'], ['driver', 'Pembalap'], ['track', 'Map'], ['mod', 'Modifikasi'], ['paint', 'Cat'], ['hat', 'Topi'], ['outfit', 'Baju'], ['glasses', 'Kacamata']];
const NEVER_SOLD = { hat: 'helm-hitam', outfit: 'hitam' };
const goods = (slot) => CATALOG[{ paint: 'paints', hat: 'hats', outfit: 'outfits', glasses: 'glasses' }[slot]].filter((x) => x.id !== NEVER_SOLD[slot]);
const PLAIN = { paint: 'Cat bawaan', hat: 'Tanpa topi', outfit: 'Baju bawaan', glasses: 'Tanpa kacamata' };
const STATS = [['top', 'Ngebut'], ['accel', 'Tarikan'], ['turn', 'Belok']];
const touches = (m) => STATS.map(([k]) => k).filter((k) => m.levels.some((l) => l[k]));

/* bars start a little under the weakest kart and end at the best one with every upgrade */
const RANGE = Object.fromEntries(STATS.map(([k]) => {
  const all = Object.values(KART_STATS).map((s) => s[k]), low = Math.min(...all), high = Math.max(...all);
  const gain = CATALOG.mods.reduce((sum, m) => sum + (m.levels.at(-1)[k] || 0), 0);
  return [k, [low - (high - low) * 0.35, high + gain]];
}));
const fill = (k, v) => Math.round(Math.min(1, Math.max(0.04, (v - RANGE[k][0]) / (RANGE[k][1] - RANGE[k][0]))) * 100);

const num = (n) => Number(n).toLocaleString('id-ID');
const STAR = '<svg class="shop-ic" viewBox="0 0 24 24" aria-hidden="true"><path fill="#ffd23f" d="m12 2 3 6.6 7.2.8-5.4 4.8 1.5 7.1L12 17.7l-6.3 3.6 1.5-7.1L1.8 9.4 9 8.6z"/></svg>';
const COIN = '<svg class="shop-ic" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="10" fill="#ffb45e"/><circle cx="12" cy="12" r="6.5" fill="none" stroke="#8a4b10" stroke-width="2"/></svg>';
const LOCK = '<svg class="shop-ic" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2.6"><rect x="5" y="10.5" width="14" height="10" rx="2.5" fill="currentColor"/><path d="M8 10V7.500a4 4 0 0 1 8 0V10"/></svg>';

/* small drawings for things that have no photo */
const shirt = (body, extra = '') => `<path fill="${body}" d="M16 7 5 13l4 10 5-2v20h20V21l5 2 4-10-11-6c-2 5-14 5-16 0z"/>${extra}`;
const DRAW = {
  'paint:emas': '<circle cx="24" cy="24" r="18" fill="#f2b92e"/><path d="M12 24a12 12 0 0 1 12-12" fill="none" stroke="#fff3bf" stroke-width="5" stroke-linecap="round"/>',
  'paint:merah-putih': '<path fill="#e0242e" d="M6 24a18 18 0 0 1 36 0z"/><path fill="#fff" d="M6 24a18 18 0 0 0 36 0z"/>',
  'paint:hitam': '<circle cx="24" cy="24" r="18" fill="#15171d" stroke="#8b93a8" stroke-width="2"/><path d="M12 24a12 12 0 0 1 12-12" fill="none" stroke="#5d6579" stroke-width="5" stroke-linecap="round"/>',
  'paint:batik': '<circle cx="24" cy="24" r="18" fill="#6b3a1c"/><g fill="none" stroke="#f0c987" stroke-width="2.5"><circle cx="24" cy="24" r="5"/><path d="M24 7v10M24 31v10M7 24h10M31 24h10M13 13l6 6M29 29l6 6M35 13l-6 6M19 29l-6 6"/></g>',
  'hat:caping': '<path fill="#e2b768" d="M24 9 3 33c10 6 32 6 42 0z"/><path fill="none" stroke="#a87832" stroke-width="2" d="M24 9 14 36M24 9l10 27M24 9v28M12 23c7 3 17 3 24 0"/>',
  'hat:blangkon': '<path fill="#5a3219" d="M7 33c0-16 8-22 18-22s16 8 16 22c-10 4-24 4-34 0z"/><path fill="none" stroke="#f0c987" stroke-width="2.5" d="M8 31c10-3 18-9 21-19M14 34c10-3 20-10 23-17"/><circle cx="41" cy="31" r="4" fill="#5a3219"/>',
  'hat:helm-balap': '<path fill="#e4452e" d="M6 30C6 16 14 9 25 9s18 9 18 20v9H12c-4 0-6-3-6-8z"/><path fill="#15203a" d="M22 20h21v11H25c-3 0-4-2-4-5z"/><path fill="#fff" d="M22 9h6l-3 8h-6z"/>',
  'hat:topi-koki': '<path fill="#fff" d="M13 28C5 27 4 15 13 15c2-9 20-9 22 0 9 0 8 12 0 13v12H13z"/><path stroke="#b9c6d6" stroke-width="2.5" d="M13 34h22M20 21v7M28 21v7"/>',
  'hat:mahkota': '<path fill="#ffc933" d="m6 14 9 9 9-14 9 14 9-9-4 25H10z"/><path fill="#e08a12" d="M10 34h28l-.8 5H10.800z"/><circle cx="24" cy="28" r="3" fill="#e4452e"/>',
  'outfit:batik': shirt('#6b3a1c', '<g fill="none" stroke="#f0c987" stroke-width="2"><circle cx="19" cy="20" r="3"/><circle cx="29" cy="20" r="3"/><circle cx="19" cy="33" r="3"/><circle cx="29" cy="33" r="3"/><path d="M24 13v28"/></g>'),
  'outfit:jaket-balap': shirt('#e4452e', '<path stroke="#fff" stroke-width="3" d="M24 12v29"/><path fill="#fff" d="M14 27h20v5H14z"/>'),
  'outfit:rompi-bengkel': '<path fill="#ff8a1f" d="M15 7h4l5 9 5-9h4l2 12v22H13V19z"/><path stroke="#e9ff70" stroke-width="4" d="M13 26h22M13 34h22"/><path stroke="#8a4b10" stroke-width="2" d="M24 16v25"/>',
  'glasses:kacamata-hitam': '<path fill="#0b0e16" stroke="#8b93a8" stroke-width="1.5" d="M4 17h17v7a8 8 0 0 1-16 0zM27 17h17l-1 7a8 8 0 0 1-16 0z"/><path stroke="#8b93a8" stroke-width="3" d="M20 19h8"/>',
  'glasses:goggle': '<path stroke="#7a4a24" stroke-width="6" d="M2 24h44"/><circle cx="15" cy="24" r="9.5" fill="#7fd6ef" stroke="#c98a3c" stroke-width="4"/><circle cx="33" cy="24" r="9.5" fill="#7fd6ef" stroke="#c98a3c" stroke-width="4"/>',
};
const PLAIN_ART = '<circle cx="24" cy="24" r="15" fill="none" stroke="#dff1ff99" stroke-width="4"/><path stroke="#dff1ff99" stroke-width="4" d="m13.5 34.5 21-21"/>';
const art = (inner) => `<svg class="shop-art" viewBox="0 0 48 48" aria-hidden="true">${inner}</svg>`;
const photo = (x) => `<span class="shop-art" data-letter="${x.name[0]}"><img src="img/pick/${x.id}.webp" alt="" width="320" height="320" draggable="false"></span>`;

export function createShopUI(root, { progress, preview, onClose }) {
  const el = document.createElement('div');
  el.className = 'shop'; el.hidden = true;
  el.setAttribute('role', 'dialog'); el.setAttribute('aria-label', 'Garasi dan toko');
  el.innerHTML = `
    <div class="shop-top"><button type="button" data-shop="back"><svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="M14.5 5 8 12l6.5 7"/></svg>Kembali</button><div class="shop-purse"></div></div>
    <div class="shop-who"><h2></h2><div class="shop-drivers" role="group" aria-label="Pilih pembalap"></div></div>
    <section class="shop-panel">
      <div class="shop-tabs" role="tablist" aria-label="Isi toko">${TABS.map(([id, name]) => `<button type="button" role="tab" id="shop-tab-${id}" aria-controls="shop-body" data-shop="tab:${id}">${name}</button>`).join('')}</div>
      <div class="shop-body" id="shop-body" role="tabpanel"></div>
      <div class="shop-foot"></div>
      <p class="shop-say" role="status"></p>
    </section>`;
  root.append(el);
  const $ = (c) => el.querySelector(c), body = $('.shop-body'), foot = $('.shop-foot');
  // pick: the thing tried on in this tab; undefined = what is worn now, null = plain
  let open = false, tab = 'kart', driver = CATALOG.drivers[0].id, kart = CATALOG.karts[0].id, pick, boughtAt = -Infinity, sayTimer = 0;

  const kartOf = (id) => CATALOG.karts.find((k) => k.id === id), owned = (id) => progress.kartState(id) === 'owned';
  const shownKart = () => (tab === 'kart' && pick) || kart;
  const worn = (slot) => progress.look(driver, kart)[slot] ?? null;
  const picked = () => (pick === undefined ? worn(tab) : pick);
  const isSlot = () => !['kart', 'mod', 'driver', 'track'].includes(tab);
  const driverOf = (id) => CATALOG.drivers.find((d) => d.id === id), shownDriver = () => (tab === 'driver' && pick) || driver;
  const chapterOf = (d) => d.chapter && String(d.chapter).replace(/\D/g, ''); // some drivers come with a chapter, others with stars
  const locked = (x) => (x.stars || 0) > progress.totalStars();

  function showPreview() {
    const k = shownKart(), look = { ...progress.look(driver, k) };
    if (isSlot() && pick !== undefined) { if (pick) look[tab] = pick; else delete look[tab]; }
    const d = shownDriver();
    preview({ driver: d, kart: k, look: d === driver ? look : progress.look(d, k) });
  }
  function say(text, bad) {
    const p = $('.shop-say'); p.textContent = text; p.classList.toggle('bad', !!bad); p.classList.add('on');
    clearTimeout(sayTimer); sayTimer = setTimeout(() => { p.classList.remove('on'); p.textContent = ''; }, 2600);
  }

  /* ---------- pieces ---------- */
  const tag = (x, have, on) => (on ? '<small class="on">Dipakai</small>' : have ? '<small>Punya</small>'
    : locked(x) ? `<small>${LOCK}${x.stars}${STAR}</small>` : `<small>${COIN}${num(x.price)}</small>`);
  const card = (key, name, picture, note, on, label, dim) => `<button type="button" class="shop-card${dim ? ' dim' : ''}" data-shop="${key}" aria-pressed="${on}" aria-label="${label}">${picture}<b>${name}</b>${note}</button>`;
  const speak = (x, have, on) => `${x.name}, ${on ? 'dipakai' : have ? 'sudah punya' : locked(x) ? `terkunci, butuh ${x.stars} bintang` : `harga ${num(x.price)} koin`}`;
  const bars = (now, next, keys = STATS.map(([k]) => k)) => `<div class="shop-stats">${STATS.filter(([k]) => keys.includes(k)).map(([k, name]) => {
    const a = fill(k, now[k]), b = next ? fill(k, next[k]) : a, up = b > a;
    return `<div role="img" aria-label="${name} ${a} dari 100${up ? `, jadi ${b}` : ''}"><span>${name}${up ? `<em>${a} → ${b}</em>` : `<em>${a}</em>`}</span><i><u style="width:${b}%"></u><s style="width:${a}%"></s></i></div>`;
  }).join('')}</div>`;
  const myKarts = () => {
    const mine = CATALOG.karts.filter((k) => owned(k.id));
    return `<div class="shop-mine" role="group" aria-label="Pilih mobil">${mine.map((k) => `<button type="button" data-shop="mine:${k.id}" aria-pressed="${k.id === kart}">${photo(k)}${k.name}</button>`).join('')}</div>`;
  };
  /* one line of status and one big button; the button never uses "disabled", so keyboard focus stays on it */
  const deal = (name, note, label, on, extra = '') => `<div class="shop-deal"><div><b>${name}</b><span>${note}</span></div><button type="button" class="shop-go" data-shop="go" aria-disabled="${!on}">${label}</button></div>${extra}`;
  function offer(x, extra) {
    // a kart of the story can also be had for free by getting there
    if (x.chapter && !locked(x)) { const less = x.price - progress.coins(); return deal(x.name, less > 0 ? `Koinmu kurang ${num(less)}. ${chapterNote(x)}` : chapterNote(x), `Beli ${COIN}${num(x.price)}`, less <= 0, extra); }
    if (locked(x)) return deal(x.name, `Butuh ${x.stars} bintang, kamu baru punya ${progress.totalStars()}`, `${LOCK}Terkunci`, false, extra);
    const less = x.price - progress.coins();
    return deal(x.name, less > 0 ? `Koinmu kurang ${num(less)}` : x.about || 'Lagi dicoba, belum dibeli', `Beli ${COIN}${num(x.price)}`, less <= 0, extra);
  }

  /* ---------- tabs ---------- */
  const chapterNote = (x) => (x.chapter ? `Gratis kalau cerita sampai bab ${String(x.chapter).replace(/\D/g, '')}` : x.stars ? `Gratis di ${x.stars} bintang` : '');
  // drivers and maps: owned (by story or bought) or buyable with coins at any time
  function unlockable(x, have, name, note) {
    if (have) return deal(name, note, 'Punya', false);
    const less = x.price - progress.coins();
    return deal(name, less > 0 ? `Koinmu kurang ${num(less)}. ${chapterNote(x)}` : chapterNote(x), `Beli ${COIN}${num(x.price)}`, less <= 0);
  }
  const owning = (x, have) => (have ? '<small>Punya</small>' : `<small>${COIN}${num(x.price)}</small>`);
  const heard = (x, have) => `${x.name}, ${have ? 'sudah punya' : `harga ${num(x.price)} koin`}`;
  function drawDrivers() {
    const at = driverOf(shownDriver());
    body.innerHTML = `<div class="shop-grid">${CATALOG.drivers.map((d) => { const have = progress.driverUnlocked(d.id); return card(`pick:${d.id}`, d.name, photo(d), owning(d, have), d.id === at.id, heard(d, have), !have); }).join('')}</div>`;
    foot.innerHTML = unlockable(at, progress.driverUnlocked(at.id), at.name, 'Sudah bisa dipakai');
  }
  function drawTracks() {
    const at = CATALOG.tracks.find((t) => t.id === pick) || CATALOG.tracks.find((t) => !progress.trackUnlocked(t.id)) || CATALOG.tracks[0];
    body.innerHTML = `<div class="shop-grid wide">${CATALOG.tracks.map((t) => { const have = progress.trackUnlocked(t.id); return card(`pick:${t.id}`, t.name, `<span class="shop-art"><img src="img/track/${t.id}.webp" alt="" draggable="false"></span>`, owning(t, have), t.id === at.id, heard(t, have), !have); }).join('')}</div><p class="shop-note">Map lain (${TRACKS.length - CATALOG.tracks.length}) udah kebuka dari awal.</p>`;
    foot.innerHTML = unlockable(at, progress.trackUnlocked(at.id), at.name, 'Sudah bisa dipilih di garasi');
  }
  function drawKarts() {
    const k = kartOf(shownKart());
    body.innerHTML = `<div class="shop-grid">${CATALOG.karts.map((x) => card(`pick:${x.id}`, x.name, photo(x), tag(x, owned(x.id)), x.id === k.id, speak(x, owned(x.id)), progress.kartState(x.id) === 'locked')).join('')}</div>`;
    const stats = bars(progress.statsFor(k.id));
    foot.innerHTML = owned(k.id) ? deal(k.name, k.about || 'Mobil ini punyamu', 'Modifikasi', true, stats) : offer(k, stats);
  }
  function drawMods() {
    const now = progress.statsFor(kart);
    body.innerHTML = `${myKarts()}<div class="shop-mods">${CATALOG.mods.map((m) => {
      const level = progress.modLevel(kart, m.id), next = m.levels[level], after = next && afterMod(m, level), less = next ? next.price - progress.coins() : 0;
      return `<div class="shop-mod"><div class="shop-modhead"><b>${m.name}</b><span class="shop-pips" role="img" aria-label="Tingkat ${level} dari ${m.levels.length}">${m.levels.map((_, i) => `<i class="${i < level ? 'on' : ''}"></i>`).join('')}</span></div>
        <p>${m.about}</p>${bars(now, after, touches(m))}
        <button type="button" class="shop-go" data-shop="mod:${m.id}" aria-disabled="${!next || less > 0}" aria-label="${next ? `Naikkan ${m.name} ke tingkat ${level + 1}, ${num(next.price)} koin` : `${m.name} sudah mentok`}">${next ? `Naikkan ${COIN}${num(next.price)}` : 'Sudah mentok'}</button>
        <small>${!next ? '' : less > 0 ? `Koinmu kurang ${num(less)}` : `Ke tingkat ${level + 1}`}</small></div>`;
    }).join('')}</div>`;
    foot.innerHTML = '';
  }
  // gains in the catalog are totals per level, so the old one comes off first
  function afterMod(m, level) {
    const s = { ...progress.statsFor(kart) };
    for (const k of touches(m)) s[k] += (m.levels[level][k] || 0) - (m.levels[level - 1]?.[k] || 0);
    return s;
  }
  function drawSlot() {
    const at = picked(), on = worn(tab), list = goods(tab), x = list.find((g) => g.id === at);
    const plain = card('pick:', PLAIN[tab], art(PLAIN_ART), on ? '<small>Gratis</small>' : '<small class="on">Dipakai</small>', !at, `${PLAIN[tab]}${on ? '' : ', dipakai'}`);
    body.innerHTML = `${tab === 'paint' ? myKarts() : ''}<div class="shop-grid">${plain}${list.map((g) => {
      const have = progress.owns(g.id, tab), wear = g.id === on;
      return card(`pick:${g.id}`, g.name, art(DRAW[`${tab}:${g.id}`] || PLAIN_ART), tag(g, have, wear), g.id === at, speak(g, have, wear), !have && locked(g));
    }).join('')}</div>`;
    const target = tab === 'paint' ? kartOf(kart).name : CATALOG.drivers.find((d) => d.id === driver).name;
    if (x && !progress.owns(x.id, tab)) foot.innerHTML = offer(x);
    else foot.innerHTML = at === on ? deal(x ? x.name : PLAIN[tab], `Lagi dipakai ${target}`, 'Dipakai', false) : deal(x ? x.name : PLAIN[tab], `Buat ${target}`, 'Pakai', true);
  }
  function draw() {
    const focus = el.contains(document.activeElement) ? document.activeElement.dataset.shop : null, top = body.scrollTop;
    $('.shop-purse').innerHTML = `<span role="img" aria-label="${progress.totalStars()} bintang">${STAR}${num(progress.totalStars())}</span><span role="img" aria-label="${num(progress.coins())} koin">${COIN}${num(progress.coins())}</span>`;
    $('.shop-who h2').textContent = CATALOG.drivers.find((d) => d.id === driver).name;
    $('.shop-drivers').innerHTML = CATALOG.drivers.map((d) => {
      const can = progress.driverUnlocked(d.id);
      return `<button type="button" data-shop="driver:${d.id}" aria-pressed="${d.id === driver}" aria-disabled="${!can}" aria-label="${d.name}${can ? '' : `, terkunci, ${chapterOf(d) ? `gabung di bab ${chapterOf(d)}` : `butuh ${d.stars} bintang`}`}">${photo(d)}${can ? '' : `<small>${chapterOf(d) ? `Bab ${chapterOf(d)}` : `${d.stars}${STAR}`}</small>`}</button>`;
    }).join('');
    for (const [id] of TABS) { const b = $(`#shop-tab-${id}`); b.setAttribute('aria-selected', id === tab); b.tabIndex = id === tab ? 0 : -1; }
    body.setAttribute('aria-labelledby', `shop-tab-${tab}`);
    if (tab === 'kart') drawKarts(); else if (tab === 'driver') drawDrivers(); else if (tab === 'track') drawTracks(); else if (tab === 'mod') drawMods(); else drawSlot();
    foot.hidden = !foot.innerHTML; body.scrollTop = top;
    if (focus) [...el.querySelectorAll('[data-shop]')].find((b) => b.dataset.shop === focus)?.focus({ preventScroll: true });
  }
  const refresh = () => { draw(); showPreview(); };

  /* ---------- actions ---------- */
  function bought(result, text) {
    if (result.ok) { boughtAt = performance.now(); say(text); } else say(result.why || 'Belum bisa dibeli', true);
    return result.ok;
  }
  function setTab(id) { tab = id; pick = undefined; body.scrollTop = 0; refresh(); $(`#shop-tab-${id}`).scrollIntoView({ block: 'nearest', inline: 'nearest' }); }
  function go(button) {
    const off = button.getAttribute('aria-disabled') === 'true';
    if (off) { const note = foot.querySelector('.shop-deal span'); return say(note.textContent, true); }
    if (tab === 'kart') {
      const id = shownKart();
      if (owned(id)) { kart = id; setTab('mod'); return $('#shop-tab-mod').focus(); }
      if (bought(progress.buy(id, tab), `${kartOf(id).name} jadi milikmu!`)) { kart = id; pick = undefined; }
      return refresh();
    }
    if (tab === 'driver') {
      const id = shownDriver();
      if (bought(progress.buy(id, 'driver'), `${driverOf(id).name} gabung!`)) { driver = id; pick = undefined; }
      return refresh();
    }
    if (tab === 'track') {
      const t = CATALOG.tracks.find((v) => v.id === pick) || CATALOG.tracks.find((v) => !progress.trackUnlocked(v.id));
      if (t) bought(progress.buy(t.id, 'track'), `${t.name} kebuka!`);
      return refresh();
    }
    const id = picked(), x = goods(tab).find((g) => g.id === id);
    if (x && !progress.owns(id, tab) && !bought(progress.buy(id, tab), `${x.name} dibeli dan langsung dipakai`)) return refresh();
    progress.equip(tab, tab === 'paint' ? kart : driver, id); pick = undefined; refresh();
  }
  const acts = {
    back: close,
    tab: setTab,
    driver(id) {
      const d = CATALOG.drivers.find((x) => x.id === id);
      if (!progress.driverUnlocked(id)) return say(chapterOf(d) ? `${d.name} gabung kalau kamu sampai bab ${chapterOf(d)}` : `${d.name} butuh ${d.stars} bintang, kamu baru punya ${progress.totalStars()}`, true);
      driver = id; if (tab !== 'kart' && tab !== 'paint') pick = undefined; refresh();
    },
    mine(id) { kart = id; pick = undefined; refresh(); },
    pick(id) { pick = id || null; if (tab === 'kart' && owned(id)) kart = id; if (tab === 'driver' && progress.driverUnlocked(id)) driver = id; refresh(); },
    go(_, b) { go(b); },
    mod(id, b) {
      const m = CATALOG.mods.find((x) => x.id === id);
      if (b.getAttribute('aria-disabled') === 'true') return say(b.nextElementSibling.textContent || `${m.name} sudah mentok`, true);
      bought(progress.buyMod(kart, id), `${m.name} naik ke tingkat ${progress.modLevel(kart, id)}`); refresh();
    },
  };
  el.addEventListener('click', (e) => {
    const b = e.target.closest('[data-shop]'); if (!b) return;
    const [act, id] = b.dataset.shop.split(':');
    // a quick double tap must not buy the next thing too
    if ((act === 'go' || act === 'mod') && performance.now() - boughtAt < 500) return;
    acts[act](id, b);
  });
  el.addEventListener('keydown', (e) => {
    if (e.code === 'Escape') { e.preventDefault(); e.stopPropagation(); return close(); }
    if (!e.code.startsWith('Arrow')) return;
    e.stopPropagation(); // the garage below also listens to the arrows
    const b = e.target.closest('[data-shop]'), group = b?.closest('.shop-tabs,.shop-drivers,.shop-mine,.shop-grid'); if (!group) return;
    e.preventDefault();
    const list = [...group.querySelectorAll('[data-shop]')], columns = group.matches('.shop-grid') ? list.filter((x) => x.offsetTop === list[0].offsetTop).length : 1;
    const step = { ArrowRight: 1, ArrowLeft: -1, ArrowDown: columns, ArrowUp: -columns }[e.code], to = list[list.indexOf(b) + step]; if (!to) return;
    to.focus(); if (group.matches('.shop-tabs')) to.click();
  });
  // a picture that isn't there becomes the first letter of the name ("error" does not bubble, so listen on the way down)
  el.addEventListener('error', (e) => { if (e.target.tagName === 'IMG') e.target.remove(); }, true);

  function show(at) {
    if (at) ({ driver, kart } = at); // start from what is picked in the garage
    if (!progress.driverUnlocked(driver)) driver = CATALOG.drivers.find((d) => progress.driverUnlocked(d.id)).id;
    if (!owned(kart)) kart = CATALOG.karts.find((k) => owned(k.id)).id;
    pick = undefined; open = true; el.hidden = false; refresh(); $(`#shop-tab-${tab}`).focus({ preventScroll: true });
  }
  function hide() {
    if (!open) return;
    open = false; el.hidden = true; clearTimeout(sayTimer); $('.shop-say').classList.remove('on');
    pick = undefined; preview({ driver, kart, look: progress.look(driver, kart) }); // take off what was only tried on
  }
  function close() { hide(); onClose?.(); }
  return { show, hide, get open() { return open; } };
}
