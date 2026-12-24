// The picture of each track on the track picker (web/img/track/<id>.webp): a frame from a real race.
// Run again after a track is added or changes:
//   npm i --no-save playwright && node tools/teasers.mjs [id ...]
// CHROME=/path/to/chrome uses a browser that is already installed.
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import { TRACKS } from '../web/js/tracks/index.js';

const web = fileURLToPath(new URL('../web', import.meta.url)), out = path.join(web, 'img/track');
const types = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.css': 'text/css', '.svg': 'image/svg+xml', '.webp': 'image/webp' };
const server = http.createServer((q, r) => {
  let file = path.join(web, q.url.split('?')[0]); if (file.endsWith(path.sep)) file += 'index.html';
  fs.readFile(file, (e, d) => { if (e) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'content-type': types[path.extname(file)] || 'application/octet-stream' }); r.end(d); });
}).listen(0);
const browser = await chromium.launch({ executablePath: process.env.CHROME, args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
fs.mkdirSync(out, { recursive: true });
try {
  for (const id of process.argv.length > 2 ? process.argv.slice(2) : TRACKS.map((t) => t.id)) {
    const page = await browser.newPage({ viewport: { width: 960, height: 540 } }); page.setDefaultTimeout(600000);
    page.on('pageerror', (e) => console.error(e.message));
    await page.addInitScript((track) => {
      // without a graphics card the game would pick its plainest picture; ask it for the full one
      const get = WebGL2RenderingContext.prototype.getParameter;
      WebGL2RenderingContext.prototype.getParameter = function (p) { return p === 37446 || p === 7937 ? 'teaser' : get.call(this, p); };
      localStorage.setItem('kart-es:pilihan', JSON.stringify({ gfx: 'tinggi', track, driver: 'nara', sound: false }));
    }, id);
    await page.goto(`http://127.0.0.1:${server.address().port}/index.html`);
    await page.waitForFunction(() => window.kartGame?.screen === 'garage', null, { timeout: 600000 });
    await page.click('#go');
    await page.waitForFunction(() => window.kartGame.screen === 'race', null, { timeout: 600000 });
    // a moment where the track shows what it is (on Merapi: facing the mountain)
    await page.evaluate((s) => kartGame.skip(s), Number(process.env.AT) || { merapi: 17 }[id] || 5.5); await page.waitForTimeout(6000);
    await page.addStyleTag({ content: '#hud{display:none!important}' }); await page.waitForTimeout(1500);
    const png = await page.screenshot({ timeout: 600000 });
    const webp = await page.evaluate(async (data) => {
      const img = new Image(); img.src = 'data:image/png;base64,' + data; await img.decode();
      const c = Object.assign(document.createElement('canvas'), { width: 640, height: 360 }); c.getContext('2d').drawImage(img, 0, 0, 640, 360);
      return c.toDataURL('image/webp', 0.82);
    }, png.toString('base64'));
    fs.writeFileSync(path.join(out, id + '.webp'), Buffer.from(webp.split(',')[1], 'base64'));
    console.log(id); await page.close();
  }
} finally { await browser.close(); server.close(); }
