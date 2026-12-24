// Who is in which room, and who may hear whom. No sockets here, so it can be tested on its own.
// One screen (the host) runs the race. Everyone else talks only to the host; the server just passes messages on.

import { MAX_PEERS, newCode } from '../web/js/codes.js';

export { MAX_PEERS };
export const MAX_ROOMS = 100;

/** only: the one code this relay serves (a Cloudflare room object); leave empty to hand out free codes */
export function createRooms(random = Math.random, only = null) {
  const rooms = new Map(), member = new Map(); // code -> room, client -> {code, id}
  const freeCode = () => { for (;;) { const c = newCode(random); if (!rooms.has(c)) return c; } };

  function leave(client) {
    const m = member.get(client); if (!m) return; member.delete(client);
    const room = rooms.get(m.code); if (!room) return;
    if (client === room.host) {
      rooms.delete(m.code);
      for (const c of room.peers.values()) { member.delete(c); c.send({ t: 'closed' }); }
    } else { room.peers.delete(m.id); room.host.send({ t: 'left', id: m.id }); }
  }

  /** client: { send(object) }. msg: already parsed from the wire. */
  function handle(client, msg) {
    if (!msg || typeof msg !== 'object') return;
    const m = member.get(client);
    if (msg.t === 'host') {
      if (m) return;
      if (rooms.size >= MAX_ROOMS) return client.send({ t: 'error', why: 'full' });
      if (only && rooms.has(only)) return client.send({ t: 'error', why: 'taken' });
      const code = only || freeCode(); rooms.set(code, { host: client, peers: new Map(), next: 1 }); member.set(client, { code, id: 0 });
      return client.send({ t: 'hosted', code });
    }
    if (msg.t === 'join') {
      if (m) return;
      const code = typeof msg.code === 'string' ? msg.code.toUpperCase() : '', room = rooms.get(code);
      if (!room) return client.send({ t: 'error', why: 'nocode' });
      if (room.peers.size >= MAX_PEERS) return client.send({ t: 'error', why: 'full' });
      const id = room.next++; room.peers.set(id, client); member.set(client, { code, id });
      client.send({ t: 'joined', code, id });
      return room.host.send({ t: 'peer', id });
    }
    if (msg.t === 'msg' && m) {
      const room = rooms.get(m.code); if (!room) return;
      if (client !== room.host) return room.host.send({ t: 'msg', from: m.id, d: msg.d });
      const out = { t: 'msg', from: 0, d: msg.d };
      if (msg.to === undefined || msg.to === null) for (const c of room.peers.values()) c.send(out);
      else room.peers.get(msg.to)?.send(out);
    }
  }
  return { handle, leave, size: () => rooms.size };
}
