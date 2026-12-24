// The line to the room server. The preview page has no server, so available() is how the game knows.
export async function available() {
  try { const res = await fetch('api/info', { cache: 'no-store' }); if (!res.ok) return null; const info = await res.json(); return info.multiplayer ? info : null; } catch { return null; }
}
export function connect(onMessage, onClose) {
  return new Promise((resolve, reject) => {
    const url = new URL('ws', location.href); url.protocol = location.protocol === 'https:' ? 'wss:' : 'ws:'; url.search = ''; url.hash = '';
    const ws = new WebSocket(url);
    const raw = (m) => { if (ws.readyState === WebSocket.OPEN) ws.send(JSON.stringify(m)); };
    ws.onopen = () => resolve({
      host: () => raw({ t: 'host' }),
      join: (code) => raw({ t: 'join', code }),
      send: (d, to) => raw({ t: 'msg', to, d }),
      close: () => { ws.onclose = null; ws.close(); },
    });
    ws.onmessage = (e) => { let m; try { m = JSON.parse(e.data); } catch { return; } onMessage(m); };
    ws.onerror = () => reject(new Error('sambungan gagal'));
    ws.onclose = () => onClose?.();
  });
}
