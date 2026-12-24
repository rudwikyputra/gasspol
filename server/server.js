// Serves the game and relays messages between a screen and the phones that join it.
//   npm start                then open the address it prints
//   PORT=8080 HOST=0.0.0.0   are the defaults
import http from 'node:http';
import { readFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { WebSocketServer } from 'ws';
import { createRooms } from './rooms.js';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'web');
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.json': 'application/json', '.css': 'text/css', '.png': 'image/png', '.webp': 'image/webp', '.svg': 'image/svg+xml' };
const PER_SECOND = 200, MAX_BYTES = 32 * 1024;

export function lanAddresses(port) {
  return Object.values(os.networkInterfaces()).flat().filter((n) => n && n.family === 'IPv4' && !n.internal).map((n) => `http://${n.address}:${port}`);
}

async function serveFile(req, res) {
  let name;
  try { name = decodeURIComponent(new URL(req.url, 'http://x').pathname); } catch { res.writeHead(400); return res.end(); }
  if (name === '/api/info') {
    const port = req.socket.localPort;
    res.writeHead(200, { 'content-type': 'application/json', 'cache-control': 'no-store' });
    return res.end(JSON.stringify({ multiplayer: true, lan: lanAddresses(port) }));
  }
  if (name.endsWith('/')) name += 'index.html';
  const file = path.join(ROOT, path.normalize(name));
  if (!file.startsWith(ROOT + path.sep)) { res.writeHead(403); return res.end(); }
  try {
    const body = await readFile(file);
    res.writeHead(200, { 'content-type': TYPES[path.extname(file)] || 'application/octet-stream', 'x-content-type-options': 'nosniff', 'cache-control': 'no-cache' });
    res.end(body);
  } catch { res.writeHead(404); res.end('Tidak ada'); }
}

export function startServer({ port = 8080, host = '0.0.0.0' } = {}) {
  const server = http.createServer((req, res) => { serveFile(req, res).catch(() => { res.writeHead(500); res.end(); }); });
  const rooms = createRooms(), wss = new WebSocketServer({ server, path: '/ws', maxPayload: MAX_BYTES });
  wss.on('connection', (ws) => {
    const client = { send(obj) { if (ws.readyState === ws.OPEN && ws.bufferedAmount < 256 * 1024) ws.send(JSON.stringify(obj)); } };
    let count = 0, since = Date.now(), wrong = 0;
    ws.alive = true; ws.on('pong', () => { ws.alive = true; });
    ws.on('message', (data) => {
      const now = Date.now(); if (now - since >= 1000) { since = now; count = 0; }
      if (++count > PER_SECOND) return;
      let msg; try { msg = JSON.parse(data); } catch { return; }
      if (msg?.t === 'join' && ++wrong > 12) return ws.close(); // no guessing room codes all day
      try { rooms.handle(client, msg); } catch { ws.close(); } // one odd message must not stop the server
    });
    ws.on('close', () => rooms.leave(client));
    ws.on('error', () => {});
  });
  const beat = setInterval(() => { for (const ws of wss.clients) { if (!ws.alive) { ws.terminate(); continue; } ws.alive = false; ws.ping(); } }, 15000);
  server.on('close', () => clearInterval(beat));
  return new Promise((resolve) => server.listen(port, host, () => resolve({ server, port: server.address().port, close: () => new Promise((r) => { for (const ws of wss.clients) ws.terminate(); wss.close(); server.close(r); }) })));
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const { port } = await startServer({ port: Number(process.env.PORT || 8080), host: process.env.HOST || '0.0.0.0' });
  console.log(`Gasspol jalan.\n  Di komputer ini: http://localhost:${port}\n${lanAddresses(port).map((a) => '  Satu Wi-Fi:      ' + a).join('\n')}`);
}
