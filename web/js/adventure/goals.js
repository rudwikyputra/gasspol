// What an Adventure level asks for and how a finished race is judged. Pure: reads a race, changes nothing.
import { LAPS, PACE, SOUP_FULL } from '../sim.js';

const DEFAULTS = { race: { place: 3 }, duel: { place: 1 }, time: { pace: 1 }, coins: { coins: 20 }, lava: { pace: 1 }, bakso: { soup: 30 }, chase: { bumps: 5 } };
const LATE = 20; // seconds past the target before a time trial is called off
const goalOf = ({ kind, goal }) => ({ ...DEFAULTS[kind], ...goal });
const racerOf = (race, me) => (typeof me === 'number' ? race.racers[me] : me);
const clamp01 = (v) => Math.min(1, Math.max(0, v));
const minutes = (t) => { const s = Math.max(0, Math.ceil(t)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };
const exact = (t) => { const c = Math.max(0, Math.round(t * 10)); return `${Math.floor(c / 600)}:${(c % 600 / 10).toFixed(1).padStart(4, '0')}`; };

/** Seconds allowed for a time trial. pace 1 = a clean run with drifts, 0.9 = relaxed, 1.05 = tight. */
export function timeTarget(rules, laps = rules.laps || LAPS, pace = 1) {
  return Math.round((laps * rules.len) / (PACE * pace) + 1);
}

/** The target as one short line. */
export function describeGoal(level, rules) {
  const g = goalOf(level);
  switch (level.kind) {
    case 'duel': return 'Finis duluan dari lawanmu';
    case 'time': return `Finis di bawah ${minutes(timeTarget(rules, level.laps, g.pace))}`;
    case 'coins': return `Kumpulkan ${g.coins} koin sebelum finis`;
    case 'lava': return 'Sampai finis tanpa terkejar lahar';
    case 'bakso': return `Antar bakso, kuahnya sisa minimal ${g.soup}%`;
    case 'chase': return `Seruduk pencurinya ${g.bumps} kali sebelum dia finis`;
    default: return g.place === 1 ? 'Finis juara 1' : g.place === 2 ? 'Finis minimal ke-2' : `Finis ${g.place} besar`;
  }
}

/* 1 star for passing, a second and a third for passing well. better = 0 (only just) and up. */
const rate = (better, two, three) => (better >= three ? 3 : better >= two ? 2 : 1);

/** null while the race is on, else the verdict for racer `me` (index or racer). */
export function judge(race, me) {
  const r = racerOf(race, me), { over } = race, kind = race.mode?.kind || 'race', g = goalOf({ kind, goal: race.mode?.goal });
  // once the clock ran out well ago a time trial is over too, or a player who stands still never gets a result
  const late = kind === 'time' && r.finished === null && race.time > timeTarget(race.track, race.laps, g.pace) + LATE;
  if (r.finished === null && !over && !late) return null;
  const time = r.finished ?? over?.time ?? race.time, place = r.place, hits = r.hits, coins = r.coins ?? 0, soup = r.soup ?? null, bumps = race.thief?.hits ?? 0;
  const say = (passed, stars, why) => ({ passed, stars: passed ? stars : 0, why, time, place, coins, soup, hits, bumps });
  if (over && !over.win) return say(false, 0, { lahar: 'Yah, kesusul lahar.', tumpah: 'Kuahnya habis di jalan.', lolos: `Pencurinya lolos. Baru kena ${bumps} dari ${g.bumps} serudukan.` }[over.why]);
  if (late) return say(false, 0, 'Waktunya udah habis.');
  switch (kind) {
    case 'time': {
      const target = timeTarget(race.track, race.laps, g.pace), left = target - time;
      return left >= 0 ? say(true, rate(left / target, 0.03, 0.06), `Sisa ${left.toFixed(1)} detik dari target.`) : say(false, 0, `Telat ${Math.max(0.1, -left).toFixed(1)} detik.`);
    }
    case 'coins': {
      const all = race.coins.length, spare = coins - g.coins;
      if (spare < 0) return say(false, 0, `Baru dapat ${coins} dari ${g.coins} koin.`);
      return say(true, coins >= all ? 3 : spare / Math.max(1, all - g.coins) >= 0.5 ? 2 : 1, coins >= all ? 'Semua koin kesapu bersih!' : `Dapat ${coins} dari ${all} koin.`);
    }
    case 'lava': return say(true, rate(race.lava.near, 10, 20), `Selamat! Lahar paling dekat ${Math.round(race.lava.near)} meter.`);
    case 'bakso': {
      if (soup < g.soup) return say(false, 0, `Kuahnya tinggal ${Math.floor(soup)}%, minimal ${g.soup}%.`);
      return say(true, rate((soup - g.soup) / Math.max(1, SOUP_FULL - g.soup), 0.35, 0.6), `Bakso sampai, kuahnya masih ${Math.floor(soup)}%.`);
    }
    case 'chase': { // how much of his way the thief still had to go
      const t = race.racers[race.thief.index], left = 1 - (t.s - race.track.start) / (race.laps * race.track.len);
      return say(true, rate(left, 0.3, 0.5), 'Pencurinya ketangkap!');
    }
    default: {
      if (place > g.place) return say(false, 0, `Finis ke-${place}, targetnya ${g.place === 1 ? 'juara 1' : g.place + ' besar'}.`);
      if (g.place > 1) return say(true, Math.max(1, 4 - place), place === 1 ? 'Juara 1!' : `Finis ke-${place}, masuk target.`);
      const clean = hits === 0 && r.lead >= 1;
      return say(true, clean ? 3 : hits <= 2 && r.lead >= 0.5 ? 2 : 1, clean ? 'Menang telak!' : 'Menang!');
    }
  }
}

/** What to do for each star: three short lines, for a level card or the result screen. */
export function starGoals(level, rules) {
  const g = goalOf(level), first = describeGoal(level, rules);
  switch (level.kind) {
    case 'time': { const t = timeTarget(rules, level.laps, g.pace); return [first, `Finis di bawah ${exact(t * 0.97)}`, `Finis di bawah ${exact(t * 0.94)}`]; }
    case 'coins': return [first, 'Dapat setengah dari koin sisanya', 'Sapu bersih semua koin'];
    case 'lava': return [first, 'Lahar selalu lebih dari 10 meter di belakang', 'Lahar selalu lebih dari 20 meter di belakang'];
    case 'bakso': { const at = (k) => Math.ceil(g.soup + (SOUP_FULL - g.soup) * k); return [first, `Kuah sisa ${at(0.35)}%`, `Kuah sisa ${at(0.6)}%`]; }
    case 'chase': return [first, 'Tangkap sebelum dia menempuh 70% jalan', 'Tangkap sebelum dia menempuh 50% jalan'];
    default: return g.place > 1 ? [first, 'Finis ke-2', 'Finis juara 1'] : [first, 'Menang unggul setengah detik, kena serangan paling banyak 2 kali', 'Menang unggul sedetik tanpa kena serangan'];
  }
}

/** The mode's gauge during the race: { label, value, ratio?, warn? }, or null for a plain race. */
export function hudFor(race, me) {
  const kind = race.mode?.kind, r = racerOf(race, me); if (!kind) return null;
  const g = goalOf({ kind, goal: race.mode.goal });
  switch (kind) {
    case 'time': {
      const target = timeTarget(race.track, race.laps, g.pace), left = target - Math.max(0, r.finished ?? race.time);
      return left >= 0 ? { label: 'Sisa waktu', value: minutes(left), ratio: clamp01(left / target), warn: left < 10 } : { label: 'Telat', value: minutes(-left), ratio: 0, warn: true };
    }
    case 'coins': return { label: 'Koin', value: `${r.coins}/${g.coins}`, ratio: clamp01(r.coins / g.coins), warn: r.lap === race.laps && r.coins < g.coins };
    case 'lava': { const gap = Math.max(0, r.s - race.lava.s); return { label: 'Jarak lahar', value: `${Math.round(gap)} m`, ratio: clamp01(gap / 60), warn: gap < 15 }; }
    case 'bakso': return { label: 'Kuah bakso', value: `${Math.ceil(r.soup)}%`, ratio: clamp01(r.soup / SOUP_FULL), warn: r.soup < g.soup + 10 };
    case 'chase': {
      const t = race.racers[race.thief.index], gone = (t.s - race.track.start) / (race.laps * race.track.len);
      return { label: 'Seruduk', value: `${race.thief.hits}/${g.bumps}`, ratio: clamp01(race.thief.hits / g.bumps), warn: gone > 0.8 && !race.over };
    }
    default: return null;
  }
}
