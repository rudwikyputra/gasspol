import test from 'node:test';
import assert from 'node:assert/strict';
import { handleAccount, Account, seal, open, readVouchers, network, MAX_BYTES } from '../cloudflare/akun.js';

const GAME = 'https://game.test', API = 'https://api.test';

function fakeAccounts() {
  const all = new Map();
  return {
    all,
    idFromName: (name) => name,
    get(name) {
      if (!all.has(name)) {
        const data = new Map();
        const storage = { get: async (k) => structuredClone(data.get(k)), put: async (k, v) => void data.set(k, structuredClone(v)), deleteAll: async () => data.clear(), setAlarm: async () => {} };
        all.set(name, { object: new Account({ storage }), data });
      }
      return all.get(name).object;
    },
  };
}
const makeEnv = () => ({ ALLOWED_ORIGINS: GAME, GOOGLE_CLIENT_ID: 'cid', GOOGLE_CLIENT_SECRET: 'csecret', SESSION_SECRET: 'x'.repeat(40), ACCOUNTS: fakeAccounts() });
const b64url = (v) => Buffer.from(v).toString('base64url');
const sha = async (t) => b64url(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(t)));

/** a whole Google sign-in; returns what the game ends up with */
async function signIn(env, { sub = '12345', verifier = 'v'.repeat(43), claims = {} } = {}) {
  const start = await handleAccount(new Request(`${API}/auth/start?back=${encodeURIComponent(GAME + '/gasspol/?x=1')}&challenge=${await sha(verifier)}`), env);
  assert.equal(start.status, 302);
  const google = new URL(start.headers.get('Location')), cookie = start.headers.get('Set-Cookie').split(';')[0];
  const send = async (url, init) => {
    assert.equal(url, 'https://oauth2.googleapis.com/token');
    assert.equal(new URLSearchParams(init.body).get('client_secret'), 'csecret');
    const payload = { aud: 'cid', iss: 'https://accounts.google.com', exp: Date.now() / 1000 + 60, nonce: google.searchParams.get('nonce'), sub, ...claims };
    return new Response(JSON.stringify({ id_token: `h.${b64url(JSON.stringify(payload))}.s` }));
  };
  const back = await handleAccount(new Request(`${API}/auth/callback?code=abc&state=${google.searchParams.get('state')}`, { headers: { Cookie: cookie } }), env, send);
  return { google, back: back.headers.get('Location'), verifier };
}
const call = (env, path, { method = 'GET', body, token, origin = GAME } = {}) => handleAccount(new Request(API + path, {
  method, headers: { ...(origin && { Origin: origin }), ...(token && { Authorization: 'Bearer ' + token }) }, body: body && JSON.stringify(body),
}), env);
async function session(env, options) {
  const { back, verifier } = await signIn(env, options);
  const res = await call(env, '/auth/session', { method: 'POST', body: { code: back.split('#masuk=')[1], verifier } });
  assert.equal(res.status, 200);
  return res.json();
}
const progress = (coins = 5) => ({ coins, stars: { a: 1 }, owned: ['kart:kancil'], mods: {}, paint: {}, wear: {} });

test('login stays off until the three secrets are set', async () => {
  const env = { ...makeEnv(), SESSION_SECRET: undefined };
  assert.deepEqual(await (await call(env, '/auth/config')).json(), { login: false, voucher: false });
  assert.equal((await handleAccount(new Request(`${API}/auth/start?back=${GAME}&challenge=${'a'.repeat(43)}`), env)).status, 503);
  assert.deepEqual(await (await call(makeEnv(), '/auth/config')).json(), { login: true, voucher: false });
});

test('only our own pages: other origins and other places to return to are refused', async () => {
  const env = makeEnv();
  assert.equal((await call(env, '/auth/config', { origin: 'https://evil.test' })).status, 403);
  assert.equal((await call(env, '/akun', { origin: null })).status, 403);
  for (const back of ['https://evil.test/', 'javascript:alert(1)', `blob:${GAME}/x`, '']) {
    const res = await handleAccount(new Request(`${API}/auth/start?back=${encodeURIComponent(back)}&challenge=${'a'.repeat(43)}`), env);
    assert.equal(res.status, 400, back);
  }
});

