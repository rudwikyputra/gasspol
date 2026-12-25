// Optional accounts: sign in with Google, then keep one copy of the Adventure progress per account.
// One Durable Object per account. We store a hash of the Google account id, the driver name and the progress, nothing else.
// See docs/adr/0006-akun.md.

const GOOGLE_AUTH = 'https://accounts.google.com/o/oauth2/v2/auth';
const GOOGLE_TOKEN = 'https://oauth2.googleapis.com/token';
const ISSUERS = ['accounts.google.com', 'https://accounts.google.com'];
const STATE_S = 600, CODE_S = 120, SESSION_S = 180 * 24 * 3600;
export const MAX_BYTES = 16 * 1024, MAX_NAME = 14;
const MAX_DEVICES = 20;
const COOKIE = 'gs_masuk';

const enc = new TextEncoder();
const b64 = (bytes) => btoa(String.fromCharCode(...new Uint8Array(bytes))).replaceAll('+', '-').replaceAll('/', '_').replaceAll('=', '');
const unb64 = (text) => Uint8Array.from(atob(text.replaceAll('-', '+').replaceAll('_', '/')), (c) => c.charCodeAt(0));
const sha = async (text) => b64(await crypto.subtle.digest('SHA-256', enc.encode(text)));
const random = () => b64(crypto.getRandomValues(new Uint8Array(24)));
const now = () => Math.floor(Date.now() / 1000);

