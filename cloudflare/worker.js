// The same room relay as server/server.js, on Cloudflare: one Durable Object per room code.
// It only passes messages on; the race runs on the screen that opened the room. See docs/adr/0005.
// The same Worker also keeps the optional accounts (cloudflare/akun.js, docs/adr/0006).
//   cd cloudflare && npx wrangler deploy
import { createRooms } from '../server/rooms.js';
import { handleAccount, isAccountPath } from './akun.js';

export { Account } from './akun.js';

const PER_SECOND = 200, MAX_BYTES = 32 * 1024, IDLE = 15 * 60 * 1000;

export default {
  fetch(request, env) {
    const path = new URL(request.url).pathname, found = path.match(/^\/ws\/([A-HJ-NP-Z]{4})$/);
    if (isAccountPath(path)) return handleAccount(request, env);
    if (!found) return new Response('Gasspol relay', { status: path === '/' ? 200 : 404 });
    if (request.headers.get('Upgrade') !== 'websocket') return new Response('websocket only', { status: 426 });
    // only our own game pages may use (and use up) this relay
    const allowed = (env.ALLOWED_ORIGINS || '').split(',').map((o) => o.trim()).filter(Boolean);
    if (allowed.length && !allowed.includes(request.headers.get('Origin'))) return new Response('not here', { status: 403 });
    return env.ROOMS.get(env.ROOMS.idFromName(found[1])).fetch(request);
  },
};

export class Room {
  constructor() { this.rooms = null; this.sockets = new Set(); this.timer = null; }

  fetch(request) {
    const code = new URL(request.url).pathname.slice(-4);
    this.rooms ||= createRooms(Math.random, code);
    const [theirs, ws] = Object.values(new WebSocketPair());
    ws.accept(); this.sockets.add(ws);
    const client = { send(obj) { try { ws.send(JSON.stringify(obj)); } catch { /* already gone */ } } };
    let count = 0, since = Date.now();
    ws.addEventListener('message', ({ data }) => {
      const now = Date.now(); if (now - since >= 1000) { since = now; count = 0; }
      if (++count > PER_SECOND || typeof data !== 'string' || data.length > MAX_BYTES) return;
      this.stayAwake();
      try { this.rooms.handle(client, JSON.parse(data)); } catch { ws.close(1003); }
    });
    const gone = () => { if (this.sockets.delete(ws)) this.rooms.leave(client); };
    ws.addEventListener('close', () => { gone(); try { ws.close(); } catch { /* closed */ } });
    ws.addEventListener('error', gone);
    this.stayAwake();
    return new Response(null, { status: 101, webSocket: theirs });
  }

  // a forgotten tab must not eat the day's free allowance
  stayAwake() {
    clearTimeout(this.timer);
    this.timer = setTimeout(() => { for (const ws of this.sockets) { try { ws.close(1000, 'idle'); } catch { /* closed */ } } }, IDLE);
  }
}
