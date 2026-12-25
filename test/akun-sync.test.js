import test from 'node:test';
import assert from 'node:assert/strict';
import { mergeProgress, createAccount, accountBase, same } from '../web/js/akun.js';
import { createProgress } from '../web/js/adventure/progress.js';
import { LEVELS } from '../web/js/adventure/chapters.js';
import { handleAccount, Account } from '../cloudflare/akun.js';

const p = (over = {}) => ({ coins: 0, stars: {}, owned: ['kart:kancil'], mods: {}, paint: {}, wear: {}, ...over });

test('first login from a device: best stars, everything owned, the bigger purse', () => {
  const got = mergeProgress(null, p({ coins: 50, stars: { a: 3, b: 1 }, owned: ['kart:kancil', 'hat:x'] }), p({ coins: 200, stars: { a: 1, c: 2 }, owned: ['kart:kancil', 'kart:bajaj'] }));
  assert.equal(got.coins, 200);
  assert.deepEqual(got.stars, { a: 3, b: 1, c: 2 });
  assert.deepEqual([...got.owned].sort(), ['hat:x', 'kart:bajaj', 'kart:kancil']);
});

test('later: coins follow what each side earned and spent, so buying something stays paid', () => {
  const base = p({ coins: 500 });
  const spentHere = p({ coins: 200, owned: ['kart:kancil', 'kart:bajaj'] }), earnedThere = p({ coins: 650 });
  const got = mergeProgress(base, spentHere, earnedThere);
  assert.equal(got.coins, 350);
  assert.ok(got.owned.includes('kart:bajaj'));
  assert.equal(mergeProgress(base, p({ coins: 0 }), p({ coins: 100 })).coins, 0);
});

test('equipped things follow the side that changed them, including taking them off', () => {
  const base = p({ paint: { kancil: 'red' }, wear: { nara: { hat: 'cap' } } });
  assert.deepEqual(mergeProgress(base, p({ paint: { kancil: 'red' }, wear: { nara: { hat: 'cap' } } }), p({ paint: { kancil: 'blue' } })).paint, { kancil: 'blue' });
  const off = mergeProgress(base, p(), p({ paint: { kancil: 'red' }, wear: { nara: { hat: 'cap' } } }));
  assert.deepEqual([off.paint, off.wear], [{}, {}]);
});

/* ---------- game and server together ---------- */
const GAME = 'https://game.test';
const fakeAccounts = () => {
  const all = new Map();
  return { idFromName: (n) => n, get: (n) => { if (!all.has(n)) { const d = new Map(); all.set(n, new Account({ storage: { get: async (k) => structuredClone(d.get(k)), put: async (k, v) => void d.set(k, structuredClone(v)), deleteAll: async () => d.clear() } })); } return all.get(n); } };
};
const makeEnv = () => ({ ALLOWED_ORIGINS: GAME, GOOGLE_CLIENT_ID: 'cid', GOOGLE_CLIENT_SECRET: 's', SESSION_SECRET: 'x'.repeat(40), ACCOUNTS: fakeAccounts() });

function device(env, net = {}, data = new Map()) { // two devices sharing `data` are two tabs
  const storage = { get: (k, d) => (data.has(k) ? structuredClone(data.get(k)) : d), set: (k, v) => void data.set(k, structuredClone(v)) };
  let account = null, went = null;
  const progress = createProgress({ get: storage.get, set: (k, v) => { storage.set(k, v); account?.changed(); } });
  const send = async (url, init = {}) => {
    if (net.offline) throw new TypeError('offline');
    const res = await handleAccount(new Request(url, { ...init, headers: { ...init.headers, Origin: GAME } }), env);
    if (net.loseReply && init.method === 'PUT') { net.loseReply = false; throw new TypeError('reply lost'); }
    return res;
  };
  account = createAccount({ base: 'https://api.test', storage, progress, fetch: send, go: (u) => { went = u; }, delay: 5 });
  const login = async (sub) => {
    await account.login(GAME + '/');
    const start = await handleAccount(new Request(went), env), google = new URL(start.headers.get('Location'));
    const token = async () => new Response(JSON.stringify({ id_token: `h.${Buffer.from(JSON.stringify({ aud: 'cid', iss: 'accounts.google.com', exp: Date.now() / 1000 + 60, nonce: google.searchParams.get('nonce'), sub })).toString('base64url')}.s` }));
    const back = await handleAccount(new Request(`https://api.test/auth/callback?code=c&state=${google.searchParams.get('state')}`, { headers: { Cookie: start.headers.get('Set-Cookie').split(';')[0] } }), env, token);
    assert.equal(await account.finish(new URL(back.headers.get('Location')).hash), 'masuk');
    await account.sync();
  };
  const win = (i) => { progress.record(LEVELS[i], { passed: true, stars: 2, coins: 0 }); };
  return { account, progress, login, win, net, data };
}

