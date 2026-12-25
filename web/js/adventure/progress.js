// What the player has earned and bought in Adventure. Stars only go up and unlock things; coins get spent.
import { KART_STATS } from '../sim.js';
import { CATALOG, GOODS } from './catalog.js';
import { LEVELS } from './chapters.js';

export const REWARD = {
  win: 100, perChapter: 20, // first win: 100 in chapter 1, 120 in chapter 2, ...
  special: 1.5, // duels and bonus rounds pay more
  star: 40, // for every star that is new
  replay: 0.5, // share of the win paid when the level was already passed
  lose: 10,
  maxPicked: 40, // coins picked up on the road that count
  free: [40, 30, 25, 15, 10, 10], // free race, by place
};
export const TOP_LIMIT = 29.5;

const KEY = 'adventure', MAX_COINS = 999999, MAX_STARS = 3;
const START_KART = 'kancil';
const DRIVER_SLOTS = ['hat', 'outfit', 'glasses'];

const byId = (list, id) => list.find((e) => e.id === id);
const obj = (v) => (v && typeof v === 'object' && !Array.isArray(v) ? v : {});
const whole = (v, max) => (Number.isFinite(v) ? Math.min(max, Math.max(0, Math.floor(v))) : 0);
const goodKey = (g) => g.slot + ':' + g.id;
/* a chapter is open once the level before its first one is passed */
const chapterOpen = (levels, stars, chapter) => { const i = levels.findIndex((l) => l.chapter === chapter); return i === 0 || (i > 0 && !!stars[levels[i - 1].id]); };
const done = { ok: true, why: null };
const no = (why) => ({ ok: false, why });

/** Keeps only what still makes sense, so old or broken storage can't break the game. */
function clean(raw, levels) {
  const r = obj(raw), stars = obj(r.stars), mods = obj(r.mods), paint = obj(r.paint), wear = obj(r.wear);
  const s = { coins: whole(r.coins, MAX_COINS), stars: {}, owned: [], mods: {}, paint: {}, wear: {} };
  for (const l of levels) { const n = whole(stars[l.id], MAX_STARS); if (n) s.stars[l.id] = n; }
  const listed = Array.isArray(r.owned) ? r.owned : [];
  s.owned = GOODS.map(goodKey).filter((k) => k === 'kart:' + START_KART || listed.includes(k));
  const given = (id) => { const c = byId(CATALOG.karts, id)?.chapter; return !!c && chapterOpen(levels, s.stars, c); };
  const has = (slot, id) => s.owned.includes(slot + ':' + id) || (slot === 'kart' && given(id));
  for (const { id } of CATALOG.karts) {
    const m = obj(mods[id]);
    if (has('kart', id)) for (const mod of CATALOG.mods) { const n = whole(m[mod.id], mod.levels.length); if (n) (s.mods[id] ??= {})[mod.id] = n; }
    if (has('paint', paint[id])) s.paint[id] = paint[id];
  }
  for (const { id } of CATALOG.drivers) {
    const w = obj(wear[id]);
    for (const slot of DRIVER_SLOTS) if (has(slot, w[slot])) (s.wear[id] ??= {})[slot] = w[slot];
  }
  return s;
}

/**
 * storage: { get(key, fallback), set(key, value) }
 * `slot` ('kart' | 'paint' | 'hat' | 'outfit' | 'glasses') is needed only for ids that live in two slots.
 */
