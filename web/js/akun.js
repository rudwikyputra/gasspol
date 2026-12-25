// Optional account, game side. Guests keep everything on the device; signing in also keeps a copy online.
// No DOM here: the page passes in storage, fetch and the progress object, so the rules can be tested.

const obj = (v) => (v && typeof v === 'object' && !Array.isArray(v) ? v : {});
const keys = (...all) => [...new Set(all.flatMap((o) => Object.keys(obj(o))))];
export function same(a, b) {
  if (a === b) return true;
  if (Array.isArray(a)) return Array.isArray(b) && a.length === b.length && a.every((v, i) => same(v, b[i]));
  if (!a || !b || typeof a !== 'object' || typeof b !== 'object') return false;
  return keys(a, b).every((k) => same(a[k], b[k]));
}

/**
 * Combines this device's progress with the account's.
 * base: what both had the last time they matched (null on the first login from this device).
 * Stars, things bought and mods are never lost. Coins follow what was earned and spent since `base`.
 */
export function mergeProgress(base, local, remote) {
  if (!remote) return local;
  if (!local) return remote;
  const highest = (a, b) => Object.fromEntries(keys(a, b).map((k) => [k, Math.max(obj(a)[k] || 0, obj(b)[k] || 0)]));
  // equipped things: the device's choice wins if it changed it since the last match
  const choose = (was, here, there) => (base ? (same(here, was) ? there : here) : (here ?? there));
  const picks = (was, here, there) => Object.fromEntries(keys(was, here, there)
    .map((k) => [k, choose(obj(was)[k], obj(here)[k], obj(there)[k])]).filter(([, v]) => v !== undefined));
  const out = {
    coins: Math.max(0, base ? remote.coins + local.coins - base.coins : Math.max(local.coins, remote.coins)),
    stars: highest(local.stars, remote.stars),
    owned: [...new Set([...(remote.owned || []), ...(local.owned || [])])],
    mods: Object.fromEntries(keys(local.mods, remote.mods).map((k) => [k, highest(obj(local.mods)[k], obj(remote.mods)[k])])),
    paint: picks(base?.paint, local.paint, remote.paint),
    wear: {},
  };
  for (const d of keys(base?.wear, local.wear, remote.wear)) {
    const worn = picks(obj(base?.wear)[d], obj(local.wear)[d], obj(remote.wear)[d]);
    if (Object.keys(worn).length) out.wear[d] = worn;
  }
  return out;
}

const bytes = (b) => btoa(String.fromCharCode(...new Uint8Array(b))).replaceAll('+', '-').replaceAll('/', '_').replaceAll('=', '');
const SESSION = 'akun', SYNC = 'akun-sinkron', PENDING = 'akun-masuk', DEVICE = 'akun-alat';
const EMPTY = { coins: 0, stars: {}, owned: [], mods: {}, paint: {}, wear: {} };
const TIMEOUT = 10000; // a hung request must not hold up saving, leaving or deleting
const random = () => bytes(crypto.getRandomValues(new Uint8Array(16)));
/* two tabs of the game must not save at the same moment */
const exclusive = (job) => (globalThis.navigator?.locks ? navigator.locks.request('gasspol-akun', job) : job());

/** https address of the account server, from the relay address in config.js. Empty: no accounts. */
export const accountBase = (relay) => (relay ? relay.replace(/^ws/, 'http').replace(/\/+$/, '') : '');

/**
 * { base, storage: {get,set}, progress: {snapshot, replace, reload}, fetch, go(url), onChange(), delay }
 * status(): 'tamu' (guest) | 'menyimpan' | 'tersimpan' | 'gagal' | 'habis' (login ran out) | 'hilang' (account deleted)
 */