test('a guest who logs in on a new phone gets everything back, and both phones stay in step', async () => {
  const env = makeEnv(), a = device(env), b = device(env);
  a.win(0); const earned = a.progress.coins();
  await a.login('u1');
  assert.equal(a.account.status(), 'tersimpan');
  await b.login('u1');
  assert.equal(b.progress.coins(), earned);
  assert.equal(b.progress.levelStars(LEVELS[0].id), 2);
  b.win(1); await b.account.sync();
  await a.account.sync();
  assert.ok(same(a.progress.snapshot().stars, b.progress.snapshot().stars));
  assert.equal(a.progress.coins(), b.progress.coins());
});

test('a change is saved by itself shortly after it happens', async () => {
  const env = makeEnv(), a = device(env), b = device(env);
  await a.login('u1'); a.win(0);
  assert.equal(a.account.status(), 'menyimpan');
  await new Promise((r) => setTimeout(r, 60));
  assert.equal(a.account.status(), 'tersimpan');
  await b.login('u1');
  assert.equal(b.progress.levelStars(LEVELS[0].id), 2);
});

test('offline, or a lost reply, never counts coins twice', async () => {
  const env = makeEnv(), a = device(env), b = device(env);
  await a.login('u1');
  a.net.offline = true; a.win(0); const earned = a.progress.coins();
  assert.equal(await a.account.sync(), false);
  assert.equal(a.account.status(), 'gagal');
  a.net.offline = false; a.net.loseReply = true;
  assert.equal(await a.account.sync(), false);
  assert.equal(await a.account.sync(), true);
  assert.equal(a.progress.coins(), earned);
  await b.login('u1');
  assert.equal(b.progress.coins(), earned);
});

test('leaving clears the phone, so the next person starts clean and the owner loses nothing', async () => {
  const env = makeEnv(), a = device(env);
  a.win(0); const mine = a.progress.coins();
  await a.login('u1');
  assert.equal(await a.account.logout(), true);
  assert.equal(a.progress.coins(), 0);
  a.win(1); const guest = a.progress.coins(); // someone plays without an account
  await a.login('u2');
  assert.equal(a.progress.coins(), guest, 'the guest keeps what they earned');
  assert.equal(a.progress.levelStars(LEVELS[0].id), 0, 'and gets nothing of the first owner');
  await a.account.logout();
  await a.login('u1');
  assert.equal(a.progress.coins(), mine);
});

test('leaving while the last changes are unsaved asks first; deleting keeps the phone\'s progress', async () => {
  const env = makeEnv(), a = device(env);
  await a.login('u1'); a.net.offline = true; a.win(0);
  assert.equal(await a.account.logout(), false);
  assert.equal(a.account.signedIn(), true);
  assert.ok(a.progress.coins() > 0);
  assert.equal(await a.account.logout(true), true);
  a.net.offline = false;
  a.win(1);
  await a.login('u1');
  const coins = a.progress.coins();
  assert.equal(await a.account.remove(), true);
  assert.equal(a.account.status(), 'tamu');
  assert.equal(a.progress.coins(), coins);
});

test('a lost reply followed by another device saving still counts every coin once', async () => {
  const env = makeEnv(), a = device(env), b = device(env);
  await a.login('u1'); await b.login('u1');
  a.win(0); const fromA = a.progress.coins();
  a.net.loseReply = true;
  assert.equal(await a.account.sync(), false);
  await b.account.sync(); b.win(1); await b.account.sync();
  const total = b.progress.coins();
  assert.ok(total > fromA);
  await a.account.sync();
  assert.equal(a.progress.coins(), total);
});

test('two tabs on one phone: coins spent in one are not given back by the other', async () => {
  const env = makeEnv(), one = device(env);
  for (let i = 0; i < 5; i++) one.win(i);
  await one.login('u1');
  const two = device(env, {}, one.data), before = one.progress.coins();
  const state = one.progress.snapshot(); state.coins -= 100; one.progress.replace(state);
  await one.account.sync();
  await two.account.sync();
  assert.equal(two.progress.coins(), before - 100);
  await one.account.sync();
  assert.equal(one.progress.coins(), before - 100);
});

test('an account deleted on another phone leaves this one as a guest with its progress', async () => {
  const env = makeEnv(), a = device(env), b = device(env);
  a.win(0); await a.login('u1'); await b.login('u1');
  await a.account.remove();
  assert.equal(await b.account.sync(), false);
  assert.equal(b.account.status(), 'hilang');
  const kept = b.progress.coins();
  assert.ok(kept > 0);
  await new Promise((r) => setTimeout(r, 5));
  await b.login('u1');
  assert.equal(b.progress.coins(), kept);
});

test('a login link from somewhere else is ignored, and no relay means no accounts', async () => {
  const a = device(makeEnv());
  assert.equal(await a.account.finish('#masuk=abc.def'), 'gagal');
  assert.equal(await a.account.finish('#peta'), null);
  assert.equal(await a.account.finish('#masuk_gagal'), 'gagal');
  assert.equal(accountBase(''), '');
  assert.equal(accountBase('wss://x.workers.dev/'), 'https://x.workers.dev');
});
