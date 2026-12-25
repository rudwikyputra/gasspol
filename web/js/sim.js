// Race rules and driving physics. Pure data: no three.js, no DOM, no clock of its own.
// A racer lives in track space: s = metres along the track (never wraps), x = metres right of the
// centre line, psi = heading away from the track direction (+ = right). On a shortcut (cut = its number)
// x and psi are against the lane instead, cd = metres along it, and s keeps counting progress. Each step takes one input
// per racer, so a remote player is just another source of inputs (see docs/adr/0002).

export const LAPS = 3;
export const STEP = 1 / 60;
export const WALL = 5.8; // edge of the road: walls where a track says so (rules.walls), and where bots stay
export const LIMIT = 18; // how far off the road a kart may go before it can't go further
export const LANE = 2.6; // half a shortcut
export const JOSS = 6; // seconds an Extrajoss lasts
export const COUNT = 3; // seconds of countdown before GO

export const KART_STATS = {
  kancil: { top: 26.0, accel: 1.6, turn: 1.85 },
  badai: { top: 27.4, accel: 1.2, turn: 1.6 },
  ombak: { top: 26.6, accel: 1.45, turn: 1.72 },
  gerobak: { top: 25.6, accel: 2.1, turn: 1.72 },
  angkot: { top: 26.3, accel: 1.8, turn: 1.76 },
  pinisi: { top: 27.1, accel: 1.35, turn: 1.78 },
  // shop specials (Adventure and free races only)
  bajaj: { top: 26.2, accel: 1.9, turn: 1.95 },
  becak: { top: 27.0, accel: 1.5, turn: 1.7 },
};
/* Adventure levels must be winnable by someone who drives well but knows no shortcuts, so rivals there
   start lower and catch up less than in a plain race. */
const STORY = { santai: 0.84, normal: 0.88, ngebut: 0.905 };
export const DIFFICULTY = { santai: 0.9, normal: 0.965, ngebut: 1.02 };

/* Adventure modes (docs/adventure.md). mode = { kind, goal }; the plain race has none of this. */
export const PACE = 27.5; // metres per second of a well driven race: what time targets and the lava are measured in
export const SOUP_FULL = 100;
const NO_ITEMS = ['time', 'lava', 'bakso', 'chase'];
const LAVA = { start: 30, wait: 1.5, speed: 0.87, leash: 42, touch: 1.6 }; // leash: how far behind it can ever drop
const SOUP = { hole: 4.6, wall: 5, edge: 4, slide: 1.2, cool: 0.16, trip: 2100 }; // spill per hole or wall, per second, and the trip length it is meant for
const THIEF = { lead: 30, rest: 2.4, dash: 1.5 }; // metres ahead at the start, seconds before the next hit counts, seconds of sprint after one

const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const wrap = (d, len) => ((((d + len / 2) % len) + len) % len) - len / 2;
export const DRIFT = { time: 1.5, zone: 0.55, chain: 3 };
/* Where a thing lying on the road is right now: some of them walk from side to side. */
export const hazardX = (h, time) => (h.sway ? h.x + h.sway * Math.sin(time * h.rate + h.s) : h.x);
const walled = (track, s) => { const q = ((s % track.len) + track.len) % track.len; return (track.walls || []).some(([a, b]) => (a <= b ? q >= a && q <= b : q >= a || q <= b)); };
export const NO_INPUT = Object.freeze({ steer: 0, gas: false, brake: false, drift: false, turbo: false, item: false });

