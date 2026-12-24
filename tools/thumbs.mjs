// The pictures on the pick buttons (web/img/pick/*.webp), rendered once from the garage's own models so
// phones don't have to draw 3D just to choose. Run again after a driver or kart changes:
//   npm i --no-save playwright && node tools/thumbs.mjs
// CHROME=/path/to/chrome uses a browser that is already installed.
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';

const web = fileURLToPath(new URL('../web', import.meta.url)), SIZE = 320;
const types = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json' };
const server = http.createServer((q, r) => {
  const url = q.url.split('?')[0];
  if (url === '/') { r.writeHead(200, { 'content-type': 'text/html' }); return r.end('<script type="importmap">{"imports":{"three":"./lib/three.module.min.js","three/addons/":"./lib/addons/"}}</script>'); }
  fs.readFile(path.join(web, url), (e, d) => { if (e) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'content-type': types[path.extname(url)] || 'application/octet-stream' }); r.end(d); });
}).listen(0);
const browser = await chromium.launch({ executablePath: process.env.CHROME, args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
try {
  const page = await browser.newPage();
  page.on('pageerror', (e) => console.error(e.message));
  await page.goto(`http://127.0.0.1:${server.address().port}/`);
  const pictures = await page.evaluate(async (size) => {
    const THREE = await import('three');
    const { Stage, DRIVERS, ALL_KARTS: KARTS } = await import('./kart/stage.js');
    const { unpack } = await import('./kart/baked.js');
    const canvas = document.body.appendChild(document.createElement('canvas'));
    const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: true });
    renderer.setSize(size, size, false);
    const model = async (id) => unpack(await (await fetch(`kart/baked/${id}.json`)).json());
    const props = await (await fetch('kart/baked/garasi.json')).json();
    const stage = new Stage({ renderer, still: true, quality: 2, props: { file: props, geo: await unpack(props) }, makeCanvas: (w, h) => Object.assign(document.createElement('canvas'), { width: w, height: h }) });
    stage.resize(size, size);
    const out = {};
    for (const [kind, list] of [['driver', DRIVERS], ['kart', KARTS]]) for (const { id } of list) {
      stage.give(id, await model(id));
      stage.portrait(kind, id, size);
      out[id] = canvas.toDataURL('image/webp', 0.86);
    }
    return out;
  }, SIZE);
  for (const [id, data] of Object.entries(pictures)) fs.writeFileSync(path.join(web, 'img/pick', id + '.webp'), Buffer.from(data.split(',')[1], 'base64'));
  console.log(Object.keys(pictures).length, 'pictures');
} finally { await browser.close(); server.close(); }