/* ---------- small signed tokens (HMAC) ---------- */
const key = (secret) => crypto.subtle.importKey('raw', enc.encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign', 'verify']);
export async function seal(secret, kind, data, seconds) {
  const body = b64(enc.encode(JSON.stringify({ ...data, kind, exp: now() + seconds })));
  return body + '.' + b64(await crypto.subtle.sign('HMAC', await key(secret), enc.encode(body)));
}
export async function open(secret, kind, token) {
  try {
    const [body, mac, more] = String(token).split('.');
    if (!body || !mac || more !== undefined) return null;
    if (!(await crypto.subtle.verify('HMAC', await key(secret), unb64(mac), enc.encode(body)))) return null;
    const data = JSON.parse(new TextDecoder().decode(unb64(body)));
    return data.kind === kind && data.exp > now() ? data : null;
  } catch { return null; }
}

/* ---------- requests ---------- */
export const ready = (env) => !!(env.GOOGLE_CLIENT_ID && env.GOOGLE_CLIENT_SECRET && env.SESSION_SECRET && env.ACCOUNTS);
const origins = (env) => (env.ALLOWED_ORIGINS || '').split(',').map((o) => o.trim()).filter(Boolean);
export const isAccountPath = (path) => path === '/akun' || path === '/voucher' || path.startsWith('/auth/');

/* ---------- voucher codes ---------- */
// The owner keeps them in the VOUCHERS secret, never in the repo: "CODE=driver:uta,track:hutan; OTHERCODE=semua"
const TRIES = 10, TRY_WINDOW = 10 * 60 * 1000, MIN_CODE = 8;
export const voucherReady = (env) => !!(env.VOUCHERS && env.ACCOUNTS);
const tidy = (code) => String(code).toUpperCase().replace(/[\s-]/g, '');
export function readVouchers(text) {
  const all = new Map();
  for (const line of String(text || '').split(/[;\n]/)) {
    const at = line.indexOf('='), code = tidy(line.slice(0, Math.max(0, at)));
    const things = line.slice(at + 1).split(',').map((t) => t.trim().toLowerCase()).filter((t) => t === 'semua' || /^(kart|driver|track):[a-z0-9-]+$/.test(t));
    if (at > 0 && code.length >= MIN_CODE && things.length) all.set(code, things);
  }
  return all;
}

/** Who is trying: an IPv4 address, or the /64 network of an IPv6 one (one home gets a whole /64 of addresses). */
export function network(ip) {
  if (!ip.includes(':')) return ip;
  const [head, tail] = ip.split('::'), a = head ? head.split(':') : [], b = tail ? tail.split(':') : [];
  return [...a, ...Array(tail === undefined ? 0 : Math.max(0, 8 - a.length - b.length)).fill('0'), ...b].slice(0, 4).map((g) => g.replace(/^0+(?=.)/, '').toLowerCase()).join(':');
}

/** The game page we may send the player back to: on one of our own origins, without query or fragment. */
function backTo(env, text) {
  try {
    const u = new URL(text);
    return ['https:', 'http:'].includes(u.protocol) && origins(env).includes(u.origin) ? u.origin + u.pathname : null;
  } catch { return null; }
}

const account = (env, id) => env.ACCOUNTS.get(env.ACCOUNTS.idFromName(id));
const ask = async (env, id, op, data) => {
  const res = await account(env, id).fetch('https://akun/' + op, { method: 'POST', body: JSON.stringify(data || {}) });
  return { status: res.status, body: await res.json() };
};

const cookie = (value, age) => `${COOKIE}=${value}; Path=/auth; HttpOnly; Secure; SameSite=Lax; Max-Age=${age}`;
const readCookie = (request) => (request.headers.get('Cookie') || '').split(';').map((c) => c.trim()).find((c) => c.startsWith(COOKIE + '='))?.slice(COOKIE.length + 1);
const redirect = (to, setCookie) => new Response(null, { status: 302, headers: { Location: to, 'Set-Cookie': setCookie, 'Cache-Control': 'no-store', 'Referrer-Policy': 'no-referrer' } });

async function start(request, env, url) {
  const back = backTo(env, url.searchParams.get('back')), challenge = url.searchParams.get('challenge') || '';
  if (!back || !/^[A-Za-z0-9_-]{43}$/.test(challenge)) return new Response('not here', { status: 400 });
  const state = random(), nonce = random();
  const to = new URL(GOOGLE_AUTH);
  // "openid" alone: we get an account number, no e-mail, name or photo
  to.search = new URLSearchParams({ client_id: env.GOOGLE_CLIENT_ID, response_type: 'code', scope: 'openid', redirect_uri: url.origin + '/auth/callback', state, nonce, prompt: 'select_account' });
  return redirect(String(to), cookie(await seal(env.SESSION_SECRET, 'state', { state, nonce, back, challenge }, STATE_S), STATE_S));
}

async function callback(request, env, url, send) {
  const saved = await open(env.SESSION_SECRET, 'state', readCookie(request));
  if (!saved || url.searchParams.get('state') !== saved.state) return new Response('Waktu masuk udah habis. Balik ke game, lalu coba lagi.', { status: 400, headers: { 'content-type': 'text/plain; charset=utf-8' } });
  const failed = () => redirect(saved.back + '#masuk_gagal', cookie('', 0));
  const code = url.searchParams.get('code');
  if (!code) return failed();
  try {
    const res = await send(GOOGLE_TOKEN, {
      method: 'POST', headers: { 'content-type': 'application/x-www-form-urlencoded' },
      body: String(new URLSearchParams({ code, client_id: env.GOOGLE_CLIENT_ID, client_secret: env.GOOGLE_CLIENT_SECRET, redirect_uri: url.origin + '/auth/callback', grant_type: 'authorization_code' })),
    });
    if (!res.ok) return failed();
    // the id token came straight from Google over TLS, so its claims can be read without checking the signature again
    const claims = JSON.parse(new TextDecoder().decode(unb64((await res.json()).id_token.split('.')[1])));
    if (claims.aud !== env.GOOGLE_CLIENT_ID || !ISSUERS.includes(claims.iss) || claims.nonce !== saved.nonce || !(claims.exp > now()) || !claims.sub) return failed();
    const id = await sha('gasspol:' + claims.sub);
    const once = await seal(env.SESSION_SECRET, 'code', { id, challenge: saved.challenge }, CODE_S);
    return redirect(saved.back + '#masuk=' + once, cookie('', 0));
  } catch { return failed(); }
}

async function readJson(request) {
  if (Number(request.headers.get('content-length')) > MAX_BYTES) return { tooBig: true };
  const text = await request.text();
  if (enc.encode(text).length > MAX_BYTES) return { tooBig: true };
  try { const data = JSON.parse(text); return data && typeof data === 'object' && !Array.isArray(data) ? { data } : {}; } catch { return {}; }
}

/** send: the fetch used to talk to Google (replaced in tests) */
export async function handleAccount(request, env, send = (...a) => fetch(...a)) {
  const url = new URL(request.url), path = url.pathname, method = request.method;
  if (path === '/auth/start' && method === 'GET') return ready(env) ? start(request, env, url) : new Response('login not set up', { status: 503 });
  if (path === '/auth/callback' && method === 'GET') return ready(env) ? callback(request, env, url, send) : new Response('login not set up', { status: 503 });

  // the rest is called by the game itself, from our own pages only
  const origin = request.headers.get('Origin');
  if (!origins(env).includes(origin)) return new Response('not here', { status: 403 });
  const headers = { 'Access-Control-Allow-Origin': origin, 'Access-Control-Allow-Headers': 'authorization, content-type', 'Access-Control-Allow-Methods': 'GET, POST, PUT, PATCH, DELETE', 'Access-Control-Max-Age': '86400', Vary: 'Origin', 'Cache-Control': 'no-store' };
  const reply = (status, body) => new Response(JSON.stringify(body), { status, headers: { ...headers, 'content-type': 'application/json' } });
  if (method === 'OPTIONS') return new Response(null, { status: 204, headers });
  if (path === '/auth/config' && method === 'GET') return reply(200, { login: ready(env), voucher: voucherReady(env) });
  if (path === '/voucher' && method === 'POST') {
    if (!voucherReady(env)) return reply(503, { error: 'setup' });
    // codes can be guessed by trying, so each address only gets a few tries
    const gate = await ask(env, 'coba:' + (await sha(network(request.headers.get('CF-Connecting-IP') || ''))), 'try');
    if (gate.status !== 200) return reply(429, { error: 'many' });
    const sent = await readJson(request);
    if (sent.tooBig) return reply(413, { error: 'big' });
    const grants = readVouchers(env.VOUCHERS).get(tidy(sent.data?.code || ''));
    return grants ? reply(200, { grants }) : reply(404, { error: 'code' });
  }
  if (!ready(env)) return reply(503, { error: 'setup' });

  const body = method === 'POST' || method === 'PUT' || method === 'PATCH' ? await readJson(request) : {};
  if (body.tooBig) return reply(413, { error: 'big' });

  if (path === '/auth/session' && method === 'POST') {
    const once = await open(env.SESSION_SECRET, 'code', body.data?.code);
    // the code is useless without the secret that stayed on the device that started the login
    if (!once || typeof body.data.verifier !== 'string' || (await sha(body.data.verifier)) !== once.challenge) return reply(401, { error: 'code' });
    const { body: made } = await ask(env, once.id, 'create');
    return reply(200, { id: once.id, name: made.name, token: await seal(env.SESSION_SECRET, 'sesi', { id: once.id, born: made.born }, SESSION_S) });
  }
  if (path !== '/akun') return reply(404, { error: 'path' });

  const session = await open(env.SESSION_SECRET, 'sesi', (request.headers.get('Authorization') || '').replace(/^Bearer /, ''));
  if (!session) return reply(401, { error: 'session' });
  const op = { GET: 'read', PUT: 'save', PATCH: 'rename', DELETE: 'remove' }[method];
  if (!op) return reply(405, { error: 'method' });
  const res = await ask(env, session.id, op, { ...body.data, born: session.born });
  return reply(res.status, res.body);
}

/* ---------- the account itself ---------- */
const isProgress = (p) => !!p && typeof p === 'object' && !Array.isArray(p) && Number.isFinite(p.coins) && !!p.stars && typeof p.stars === 'object' && Array.isArray(p.owned);
const isId = (v) => typeof v === 'string' && /^[A-Za-z0-9_-]{16,40}$/.test(v);
export const cleanName = (n) => (typeof n === 'string' ? [...n.replace(/\p{C}/gu, '').trim()].slice(0, MAX_NAME).join('') : '');

export class Account {
  constructor(ctx) { this.storage = ctx.storage; }

  // only the counters of voucher tries set an alarm: they are thrown away when the window is over
  async alarm() { await this.storage.deleteAll(); }

  async fetch(url, init) {
    const request = new Request(url, init), op = new URL(request.url).pathname.slice(1), data = await request.json();
    const json = (body, status = 200) => new Response(JSON.stringify(body), { status });
    if (op === 'try') { // a count per network, kept for ten minutes at most
      const tries = ((await this.storage.get('tries')) || []).filter((t) => Date.now() - t < TRY_WINDOW);
      if (tries.length >= TRIES) return json({ error: 'many' }, 429);
      await this.storage.put('tries', [...tries, Date.now()]);
      await this.storage.setAlarm(Date.now() + TRY_WINDOW);
      return json({});
    }
    let me = await this.storage.get('me');
    if (op === 'create') {
      if (!me) { me = { born: Date.now(), name: '', rev: 0, progress: null, saves: {} }; await this.storage.put('me', me); }
      return json({ born: me.born, name: me.name });
    }
    // a deleted account (or a login from before it was deleted) is gone for good
    if (!me || me.born !== data.born) return json({ error: 'gone' }, 410);
    if (op === 'read') return json({ name: me.name, born: me.born, rev: me.rev, progress: me.progress, saves: me.saves });
    if (op === 'save') {
      if (!isProgress(data.progress)) return json({ error: 'shape' }, 400);
      // another device saved in between: send its copy back so the game can combine the two
      if (data.rev !== me.rev) return json({ rev: me.rev, progress: me.progress }, 409);
      // the last save taken from each device, so a device that missed our answer knows it arrived
      const saves = Object.entries(me.saves).filter(([d]) => d !== data.device);
      if (isId(data.device) && isId(data.save)) saves.push([data.device, data.save]);
      me = { ...me, rev: me.rev + 1, progress: data.progress, saves: Object.fromEntries(saves.slice(-MAX_DEVICES)) };
      await this.storage.put('me', me);
      return json({ rev: me.rev });
    }
    if (op === 'rename') {
      me = { ...me, name: cleanName(data.name) };
      await this.storage.put('me', me);
      return json({ name: me.name });
    }
    if (op === 'remove') { await this.storage.deleteAll(); return json({}); }
    return json({ error: 'op' }, 404);
  }
}