test('asks Google for the account number only, and comes back to the game without the query', async () => {
  const env = makeEnv(), { google, back } = await signIn(env);
  assert.equal(google.searchParams.get('scope'), 'openid');
  assert.match(back, /^https:\/\/game\.test\/gasspol\/#masuk=[A-Za-z0-9_.-]+$/);
});

test('a callback that did not start here, or a wrong id token, logs nobody in', async () => {
  const env = makeEnv();
  assert.equal((await handleAccount(new Request(`${API}/auth/callback?code=a&state=b`), env)).status, 400);
  for (const claims of [{ aud: 'someone-else' }, { iss: 'https://evil.test' }, { nonce: 'old' }, { exp: 1 }]) {
    const { back } = await signIn(env, { claims });
    assert.equal(back, GAME + '/gasspol/#masuk_gagal', JSON.stringify(claims));
  }
  assert.equal(env.ACCOUNTS.all.size, 0);
});

test('the one-time code needs the secret kept on the device', async () => {
  const env = makeEnv(), { back } = await signIn(env), code = back.split('#masuk=')[1];
  assert.equal((await call(env, '/auth/session', { method: 'POST', body: { code, verifier: 'w'.repeat(43) } })).status, 401);
  assert.equal((await call(env, '/auth/session', { method: 'POST', body: { code: code + 'x', verifier: 'v'.repeat(43) } })).status, 401);
  // a login code is not a session
  assert.equal((await call(env, '/akun', { token: code })).status, 401);
});

test('saving: revisions stop an old copy from overwriting a newer one', async () => {
  const env = makeEnv(), { token } = await session(env);
  const fresh = await (await call(env, '/akun', { token })).json();
  assert.deepEqual([fresh.name, fresh.rev, fresh.progress, fresh.saves], ['', 0, null, {}]);
  assert.equal((await call(env, '/akun', { method: 'PUT', token, body: { rev: 0, progress: progress(5) } })).status, 200);
  const stale = await call(env, '/akun', { method: 'PUT', token, body: { rev: 0, progress: progress(9) } });
  assert.equal(stale.status, 409);
  assert.equal((await stale.json()).progress.coins, 5);
  assert.equal((await call(env, '/akun', { method: 'PUT', token, body: { rev: 1, progress: { nope: true } } })).status, 400);
  assert.equal((await call(env, '/akun', { method: 'PUT', token, body: { rev: 1, progress: { ...progress(), junk: 'x'.repeat(MAX_BYTES) } } })).status, 413);
});

test('only the hash, the name and the progress are stored', async () => {
  const env = makeEnv(), { token, id } = await session(env, { sub: '99887766' });
  const named = await call(env, '/akun', { method: 'PATCH', token, body: { name: '  Wik\u0007 yang namanya panjang sekali ' } });
  assert.equal((await named.json()).name, 'Wik yang naman');
  assert.ok(!id.includes('99887766'));
  const stored = env.ACCOUNTS.all.get(id).data.get('me');
  assert.deepEqual(Object.keys(stored).sort(), ['born', 'name', 'progress', 'rev', 'saves']);
});

test('deleting an account removes the data and ends every session, also after signing up again', async () => {
  const env = makeEnv(), old = await session(env);
  assert.equal((await call(env, '/akun', { method: 'DELETE', token: old.token })).status, 200);
  assert.equal(env.ACCOUNTS.all.get(old.id).data.size, 0);
  assert.equal((await call(env, '/akun', { token: old.token })).status, 410);
  await new Promise((r) => setTimeout(r, 5));
  const again = await session(env);
  assert.equal(again.id, old.id);
  assert.equal((await call(env, '/akun', { token: old.token })).status, 410);
  assert.equal((await call(env, '/akun', { token: again.token })).status, 200);
});

test('signed tokens expire and cannot be changed or used for something else', async () => {
  const s = 'k'.repeat(32);
  assert.equal((await open(s, 'sesi', await seal(s, 'sesi', { id: 'a' }, 60))).id, 'a');
  assert.equal(await open(s, 'sesi', await seal(s, 'sesi', { id: 'a' }, -1)), null);
  assert.equal(await open(s, 'code', await seal(s, 'sesi', { id: 'a' }, 60)), null);
  assert.equal(await open('other'.repeat(8), 'sesi', await seal(s, 'sesi', { id: 'a' }, 60)), null);
  assert.equal(await open(s, 'sesi', 'junk'), null);
});

test('voucher codes live on the server: a good one tells what it opens, without any login', async () => {
  const env = { ALLOWED_ORIGINS: GAME, ACCOUNTS: fakeAccounts(), VOUCHERS: 'UJI-COBA-SATU=driver:uta, track:hutan; abcdefg=semua\nSEMUANYA1=semua;broken;=kart:becak;KOSONG99=hat:x' };
  assert.deepEqual(await (await call(env, '/auth/config')).json(), { login: false, voucher: true });
  const good = await call(env, '/voucher', { method: 'POST', body: { code: ' uji coba satu ' } });
  assert.deepEqual(await good.json(), { grants: ['driver:uta', 'track:hutan'] });
  assert.equal((await call(env, '/voucher', { method: 'POST', body: { code: 'abcdefg' } })).status, 404, 'too short to count');
  assert.equal((await call(env, '/voucher', { method: 'POST', body: { code: 'salah-banget' } })).status, 404);
  assert.equal((await call(env, '/voucher', { method: 'POST', body: { code: 'SEMUANYA1' }, origin: 'https://evil.test' })).status, 403);
  assert.deepEqual([...readVouchers(env.VOUCHERS).keys()], ['UJICOBASATU', 'SEMUANYA1']);
});

test('guessing is slowed down: ten tries, then wait, even with the right code', async () => {
  const env = { ALLOWED_ORIGINS: GAME, ACCOUNTS: fakeAccounts(), VOUCHERS: 'BENAR123=semua' };
  for (let i = 0; i < 10; i++) assert.equal((await call(env, '/voucher', { method: 'POST', body: { code: 'tebak' + i + 'xyz' } })).status, 404);
  assert.equal((await call(env, '/voucher', { method: 'POST', body: { code: 'BENAR123' } })).status, 429);
  const gate = [...env.ACCOUNTS.all.values()][0];
  assert.deepEqual([...gate.data.keys()], ['tries']);
  await gate.object.alarm();
  assert.equal(gate.data.size, 0, 'the count goes when the window is over');
});

test('one home network counts as one guesser, however many IPv6 addresses it uses', () => {
  assert.equal(network('2001:db8:1:2:aaaa:bbbb:cccc:dddd'), network('2001:0db8:0001:0002::1'));
  assert.equal(network('2001:db8::1'), '2001:db8:0:0');
  assert.notEqual(network('2001:db8:1:3::1'), network('2001:db8:1:2::1'));
  assert.equal(network('203.0.113.7'), '203.0.113.7');
});
