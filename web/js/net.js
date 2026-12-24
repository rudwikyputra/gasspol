// The line between the screen and the phones. Which one a game gets:
//   1. our own room server, when the game came from it (npm start);
//   2. otherwise the Cloudflare relay (config.js), if one is set up and answers;
//   3. otherwise straight from device to device (peer.js).
// The choice is made when a room opens or is joined, never in the middle of a race.
import { connectPeer } from './peer.js';
import { newCode } from './codes.js';
import { RELAY } from './config.js';

const KNOCK = 5000;

async function server() {
  try { const res = await fetch(new URL('../api/info', import.meta.url), { cache: 'no-store' }); if (!res.ok) return null; const info = await res.json(); return info.multiplayer ? info : null; } catch { return null; }
}
// The private Claude preview page may not talk to anything outside itself, so it gets no multiplayer.
const direct = () => !window.claude && window === window.top && 'RTCPeerConnection' in window;

let found = null;
const find = () => (found ||= server());
/** null when this copy of the game cannot do multiplayer at all */
export async function available() {
  return (await find()) || (direct() ? { multiplayer: true, lan: [] } : null);
}

const socketUrl = (address) => { const url = new URL(address); url.protocol = url.protocol.replace('http', 'ws'); return url; };
const write = (ws, m) => { if (ws.readyState === WebSocket.OPEN && ws.bufferedAmount < 256 * 1024) ws.send(JSON.stringify(m)); };
const read = (e) => { try { return JSON.parse(e.data); } catch { return null; } };

function local(onMessage, onClose) {
  return new Promise((resolve, reject) => {
    const ws = new WebSocket(socketUrl(new URL('../ws', import.meta.url)));
    ws.onopen = () => resolve({
      route: 'server',
      host: () => write(ws, { t: 'host' }),
      join: (code) => write(ws, { t: 'join', code }),
      send: (d, to) => write(ws, { t: 'msg', to, d }),
      close: () => { ws.onclose = null; ws.close(); },
    });
    ws.onmessage = (e) => { const m = read(e); if (m) onMessage(m); };
    ws.onerror = () => reject(new Error('sambungan gagal'));
    ws.onclose = () => onClose?.();
  });
}

/* Cloudflare first, device to device when that does not work (unreachable, or the free allowance is used up). */
function routed(relay, onMessage, onClose, via) {
  let line = null, closed = false;
  const api = {
    route: null,
    host, join,
    send(d, to) { line?.send(d, to); },
    close() { closed = true; line?.close(); },
  };
  // one try at the relay room for this code: its first answer, or null if the relay does not answer
  function knock(code, hello) {
    return new Promise((resolve) => {
      let ws, answered = false;
      try { ws = new WebSocket(socketUrl(relay.replace(/\/$/, '') + '/ws/' + code)); } catch { return resolve(null); }
      const answer = (m) => { if (answered) return; answered = true; clearTimeout(slow); if (!m) ws.close(); resolve(m && { m, ws }); };
      const slow = setTimeout(() => answer(null), KNOCK);
      ws.onopen = () => write(ws, hello);
      ws.onmessage = (e) => { const m = read(e); if (!m) return; if (answered) onMessage(m); else answer(m); };
      ws.onerror = () => answer(null);
      ws.onclose = () => { if (!answered) answer(null); else if (!closed && line?.ws === ws) onClose?.(); };
    });
  }
  function adopt({ ws, m }) {
    if (closed) return ws.close();
    api.route = 'relay';
    line = { ws, send: (d, to) => write(ws, { t: 'msg', to, d }), close: () => ws.close() };
    onMessage(m);
  }
  async function peer(start, hear = onMessage) {
    if (closed) return;
    api.route = 'p2p';
    try { line = await connectPeer(hear, onClose); } catch { return hear({ t: 'error', why: 'nolink' }); }
    if (closed) return line.close();
    start(line);
  }
  async function host() {
    for (let i = 0; i < 3; i++) {
      const r = await knock(newCode(), { t: 'host' });
      if (r?.m.t === 'hosted') return adopt(r);
      r?.ws.close();
      if (r?.m.why !== 'taken') break;
    }
    peer((l) => l.host());
  }
  async function join(code) {
    let missing = false;
    if (via !== 'p2p') {
      const r = await knock(code, { t: 'join', code });
      if (r?.m.t === 'joined') return adopt(r);
      r?.ws.close();
      if (r?.m.why === 'full') return onMessage(r.m);
      missing = r?.m.why === 'nocode';
    }
    // not on the relay: the screen may have had to open a direct room
    peer((l) => l.join(code), (m) => onMessage(missing && m.t === 'error' ? { t: 'error', why: 'nocode' } : m));
  }
  return api;
}

/** via: 'p2p' when the invite link says the screen's room is a direct one */
export async function connect(onMessage, onClose, via) {
  if (await find()) return local(onMessage, onClose);
  const relay = window.GASSPOL_RELAY ?? RELAY;
  if (relay) return routed(relay, onMessage, onClose, via);
  return Object.assign(await connectPeer(onMessage, onClose), { route: 'p2p' });
}