export function createProgress(storage, levels = LEVELS) {
  let state = clean(storage.get(KEY, null), levels);
  const save = () => storage.set(KEY, structuredClone(state));

  const totalStars = () => Object.values(state.stars).reduce((a, b) => a + b, 0);
  const levelStars = (id) => (Object.hasOwn(state.stars, id) ? state.stars[id] : 0);
  const isOpen = (id) => { const i = levels.findIndex((l) => l.id === id); return i === 0 || (i > 0 && levelStars(levels[i - 1].id) > 0); };

  const matches = (id, slot) => GOODS.filter((g) => g.id === id && (!slot || g.slot === slot));
  const opened = (chapter) => !!chapter && chapterOpen(levels, state.stars, chapter);
  const has = (g) => state.owned.includes(goodKey(g)) || (g.slot === 'kart' && opened(g.chapter));
  const owns = (id, slot) => matches(id, slot).some(has);
  const starsShort = (g) => Math.max(0, g.stars - totalStars());

  function driverUnlocked(id) {
    const d = byId(CATALOG.drivers, id);
    if (!d) return false;
    if (state.owned.includes('driver:' + id) || opened(d.chapter)) return true;
    return !d.chapter && totalStars() >= d.stars;
  }

  function trackUnlocked(id) {
    const t = byId(CATALOG.tracks, id);
    return !t || state.owned.includes('track:' + id) || opened(t.chapter);
  }

  /** What is available right now, to tell what a result has just unlocked. */
  const available = () => [
    ...CATALOG.drivers.filter((d) => driverUnlocked(d.id)).map(({ id, name }) => ({ type: 'driver', id, name })),
    ...CATALOG.tracks.filter((t) => trackUnlocked(t.id)).map(({ id, name }) => ({ type: 'track', id, name })),
    ...CATALOG.karts.filter((k) => opened(k.chapter) && !state.owned.includes('kart:' + k.id)).map(({ id, name }) => ({ type: 'gift', id, name })),
    ...GOODS.filter((g) => !['driver', 'track'].includes(g.slot) && !starsShort(g)).map(({ id, name, slot }) => ({ type: slot === 'kart' ? 'kart' : 'item', id, name, slot })),
  ];

  /**
   * Opens things without paying (a voucher code). keys: 'kart:…', 'driver:…', 'track:…' or 'semua' for all of them.
   * Returns the names of what is new, or null when nothing in the list is a thing this game has.
   */
  function grant(keys) {
    const all = Array.isArray(keys) && keys.includes('semua');
    const wanted = GOODS.filter((g) => ['kart', 'driver', 'track'].includes(g.slot) && (all || keys?.includes?.(goodKey(g))));
    if (!wanted.length) return null;
    const open = (g) => (g.slot === 'driver' ? driverUnlocked(g.id) : g.slot === 'track' ? trackUnlocked(g.id) : has(g));
    const fresh = wanted.filter((g) => !open(g));
    // everything named is noted as owned, also what is open already, so a fresh start of the story keeps it
    let added = false;
    for (const g of wanted) if (!state.owned.includes(goodKey(g))) { state.owned.push(goodKey(g)); added = true; }
    if (added) save();
    return fresh.map((g) => g.name);
  }

  function earn(n) { const before = state.coins; state.coins = Math.min(MAX_COINS, before + n); return state.coins - before; }

  function spend(price) {
    if (state.coins < price) return no(`Koin kurang ${price - state.coins}`);
    state.coins -= price;
    return done;
  }

  function record(level, verdict) {
    if (!verdict || !byId(levels, level.id)) return { coins: 0, stars: 0, newStars: 0, unlocked: [] };
    const before = levelStars(level.id);
    // a pass is always worth a star, because stars are also how a level counts as passed
    const stars = verdict.passed ? Math.max(1, whole(verdict.stars, MAX_STARS)) : 0;
    const newStars = Math.max(0, stars - before);
    const old = new Set(available().map((u) => u.type + u.slot + u.id));
    let pay = REWARD.lose;
    if (stars) {
      const chapter = [...new Set(levels.map((l) => l.chapter))].indexOf(level.chapter);
      const win = (REWARD.win + REWARD.perChapter * chapter) * (level.bonus || level.kind === 'duel' ? REWARD.special : 1);
      pay = Math.round(win * (before ? REWARD.replay : 1)) + newStars * REWARD.star + whole(verdict.coins, REWARD.maxPicked);
      if (newStars) state.stars[level.id] = stars;
    }
    const coins = earn(pay);
    save();
    return { coins, stars, newStars, unlocked: available().filter((u) => !old.has(u.type + u.slot + u.id)) };
  }

  function freeRace(place) {
    const coins = earn(REWARD.free[place - 1] ?? 0);
    if (coins) save();
    return { coins };
  }

  function kartState(id) {
    const [kart] = matches(id, 'kart');
    if (!kart) return 'locked';
    return has(kart) ? 'owned' : starsShort(kart) ? 'locked' : 'buyable';
  }

  function buy(id, slot) {
    const found = matches(id, slot);
    if (!found.length) return no('Barang ini nggak dijual');
    if (found.length > 1) return no('Pilih dulu, cat atau baju'); // never spend coins on a guess
    const [g] = found;
    if (has(g) || (g.slot === 'driver' && driverUnlocked(id)) || (g.slot === 'track' && trackUnlocked(id))) return no('Kamu udah punya');
    if (starsShort(g)) return no(`Bintang kurang ${starsShort(g)}`);
    const paid = spend(g.price);
    if (paid.ok) { state.owned.push(goodKey(g)); save(); }
    return paid;
  }

  const modLevel = (kartId, modId) => obj(state.mods[kartId])[modId] || 0;

  function buyMod(kartId, modId) {
    const mod = byId(CATALOG.mods, modId);
    if (!mod) return no('Barang ini nggak dijual');
    if (!owns(kartId, 'kart')) return no('Beli mobilnya dulu');
    const next = mod.levels[modLevel(kartId, modId)];
    if (!next) return no('Udah mentok');
    const paid = spend(next.price);
    if (paid.ok) { (state.mods[kartId] ??= {})[modId] = modLevel(kartId, modId) + 1; save(); }
    return paid;
  }

  function equip(slot, targetId, itemId) {
    const onKart = slot === 'paint';
    if (!onKart && !DRIVER_SLOTS.includes(slot)) return no('Nggak bisa dipasang di situ');
    if (!byId(onKart ? CATALOG.karts : CATALOG.drivers, targetId)) return no('Nggak bisa dipasang di situ');
    if (itemId && !owns(itemId, slot)) return no('Beli dulu barangnya');
    const [place, key] = onKart ? [state.paint, targetId] : [state.wear[targetId] ??= {}, slot];
    if (itemId) place[key] = itemId; else delete place[key];
    save();
    return done;
  }

  function look(driverId, kartId) {
    const paint = matches(state.paint[kartId], 'paint')[0]?.id;
    return { ...(paint && { paint }), ...obj(state.wear[driverId]) };
  }

  function statsFor(kartId) {
    const stats = { ...(KART_STATS[kartId] || KART_STATS[START_KART]) };
    for (const mod of CATALOG.mods) {
      const gain = mod.levels[modLevel(kartId, mod.id) - 1];
      for (const k of Object.keys(stats)) stats[k] = +(stats[k] + (gain?.[k] || 0)).toFixed(3);
    }
    stats.top = Math.min(TOP_LIMIT, stats.top);
    return stats;
  }

  return {
    /** The whole progress as plain data, and putting one back (used to keep it in an account). */
    snapshot: () => structuredClone(state),
    replace(raw) { state = clean(raw, levels); save(); },
    /** Reads storage again: another tab of the game may have saved since. */
    reload() { const raw = storage.get(KEY, null); if (raw) state = clean(raw, levels); },
    coins: () => state.coins, totalStars, levelStars, isOpen,
    /** First open level not passed yet, or null when the story is finished. */
    nextLevel: () => levels.find((l) => !levelStars(l.id)) || null,
    record, freeRace, driverUnlocked, trackUnlocked, grant, kartState, owns, buy, modLevel, buyMod, equip, look, statsFor,
  };
}