export function createAccount({ base, storage, progress, fetch: send = (...a) => fetch(...a), go, onChange = () => {}, delay = 2000 }) {
  let session = storage.get(SESSION, null), status = session ? 'menyimpan' : 'tamu', timer = null, queue = Promise.resolve(), writing = false;
  const set = (s) => { status = s; onChange(); };
  const keep = (s) => { session = s; storage.set(SESSION, s); };
  /* another tab may have logged in or out */
  const look = () => { session = storage.get(SESSION, null); return session; };
  const device = () => { let d = storage.get(DEVICE, null); if (!d) storage.set(DEVICE, (d = random())); return d; };
  const call = (path, method = 'GET', body, token = session?.token) => send(base + path, {
    method, signal: AbortSignal.timeout(TIMEOUT),
    headers: { ...(token && { authorization: 'Bearer ' + token }), ...(body && { 'content-type': 'application/json' }) }, body: body && JSON.stringify(body),
  });
  /* the server no longer takes our login; a deleted account leaves the device's progress as a guest's */
  const refused = (code) => {
    if (code !== 401 && code !== 410) return false;
    if (code === 410) storage.set(SYNC, null);
    keep(null); set(code === 410 ? 'hilang' : 'habis'); return true;
  };
  const apply = (data) => { writing = true; try { progress.replace(data); } finally { writing = false; } };

  async function once() {
    const who = look();
    if (!who) return false;
    set('menyimpan');
    const stillMe = () => look()?.token === who.token;
    try {
      for (let round = 0; round < 3; round++) {
        const res = await call('/akun', 'GET', null, who.token);
        if (!stillMe() || refused(res.status)) return false;
        if (!res.ok) break;
        const remote = await res.json(), last = storage.get(SYNC, null);
        if (remote.name !== who.name) { who.name = remote.name; keep(who); }
        progress.reload(); // read after waiting, so nothing earned meanwhile (here or in another tab) is missed
        const local = progress.snapshot();
        const mine = !last?.owner || last.owner === who.id; // a guest's, or already this account's
        const known = last?.owner === who.id && last.born === remote.born;
        // if our last save arrived (even when its answer got lost), that copy is what both sides last agreed on
        const agreed = !known ? null : last.save && remote.saves?.[device()] === last.save ? last.sent : last.base;
        const merged = mine ? mergeProgress(agreed, local, remote.progress) : (remote.progress || EMPTY);
        if (!same(merged, local)) apply(merged);
        const mark = { owner: who.id, born: remote.born };
        storage.set(SYNC, { ...mark, base: remote.progress });
        if (same(merged, remote.progress)) { set('tersimpan'); return true; }
        const save = random();
        storage.set(SYNC, { ...mark, base: remote.progress, sent: merged, save });
        const put = await call('/akun', 'PUT', { rev: remote.rev, progress: merged, device: device(), save }, who.token);
        if (!stillMe()) return false;
        if (put.status === 409) continue; // another device saved first: combine again
        if (refused(put.status)) return false;
        if (!put.ok) break;
        storage.set(SYNC, { ...mark, base: merged });
        set('tersimpan'); return true;
      }
    } catch { /* offline, or too slow */ }
    if (stillMe()) set('gagal');
    return false;
  }
  const sync = () => { clearTimeout(timer); return (queue = queue.then(() => exclusive(once)).catch(() => false)); };

  return {
    status: () => status, name: () => look()?.name || '', signedIn: () => !!look(),
    /** What the server has switched on: { login, voucher }. */
    async available() {
      const off = { login: false, voucher: false };
      if (!base) return off;
      try { const res = await call('/auth/config', 'GET', null, null); if (!res.ok) return off; const on = await res.json(); return { login: !!on.login, voucher: !!on.voucher }; } catch { return off; }
    },
    /** { grants } for a good code, otherwise { why: 'salah' | 'banyak' | 'gagal' }. No login needed. */
    async redeem(code) {
      try {
        const res = await call('/voucher', 'POST', { code }, null);
        if (res.ok) return { grants: (await res.json()).grants };
        return { why: res.status === 404 ? 'salah' : res.status === 429 ? 'banyak' : 'gagal' };
      } catch { return { why: 'gagal' }; }
    },
    /** Leaves the game for Google's page; comes back to `back` with #masuk=... */
    async login(back) {
      const verifier = bytes(crypto.getRandomValues(new Uint8Array(32)));
      const challenge = bytes(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(verifier)));
      storage.set(PENDING, verifier);
      go(`${base}/auth/start?back=${encodeURIComponent(back)}&challenge=${challenge}`);
    },
    /** Call once on load with location.hash. Returns 'masuk', 'gagal' or null (not a login return). */
    async finish(hash) {
      if (hash === '#masuk_gagal') return 'gagal';
      const code = hash.match(/^#masuk=([A-Za-z0-9_.-]+)$/)?.[1];
      if (!code) return null;
      const verifier = storage.get(PENDING, null); storage.set(PENDING, null);
      if (!verifier) return 'gagal'; // a link from somewhere else: this device never asked to log in
      try {
        const res = await call('/auth/session', 'POST', { code, verifier }, null);
        if (!res.ok) return 'gagal';
        const { id, name, token } = await res.json();
        keep({ id, name, token }); set('menyimpan');
        return 'masuk';
      } catch { return 'gagal'; }
    },
    sync,
    /** Progress changed on this device: save it soon. */
    changed() { if (writing || !look()) return; clearTimeout(timer); timer = setTimeout(sync, delay); if (status !== 'menyimpan') set('menyimpan'); },
    async rename(name) {
      if (!look()) return false;
      try {
        const res = await call('/akun', 'PATCH', { name });
        if (refused(res.status) || !res.ok) return false;
        keep({ ...session, name: (await res.json()).name }); onChange(); return true;
      } catch { return false; }
    },
    /**
     * Leaves the account and gives the device a fresh start (the progress stays in the account),
     * so the next person to play or log in here does not get it.
     * false: the last changes could not be saved, so ask again (force) before throwing them away.
     */
    async logout(force = false) {
      const saved = await sync();
      if (!look()) return true; // the login had already ran out: nothing is thrown away
      if (!saved && !force) return false;
      clearTimeout(timer); storage.set(SYNC, null); keep(null); apply(EMPTY); set('tamu'); return true;
    },
    /** Deletes the account online. The progress on this device stays, as a guest's. */
    async remove() {
      if (!look()) return false;
      await queue;
      try {
        const res = await call('/akun', 'DELETE');
        if (!res.ok && res.status !== 401 && res.status !== 410) return false;
      } catch { return false; }
      clearTimeout(timer); storage.set(SYNC, null); keep(null); set('tamu'); return true;
    },
  };
}