function seeded(seed) {
  let s = seed | 0;
  return () => { s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

/**
 * track: { len, start, laps?, sample(s) -> {k, line}, pads: [{s, x, len, half}], boxes: [{s, x}],
 *          walls?: [[s0, s1]], cuts?: see makeCut in path.js, hazards?: [{s, x, sway, rate}] }
 * entries: [{ id, kart, bot, stats?, look?, name? }]  (grid order: first entry starts in front)
 * items: false = no crates. mode: { kind, goal } = an Adventure race, played by the first racer that isn't a bot.
 */
export function createRace(track, entries, { difficulty = 'normal', laps = track.laps || LAPS, seed = 1, items = true, mode = null } = {}) {
  const rnd = seeded(seed);
  const racers = entries.map((e, i) => ({
    index: i, id: e.id, kart: e.kart, bot: !!e.bot, stats: e.stats || KART_STATS[e.kart], look: e.look, name: e.name,
    s: track.start - 5 - Math.floor(i / 2) * 3.6 - (i % 2) * 1.6, x: (i % 2 ? 1 : -1) * 2.1, psi: 0, v: 0,
    drift: 0, charge: 0, chain: 0, missed: false, boost: 0, spin: 0, safe: 0, item: null, itemWait: 0,
    yaw: 0, turnRate: 0, rough: 0, gasHeld: -1, prevTurbo: false, prevItem: false,
    lap: 1, place: i + 1, finished: null, lane: ((i * 0.618034) % 1) * 2 - 1,
    cut: null, cd: 0, es: 0, joss: 0, bumped: 0, hits: 0, lead: 0,
    takes: !!e.bot && ((i * 0.618034) % 1) > 0.6, // some bots know the shortcuts
  }));
  const crates = items && !NO_ITEMS.includes(mode?.kind);
  const race = {
    track, racers, laps, difficulty, rnd, time: -COUNT, events: [], done: 0,
    boxes: crates ? track.boxes.map((b) => ({ s: b.s, x: b.x, off: 0 })) : [],
    shots: [], mines: [], nextId: 1, mode, over: null,
    hazards: mode ? [] : track.hazards || [], // Adventure levels keep the clear road they were balanced on
  };
  if (mode) setUp(race);
  return race;
}

/* ---------- Adventure modes ---------- */
/** The one the mode is about: the first racer that isn't a bot. */
export const player = (race) => race.racers.find((r) => !r.bot) || race.racers[0];

function setUp(race) {
  const { kind, goal = {} } = race.mode, { track, rnd } = race, me = player(race);
  for (const r of race.racers) r.takes = false; // shortcuts are the player's edge
  if (kind === 'coins') {
    // a few more than asked for, in short slanted rows spread over one lap
    const total = Math.ceil((goal.coins ?? 20) * (1.25 + 0.15 * (race.racers.length - 1))), rows = Math.ceil(total / 5), gap = (track.len - 40) / rows, step = Math.min(4, gap / 6);
    race.coins = [];
    for (let i = 0, side = rnd() < 0.5 ? -1 : 1; i < rows; i++, side = -side) {
      const x = side * (1.2 + rnd() * 2.2), slant = (rnd() - 0.5) * 0.9;
      for (let k = 0; k < 5 && race.coins.length < total; k++) race.coins.push({ s: (track.start + 30 + i * gap + k * step) % track.len, x: clamp(x + (k - 2) * slant, -4.2, 4.2), got: false, back: 0 });
    }
    for (const r of race.racers) r.coins = 0;
  } else if (kind === 'lava') race.lava = { s: me.s - LAVA.start, near: LAVA.start };
  else if (kind === 'bakso') {
    me.soup = SOUP_FULL; race.holes = [];
    const n = Math.round(track.len / 48), gap = (track.len - 60) / n;
    for (let i = 0; i < n; i++) race.holes.push({ s: (track.start + 45 + (i + rnd() * 0.5) * gap) % track.len, x: (rnd() * 2 - 1) * 3.8 });
    race.jolt = 0;
  } else if (kind === 'chase') {
    const t = race.racers.find((r) => r !== me); if (!t) return;
    t.s = me.s + THIEF.lead; t.x = 0; t.boost = THIEF.dash;
    race.thief = { index: t.index, hits: 0, rest: 0 };
  }
}

function end(race, win, why) {
  if (race.over) return;
  race.over = { win, why, time: race.time }; emit(race, 'over', player(race), { win, why });
}

function spill(race, r, amount, by) {
  if (r.finished !== null || race.over) return;
  const before = r.soup;
  r.soup = Math.max(0, r.soup - amount * clamp(SOUP.trip / (race.laps * race.track.len), 0.5, 2)); // a long trip is no harder than a short one
  // drips are told once for every 5 lost, a jolt every time
  if (by === 'lubang' || by === 'dinding' || Math.ceil(before / 5) !== Math.ceil(r.soup / 5) && by !== 'dingin') emit(race, 'spill', r, { by, soup: r.soup });
  if (r.soup <= 0) end(race, false, 'tumpah');
}

/* What the mode does each step, after everyone has moved. */
function modeStep(race, dt) {
  const { track } = race, len = track.len, me = player(race), { goal = {} } = race.mode;
  if (race.coins) for (const c of race.coins) {
    if (c.back > 0 && (c.back -= dt) <= 0) c.got = false;
    if (c.got) continue;
    for (const r of race.racers) {
      if (r.finished !== null || r.cut !== null || Math.abs(r.x - c.x) > 1.5 || Math.abs(wrap(r.s - c.s, len)) > 1.4) continue;
      c.got = true; if (r !== me) c.back = 4; // what a rival takes comes back, so there is always enough
      r.coins += 1; emit(race, 'coin', r, { coins: r.coins }); break;
    }
  }
  if (race.lava) {
    const L = race.lava;
    if (race.over) L.s = Math.min(me.s + 3, L.s + 5 * dt);
    else if (me.finished === null && race.time > LAVA.wait) {
      L.s = Math.max(L.s + PACE * LAVA.speed * (goal.pace ?? 1) * dt, me.s - LAVA.leash);
      L.near = Math.min(L.near, me.s - L.s);
      if (me.s - L.s <= LAVA.touch) { emit(race, 'caught', me); end(race, false, 'lahar'); }
    }
  }
  if (race.holes) {
    race.jolt = Math.max(0, race.jolt - dt);
    const out = me.cut === null ? Math.max(0, Math.abs(me.x) - 5.3) : 0;
    spill(race, me, SOUP.cool * dt, 'dingin');
    if (out > 0 && me.v > 4) spill(race, me, SOUP.edge * Math.min(2, 0.6 + out * 0.4) * dt, 'tepi');
    if (me.drift) spill(race, me, SOUP.slide * dt, 'geser');
    for (const e of race.events) if (e.type === 'bump' && e.r === me.index && race.jolt <= 0) { race.jolt = 0.5; spill(race, me, SOUP.wall + e.force * 14, 'dinding'); break; }
    if (race.jolt <= 0 && me.cut === null) for (const h of race.holes) {
      if (Math.abs(me.x - h.x) > 1.15 || Math.abs(wrap(me.s - h.s, len)) > 1) continue;
      race.jolt = 0.5; me.v *= 0.93; spill(race, me, SOUP.hole * clamp(me.v / 24, 0.2, 1.2), 'lubang'); break;
    }
  }
  if (race.thief) {
    const T = race.thief, t = race.racers[T.index]; T.rest = Math.max(0, T.rest - dt);
    if (!race.over && (t.finished !== null || me.finished !== null)) end(race, false, 'lolos');
  }
}

/* A knock between the player and the thief counts, then the thief gets a moment to run. */
function ram(race, A, B) {
  const T = race.thief, me = player(race), t = race.racers[T.index];
  if (race.over || T.rest > 0 || !(A === t && B === me || A === me && B === t)) return;
  T.hits += 1; T.rest = THIEF.rest; t.boost = Math.max(t.boost, THIEF.dash); me.v *= 0.92;
  emit(race, 'ram', me, { other: t.index, hits: T.hits });
  if (T.hits >= (race.mode.goal?.bumps ?? 5)) { t.boost = 0; end(race, true, 'berhenti'); }
}

/* Once the mode is decided the karts roll out; whoever lost, and the thief, brakes. */
function rollOut(race, r) {
  const stop = !race.over.win || race.thief?.index === r.index;
  return { ...NO_INPUT, steer: botInput(race, r).steer, brake: stop && r.v > 1 };
}

const emit = (race, type, r, extra) => race.events.push({ type, r: r ? r.index : -1, ...extra });
export const progress = (race, r) => r.s - race.track.start;

function giveItem(race, r) {
  if (r.item) return;
  const n = race.racers.length - 1, back = n ? (r.place - 1) / n : 0, roll = race.rnd();
  // leaders mostly get traps, the back of the pack mostly gets speed
  r.item = roll < 0.22 + back * 0.45 ? 'turbo' : roll < 0.62 + back * 0.25 ? 'bola' : 'ranjau';
  if (back === 0 && r.item === 'bola') r.item = 'ranjau';
  if (race.rnd() < 0.04 + back * 0.16) r.item = 'joss'; // now and then an Extrajoss, more often at the back
  emit(race, 'pickup', r, { item: r.item });
}

function useItem(race, r) {
  if (!r.item || r.spin > 0) return;
  if (r.cut !== null && (r.item === 'bola' || r.item === 'ranjau')) return; // they belong to the main road: keep it for later
  if (r.item === 'joss') { r.joss = JOSS; r.boost = Math.max(r.boost, 0.8); emit(race, 'joss', r); }
  else if (r.item === 'turbo') { r.boost = Math.max(r.boost, 1.8); emit(race, 'boost', r, { level: 3 }); }
  else if (r.item === 'bola') { race.shots.push({ id: race.nextId++, s: r.s + 2.2, x: r.x, v: Math.max(r.v, 20) + 18, owner: r.index, life: 3.5 }); emit(race, 'throw', r); }
  else { race.mines.push({ id: race.nextId++, s: r.s - 2.6, x: r.x, owner: r.index, life: 25, arm: 0.5 }); if (race.mines.length > 14) race.mines.shift(); emit(race, 'drop', r); }
  r.item = null;
}

function hit(race, r, by, from = -1) {
  if (r.safe > 0 || r.spin > 0 || r.joss > 0 || r.finished !== null) return false;
  r.spin = 1.15; r.safe = 2.6; r.v *= 0.35; r.boost = 0; r.drift = 0; r.charge = 0; r.chain = 0; r.hits += 1;
  emit(race, 'hit', r, { by, from }); return true;
}

function turbo(race, r) {
  r.chain += 1; r.boost = Math.max(r.boost, 0.55 + r.chain * 0.25); r.charge = 0;
  emit(race, 'boost', r, { level: r.chain });
}

function drive(race, r, input, dt) {
  const { track } = race, st = r.stats;
  const running = race.time >= 0;
  const turboEdge = input.turbo && !r.prevTurbo, itemEdge = input.item && !r.prevItem;
  r.prevTurbo = input.turbo; r.prevItem = input.item;

  if (!running) { // countdown: pressing gas just before GO pays off
    const pressing = input.gas || input.drift;
    if (pressing && r.gasHeld < 0) r.gasHeld = -race.time;
    if (!pressing) r.gasHeld = -1;
    return;
  }
  if (race.time - dt < 0 && r.gasHeld >= 0.05 && r.gasHeld <= 0.75) { r.boost = 1.2; emit(race, 'start', r); }

  r.boost = Math.max(0, r.boost - dt); r.safe = Math.max(0, r.safe - dt); r.joss = Math.max(0, r.joss - dt); r.bumped = Math.max(0, r.bumped - dt); r.rough = Math.max(0, r.rough - dt);
  const cut = r.cut === null ? null : track.cuts[r.cut];
  const spinning = r.spin > 0; if (spinning) r.spin = Math.max(0, r.spin - dt);
  const i = spinning ? NO_INPUT : input;
  if (itemEdge && !spinning) useItem(race, r);

  // speed
  let top = st.top * (r.bot ? botPace(race, r) : 1);
  // off the road: the farther, the slower
  const off = cut ? 0 : Math.max(0, Math.abs(r.x) - 5.1), rough = off > 0 && r.boost <= 0 && r.joss <= 0;
  if (rough) top *= Math.max(0.35, 0.84 - off * 0.045);
  const rush = r.boost > 0 || r.joss > 0;
  if (rush) top *= r.joss > 0 ? 1.42 : 1.3;
  if (spinning) r.v *= Math.exp(-1.6 * dt);
  else if (i.brake) r.v = Math.max(-7, r.v - (r.v > 0 ? 34 : 9) * dt);
  else if (i.gas || rush) {
    if (r.v < top) r.v = Math.min(top, r.v + (top - r.v) * (rush ? 3.4 : st.accel * 0.75) * dt + (r.v < top - 1 ? 3 * dt : 0));
    else r.v -= (r.v - top) * (rough ? 3 : 1.4) * dt;
  } else r.v *= Math.exp(-0.55 * dt);

  // drift: hold to slide, release or tap turbo while the bar is in the zone
  if (!r.drift && i.drift && Math.abs(i.steer) > 0.25 && r.v > 11) { r.drift = Math.sign(i.steer); r.charge = 0; r.chain = 0; r.missed = false; emit(race, 'drift', r); }
  else if (r.drift) {
    const inZone = r.charge >= DRIFT.zone && !r.missed && r.chain < DRIFT.chain;
    if (!i.drift || r.v < 9 || spinning) { if (inZone && !spinning) turbo(race, r); r.drift = 0; r.charge = 0; r.chain = 0; }
    else {
      if (turboEdge && r.chain < DRIFT.chain && !r.missed) { if (inZone) turbo(race, r); else { r.missed = true; emit(race, 'miss', r); } }
      else if (r.chain < DRIFT.chain) { r.charge += dt / DRIFT.time; if (r.charge > 1) { r.charge = 0; r.missed = false; } }
    }
  }

  // heading
  const bend = cut ? cut.sample(r.cd) : track.sample(r.s), grip = clamp(r.v / 9, -1, 1), lock = clamp(1.12 - Math.abs(r.v) / 190, 0.9, 1.1);
  let omega = i.steer * st.turn * grip * lock;
  if (r.drift) omega = st.turn * (r.drift * 0.52 + i.steer * 0.52);
  const ds = (r.v * Math.cos(r.psi)) / Math.max(0.5, 1 + bend.k * r.x);
  r.turnRate = omega;
  r.psi += (omega + bend.k * ds * 0.72) * dt; // 0.72: the kart follows part of each bend by itself
  if (!r.drift && Math.abs(i.steer) < 0.15) r.psi *= Math.exp(-1.7 * dt);
  r.psi = clamp(r.psi, -1.05, 1.05);

  // move, then stop at the edge: a wall on bridges and in tunnels, a far limit everywhere else
  if (cut) { r.cd += ds * dt; r.s = r.es + cut.span * clamp(r.cd / cut.len, 0, 1); } else r.s += ds * dt;
  r.x += (r.v * Math.sin(r.psi) - (r.drift ? r.drift * r.v * 0.06 : 0)) * dt;
  // on the inside of a tight bend, stop short of its centre: past that, further along the road is further back
  const open = bend.k * r.x < 0 ? clamp(0.8 / Math.abs(bend.k), WALL, LIMIT) : LIMIT;
  const limit = cut ? LANE : r.bot || walled(track, r.s) ? WALL : open, over = Math.abs(r.x) - limit;
  if (over > 1) { r.x -= Math.sign(r.x) * Math.min(over, 16 * dt); r.v *= Math.exp(-1.5 * dt); } // met a wall from far out: eased back in
  else if (over > 0) {
    const side = Math.sign(r.x), into = Math.max(0, Math.sin(r.psi) * side);
    if (into > 0.12 && r.v > 10) emit(race, 'bump', r, { force: into });
    r.x = side * limit; r.v *= 1 - clamp(into * 0.5, 0, 0.4); r.v *= Math.exp(-0.5 * dt); r.psi -= side * into * 0.9;
  }
  if (cut) {
    if (r.cd >= cut.len) { // out of the far end
      const out = cut.leave(r.x);
      r.s = r.es + cut.span; r.x = clamp(out.x, -WALL, WALL); r.psi = clamp(r.psi + out.turn, -1.05, 1.05); r.cut = null;
    }
  } else if (r.v > 6 && (!r.bot || r.takes)) enterCut(race, r);

  // what the kart looks like, on top of where it is heading
  if (r.spin > 0) r.yaw += dt * 11;
  else {
    if (Math.abs(r.yaw) > Math.PI) r.yaw = Math.atan2(Math.sin(r.yaw), Math.cos(r.yaw)); // unwind a spin the short way
    const lean = r.drift ? r.drift * 0.42 + i.steer * 0.14 : i.steer * 0.08;
    r.yaw += (lean - r.yaw) * Math.min(1, dt * 8);
  }

  // pads and crates
  const len = track.len;
  if (r.cut === null) for (const p of track.pads) {
    const d = (((r.s - p.s) % len) + len) % len;
    if (d < p.len && Math.abs(r.x - p.x) < p.half) { if (r.boost < 0.6) emit(race, 'pad', r); r.boost = Math.max(r.boost, 1.1); }
  }
  if (r.cut === null) for (const b of race.boxes) {
    if (b.off > 0 || Math.abs(r.x - b.x) > 1.5 || Math.abs(wrap(r.s - b.s, len)) > 1.6) continue;
    b.off = 4; giveItem(race, r);
  }

  // something lying (or walking) on the road: it takes the speed and the drift away
  if (r.cut === null && r.joss <= 0 && r.rough <= 0 && r.spin <= 0) for (const h of race.hazards) {
    if (Math.abs(wrap(r.s - h.s, len)) > 1.3 || Math.abs(r.x - hazardX(h, race.time)) > 1.15) continue;
    r.rough = 1.2; r.v *= 0.6; r.boost = 0; r.drift = 0; r.charge = 0; r.chain = 0;
    emit(race, 'rough', r); break;
  }

  r.lap = clamp(Math.floor(progress(race, r) / len) + 1, 1, race.laps);
  if (r.finished === null && progress(race, r) >= race.laps * len) {
    r.finished = race.time; race.done += 1; r.item = null; emit(race, 'finish', r);
    r.lead = race.racers.reduce((m, o) => (o === r ? m : Math.min(m, r.s - o.s)), Infinity) / Math.max(12, r.v); // seconds ahead of the next one
  }
}

// driving into the mouth of a shortcut, on its side of the road
function enterCut(race, r) {
  const cuts = race.track.cuts || [], len = race.track.len;
  for (let k = 0; k < cuts.length; k++) {
    const c = cuts[k], d = wrap(r.s - c.from, len), lean = r.x * c.side;
    if (d < 0 || d >= 8 || lean < 3 || lean > 9) continue; // the outer part of the road, on the arrows' side
    const at = c.enter(r.s, r.x); if (Math.abs(at.x) > 7) continue;
    r.cut = k; r.cd = at.d; r.es = r.s - d; r.x = clamp(at.x, -LANE, LANE); r.psi = clamp(r.psi + at.turn, -1.05, 1.05); r.drift = 0;
    emit(race, 'shortcut', r); return;
  }
}

// bots run a little faster when behind the player and ease off when far ahead
function botPace(race, r) {
  const base = DIFFICULTY[race.difficulty] ?? DIFFICULTY.normal;
  let me = null; for (const o of race.racers) if (!o.bot && (!me || o.s > me.s)) me = o; // the leading human
  if (!me) return base;
  if (race.thief?.index === r.index) return thiefPace(race, r.s - me.s);
  if (race.mode) return ((STORY[race.difficulty] ?? STORY.normal) - (race.mode.kind === 'duel' ? 0.02 : 0)) * (1 + clamp((me.s - r.s) * 0.0022, -0.1, 0.05)) * (1 + r.lane * 0.015);
  return base * (1 + clamp((me.s - r.s) * 0.0022, -0.07, 0.11)) * (1 + r.lane * 0.015);
}

// the thief lets nobody stay on its bumper for free, but never quite gets away either
function thiefPace(race, gap) {
  const base = (DIFFICULTY[race.difficulty] ?? DIFFICULTY.normal) / DIFFICULTY.normal;
  return base * (gap > 70 ? 0.68 : gap > 30 ? 0.76 : gap > 0 ? 0.86 : 1.03);
}

/* Where a mode wants a computer driver to be on the road, or null. */
function modeGoal(race, r, line) {
  const len = race.track.len;
  if (race.coins && r.finished === null) {
    let best = null, near = 34;
    for (const c of race.coins) { const d = wrap(c.s - r.s, len); if (!c.got && d > 1 && d < near && Math.abs(c.x - r.x) < (r.bot ? 1.6 : 0.6 + d * 0.28)) { near = d; best = c; } }
    if (best) return best.x;
  }
  if (race.holes) for (const h of race.holes) { const d = wrap(h.s - r.s, len); if (d > -0.5 && d < 34 && Math.abs(h.x - line) < 1.9) return h.x > 0 ? h.x - 2.2 : h.x + 2.2; }
  if (race.thief && !race.over) {
    const t = race.racers[race.thief.index], me = player(race), d = t.s - me.s;
    if (r === me && d > -2 && d < 40) return t.x;
    if (r === t && d > 0 && d < 13 && Math.abs(t.x - me.x) < 2.6) return clamp(t.x + (t.x >= me.x ? 2.5 : -2.5), -4.5, 4.5); // swerve away
  }
  return null;
}

/** Input for a computer driver (also drives the player's kart after the finish line). */
export function botInput(race, r) {
  const { track } = race, len = track.len;
  if (race.time < 0) return { ...NO_INPUT, gas: -race.time < 0.3 + (r.lane + 1) * 0.5 };
  const cut = r.cut === null ? null : track.cuts[r.cut];
  const look = 7 + r.v * 0.38, ahead = cut ? cut.sample(r.cd + look) : track.sample(r.s + look);
  let goal = clamp(ahead.line * 0.75 + r.lane * 2.4 + Math.sin(race.time * 0.4 + r.index * 2.1) * 0.6, -4.3, 4.3);
  if (cut) goal = 0;
  else if (r.takes) for (const c of track.cuts || []) { const d = wrap(r.s - c.from, len); if (d > -45 && d < 6) goal = c.side * 4.8; }
  for (const m of race.mines) { const d = wrap(m.s - r.s, len); if (d > 0 && d < 16 && Math.abs(m.x - goal) < 1.8) goal = m.x > 0 ? m.x - 2.4 : m.x + 2.4; }
  for (const h of race.hazards) {
    const d = wrap(h.s - r.s, len); if (cut || d <= 0 || d > 20) continue;
    const x = hazardX(h, race.time + d / Math.max(8, r.v)); // where it will be when we get there
    if (Math.abs(x - goal) < 2) goal = x > 0 ? x - 2.6 : x + 2.6;
  }
  if (!r.item) for (const b of race.boxes) { const d = wrap(b.s - r.s, len); if (b.off <= 0 && d > 2 && d < 20 && Math.abs(b.x - r.x) < 2.6) { goal = b.x; break; } }
  if (race.mode && !cut) goal = modeGoal(race, r, goal) ?? goal;
  const here = cut ? cut.sample(r.cd) : track.sample(r.s), want = Math.atan((goal - r.x) / look);
  const omega = -here.k * r.v * 0.72 + (want - r.psi) * 3.2;
  const bendy = !cut && Math.abs(ahead.k) > 0.028 || (r.drift && Math.abs(here.k) > 0.016);
  const driftDir = r.drift || Math.sign(-ahead.k);
  const drift = !!(bendy && !race.holes && race.thief?.index !== r.index && r.v > 15 && (r.drift || (Math.abs(r.x) < 3.5 && r.lane + race.rnd() > 0.2)));
  let steer = omega / r.stats.turn;
  if (r.drift) steer = (omega / r.stats.turn - r.drift * 0.52) / 0.52;
  else if (drift) steer = driftDir * Math.max(0.3, Math.abs(steer));
  const turboNow = r.drift && r.charge > DRIFT.zone + 0.12 + (r.index % 3) * 0.08 && !r.prevTurbo;
  let item = false;
  if (r.item) {
    r.itemWait += STEP;
    const others = race.racers.filter((o) => o !== r);
    const target = others.some((o) => { const d = o.s - r.s; return d > 3 && d < 45; });
    const chaser = others.some((o) => { const d = r.s - o.s; return d > 2 && d < 22; });
    if (!r.prevItem && r.item === 'joss') item = true;
    else if (r.itemWait > 1 && !r.prevItem && ((r.item === 'turbo' && Math.abs(ahead.k) < 0.02) || (r.item === 'bola' && target) || (r.item === 'ranjau' && chaser) || r.itemWait > 7)) item = true;
  } else r.itemWait = 0;
  const wait = race.thief && !race.over && r === player(race) && race.racers[race.thief.index].s < r.s - 1; // ran past the thief: let it come
  return { steer: clamp(steer, -1, 1), gas: !wait, brake: false, drift, turbo: !!turboNow, item };
}

function projectiles(race, dt) {
  const len = race.track.len;
  for (const q of race.shots) {
    q.life -= dt; q.s += q.v * dt;
    let best = null, near = 40;
    for (const o of race.racers) { const d = o.s - q.s; const gap = wrap(d, len); if (o.index !== q.owner && o.cut === null && gap > -1 && gap < near && o.finished === null) { near = gap; best = o; } }
    if (best) q.x += clamp(best.x - q.x, -9 * dt, 9 * dt);
    else q.x += (race.track.sample(q.s).line * 0.4 - q.x) * Math.min(1, dt);
    for (const o of race.racers) {
      if (o.index === q.owner || o.cut !== null || Math.abs(wrap(o.s - q.s, len)) >= 1.7 || Math.abs(o.x - q.x) >= 1.5) continue;
      if (o.joss > 0) { q.life = 0; emit(race, 'smash', o); } else if (hit(race, o, 'bola', q.owner)) q.life = 0;
    }
  }
  for (const m of race.mines) {
    m.life -= dt; m.arm = Math.max(0, m.arm - dt);
    if (m.arm > 0) continue;
    for (const o of race.racers) {
      if (o.cut !== null || Math.abs(wrap(o.s - m.s, len)) >= 1.3 || Math.abs(o.x - m.x) >= 1.3) continue;
      if (o.joss > 0) { m.life = 0; emit(race, 'smash', o); break; }
      if (hit(race, o, 'ranjau', m.owner)) { m.life = 0; break; }
    }
  }
  race.shots = race.shots.filter((q) => q.life > 0);
  race.mines = race.mines.filter((m) => m.life > 0);
}

function contacts(race) {
  const len = race.track.len, L = race.racers;
  for (let a = 0; a < L.length; a++) for (let b = a + 1; b < L.length; b++) {
    const A = L[a], B = L[b];
    if (A.cut !== B.cut) continue; // one of them is on another road
    const ds = A.cut === null ? wrap(A.s - B.s, len) : A.cd - B.cd, dx = A.x - B.x;
    if (Math.abs(ds) >= 2.7 || Math.abs(dx) >= 1.75) continue;
    if (race.thief) ram(race, A, B);
    const push = (1.75 - Math.abs(dx)) * 0.2, side = dx >= 0 ? 1 : -1, edge = (o) => (o.cut !== null ? LANE : o.bot ? WALL : LIMIT);
    A.x = clamp(A.x + side * push, -edge(A), edge(A)); B.x = clamp(B.x - side * push, -edge(B), edge(B));
    // an Extrajoss driver sends the other one flying
    if (A.joss > 0 !== B.joss > 0) {
      const [strong, weak, away] = A.joss > 0 ? [A, B, -side] : [B, A, side];
      if (hit(race, weak, 'joss', strong.index)) { weak.x = clamp(weak.x + away * 1.8, -edge(weak), edge(weak)); continue; }
    }
    if (!(A.bumped > 0 || B.bumped > 0) && (Math.abs(A.v - B.v) > 2.5 || push > 0.12)) { A.bumped = B.bumped = 0.7; emit(race, 'knock', A, { other: B.index }); }
    if (Math.abs(dx) < 1.2) { // nose to tail: the one behind gives a little speed to the one in front
      const [back, front] = ds < 0 ? [A, B] : [B, A];
      if (back.v > front.v) { const give = (back.v - front.v) * 0.25; back.v -= give; front.v += give * 0.6; }
    }
  }
}

function standings(race) {
  const order = [...race.racers].sort((a, b) => {
    if (a.finished !== null || b.finished !== null) return (a.finished ?? 1e9) - (b.finished ?? 1e9);
    return b.s - a.s;
  });
  order.forEach((r, i) => { r.place = i + 1; });
}

/** Advance one fixed step. inputs[i] overrides racer i; racers without one drive themselves. */
export function stepRace(race, inputs = [], dt = STEP) {
  const before = race.time; race.time += dt;
  if (before < 0 && race.time >= 0) emit(race, 'go');
  else if (race.time < 0 && Math.ceil(-before) !== Math.ceil(-race.time)) emit(race, 'count', null, { n: Math.ceil(-race.time) });
  for (const b of race.boxes) b.off = Math.max(0, b.off - dt);
  for (const r of race.racers) drive(race, r, race.over ? rollOut(race, r) : r.finished !== null || !inputs[r.index] ? botInput(race, r) : inputs[r.index], dt);
  if (race.time >= 0) { projectiles(race, dt); contacts(race); standings(race); if (race.mode) modeStep(race, dt); }
}

/** Times for everyone, estimating those still on the road. */
export function results(race) {
  const total = race.laps * race.track.len;
  return [...race.racers]
    .map((r) => ({ index: r.index, id: r.id, time: r.finished ?? race.time + Math.max(0, total - progress(race, r)) / Math.max(12, r.stats.top * 0.9), done: r.finished !== null }))
    .sort((a, b) => a.time - b.time);
}

/* A whole race as plain data, so the screen can send it to the other devices. */
const KEPT = ['bot', 's', 'x', 'psi', 'v', 'drift', 'charge', 'chain', 'missed', 'boost', 'spin', 'safe', 'item', 'yaw', 'turnRate', 'gasHeld', 'prevTurbo', 'prevItem', 'lap', 'place', 'finished', 'itemWait', 'cut', 'cd', 'es', 'joss', 'bumped', 'rough'];
const short = (v) => (typeof v === 'number' ? Math.round(v * 1e4) / 1e4 : v);
export const snapshot = (race) => ({
  t: race.time, done: race.done, next: race.nextId,
  r: race.racers.map((r) => KEPT.map((k) => short(r[k]))),
  b: race.boxes.map((b) => short(b.off)),
  q: race.shots.map((o) => ({ ...o, s: short(o.s), x: short(o.x) })),
  m: race.mines.map((o) => ({ ...o })),
});
export function restore(race, snap) {
  race.time = snap.t; race.done = snap.done; race.nextId = snap.next;
  race.racers.forEach((r, i) => KEPT.forEach((k, j) => { r[k] = snap.r[i][j]; }));
  race.boxes.forEach((b, i) => { b.off = snap.b[i]; });
  race.shots = snap.q.map((o) => ({ ...o })); race.mines = snap.m.map((o) => ({ ...o }));
}
