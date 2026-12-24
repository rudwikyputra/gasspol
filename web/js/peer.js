// The same line as net.js, without a server of our own: devices connect straight to each other
// (WebRTC). A free public broker (PeerJS) only introduces them; the race itself does not pass it.
// Used when the game is served as plain files, for example from GitHub Pages. See docs/adr/0005.
import { MAX_PEERS, newCode } from './codes.js';

const PREFIX = 'gasspol-', WAIT = 15000, BACKLOG = 256 * 1024;

function library() {
  if (window.Peer) return Promise.resolve();
  return new Promise((resolve, reject) => {
    const s = document.createElement('script'); s.src = new URL('../lib/peerjs.min.js', import.meta.url).href;
    s.onload = resolve; s.onerror = () => { s.remove(); reject(new Error('peerjs gagal dimuat')); };
    document.head.append(s);
  });
}
// tests point this at a broker on their own machine
const options = () => ({ ...(window.GASSPOL_PEER || {}) });
const open = (conn) => conn.open && !(conn.dataChannel?.bufferedAmount > BACKLOG);
const put = (conn, m) => { if (open(conn)) conn.send(m); };

export async function connectPeer(onMessage, onClose) {
  await library();
  let peer = null, up = null, hosting = false, next = 1, over = false;
  const peers = new Map(); // id -> connection
  const end = (message) => { if (over) return; over = true; if (message) onMessage(message); peer?.destroy(); };
  addEventListener('pagehide', () => peer?.destroy());

  function host(tries = 5) {
    hosting = true;
    const code = newCode(), me = new window.Peer(PREFIX + code, options()); peer = me;
    let opened = false;
    const slow = setTimeout(() => end({ t: 'error', why: 'nolink' }), WAIT);
    me.on('open', () => { clearTimeout(slow); if (!opened) { opened = true; onMessage({ t: 'hosted', code }); } });
    me.on('error', (e) => {
      if (opened) return; // a phone that failed to connect is its own problem
      clearTimeout(slow);
      if (e.type === 'unavailable-id' && tries > 1) { me.destroy(); host(tries - 1); } else end({ t: 'error', why: 'nolink' });
    });
    // the broker dropped us: the phones already here stay, ask it to take us back for newcomers
    me.on('disconnected', () => setTimeout(() => { if (!over && !me.destroyed) me.reconnect(); }, 2000));
    me.on('connection', (conn) => {
      conn.on('open', () => {
        if (peers.size >= MAX_PEERS) { conn.send({ t: 'error', why: 'full' }); setTimeout(() => conn.close(), 500); return; }
        const id = next++; peers.set(id, conn);
        conn.on('data', (d) => onMessage({ t: 'msg', from: id, d }));
        conn.on('close', () => { if (peers.delete(id)) onMessage({ t: 'left', id }); });
        conn.send({ t: 'joined', code, id });
        onMessage({ t: 'peer', id });
      });
    });
  }

  function join(code) {
    const me = new window.Peer(options()); peer = me;
    const slow = setTimeout(() => end({ t: 'error', why: 'nolink' }), WAIT);
    me.on('open', () => {
      up = me.connect(PREFIX + String(code).toUpperCase(), { reliable: true, serialization: 'json' });
      up.on('open', () => clearTimeout(slow));
      up.on('data', (m) => { if (m?.t === 'error') { clearTimeout(slow); end(m); } else onMessage(m); });
      up.on('close', () => { clearTimeout(slow); end({ t: 'closed' }); });
    });
    me.on('error', (e) => { if (up?.open) return; clearTimeout(slow); end({ t: 'error', why: e.type === 'peer-unavailable' ? 'nocode' : 'nolink' }); });
  }

  return {
    host: () => host(),
    join,
    send(d, to) {
      if (!hosting) { if (up) put(up, d); return; }
      const m = { t: 'msg', from: 0, d };
      if (to === undefined || to === null) for (const c of peers.values()) put(c, m);
      else if (peers.has(to)) put(peers.get(to), m);
    },
    close() { over = true; onClose = null; peer?.destroy(); },
  };
}
