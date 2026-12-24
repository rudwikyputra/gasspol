// Shop karts and cosmetics: they fit everyone, come off cleanly and stay cheap to draw.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import * as THREE from 'three';
import { DRIVERS } from '../web/kart/drivers.js';
import { KARTS, Kart } from '../web/kart/karts.js';
import { ALL_KARTS, SPECIAL_KARTS, findKart } from '../web/kart/karts-special.js';
import { Driver } from '../web/kart/rig.js';
import { unpack } from '../web/kart/baked.js';
import { applyLook, lookKey, patternShader, COSMETICS, FITTED, PATTERNS, PATTERN_GLSL } from '../web/kart/cosmetics.js';
import { KART_LIST, SPECIAL_KART_LIST } from '../web/js/roster.js';
import { CATALOG } from '../web/js/adventure/catalog.js';

const at = (p) => new URL('../web/' + p, import.meta.url), model = async (id, dir = 'lite') => unpack(JSON.parse(fs.readFileSync(at(`kart/${dir}/${id}.json`))));
const cast = await Promise.all(DRIVERS.map(async (d) => new Driver(d.make(), { geo: await model(d.id), fur: false })));
const worn = (d) => d.bones.head.b.children.filter((o) => /^(hat|glasses):/.test(o.name));
const state = (d) => JSON.stringify([d.group.children.map((o) => o.visible), d.list.map((r) => r.b.scale.toArray()), d.bones.head.b.children.length, d.materials.map((m) => m.userData.look?.pattern || null)]);

test('shop karts: baked for both looks, with a picture, and kept off the free lists', async () => {
  assert.deepEqual(SPECIAL_KARTS.map(({ id, name }) => ({ id, name })), SPECIAL_KART_LIST);
  assert.equal(ALL_KARTS.length, KARTS.length + 2);
  for (const { id } of SPECIAL_KARTS) {
    assert.ok(!KART_LIST.some((k) => k.id === id));
    assert.ok(fs.statSync(at(`img/pick/${id}.webp`)).size < 30000);
    for (const dir of ['baked', 'lite']) { const geo = await model(id, dir), k = new Kart(findKart(id), { geo }); k.def.layers.forEach((L, i) => assert.ok(L.geom || geo(i), `${id} ${dir} layer ${i}`)); }
  }
});

test('the ids are the ones the shop sells (plus the outfit of Si Helm Hitam)', () => {
  const ids = (l) => l.map((x) => x.id).sort(), but = (l, x) => l.filter((i) => i !== x).sort();
  assert.deepEqual(ids(CATALOG.paints), [...COSMETICS.paint].sort());
  assert.deepEqual(but(ids(CATALOG.hats), 'helm-hitam'), but(COSMETICS.hat, 'helm-hitam'));
  assert.deepEqual(but(ids(CATALOG.outfits), 'hitam'), but(COSMETICS.outfit, 'hitam'));
  assert.deepEqual(ids(CATALOG.glasses), [...COSMETICS.glasses].sort());
});

test('every hat and every pair of glasses sits on every head, as one small mesh', () => {
  assert.deepEqual([...FITTED].sort(), DRIVERS.map((d) => d.id).sort());
  for (const d of cast) {
    const eyes = d.eyes.length ? d.eyes[0].e.p[1] : d.def.screen.p[1];
    for (const [slot, list] of [['hat', COSMETICS.hat], ['glasses', COSMETICS.glasses]]) for (const id of list) {
      applyLook({ driver: d }, { [slot]: id });
      const [m, ...more] = worn(d); assert.ok(m && !more.length, `${d.id} ${id}`);
      const g = m.geometry; assert.ok(g.index.count / 3 <= 2600, `${id} on ${d.id}: ${g.index.count / 3} triangles`);
      for (const n of ['position', 'normal', 'color']) assert.ok(g.attributes[n].array.every(Number.isFinite), `${id} on ${d.id}: ${n}`);
      const b = new THREE.Box3().setFromBufferAttribute(g.attributes.position), c = b.getCenter(new THREE.Vector3());
      assert.ok(Math.abs(c.x) < 0.02, `${id} on ${d.id} is off centre`);
      if (slot === 'glasses') assert.ok(Math.abs(c.y - eyes) < 0.06, `${id} on ${d.id} is not at the eyes`);
      else if (id !== 'helm-hitam') { assert.ok(b.max.y > eyes + 0.1, `${id} on ${d.id} is too low`); assert.ok(c.y > eyes - 0.02, `${id} on ${d.id} covers the eyes`); }
    }
    applyLook({ driver: d }, {});
  }
});

test('a look can be changed and taken off again without leaving anything behind', async () => {
  const kart = new Kart(findKart('bajaj'), { geo: await model('bajaj') }).paint('#123456', '#fedcba'), colours = () => [...kart.tints.color, ...kart.tints.accent].map((m) => [m.color.getHexString(), m.metalness, m.roughness, m.userData.look?.pattern || null]), before = colours();
  for (const d of cast) {
    const plain = state(d);
    for (const outfit of COSMETICS.outfit) for (const hat of COSMETICS.hat) applyLook({ kart, driver: d }, { paint: COSMETICS.paint[hat.length % 4], hat, outfit, glasses: 'goggle' });
    assert.notEqual(state(d), plain); applyLook({ kart, driver: d }, {}); assert.equal(state(d), plain, d.id); assert.deepEqual(colours(), before);
    applyLook({ driver: d }, { hat: 'nothing-like-this' }); assert.equal(state(d), plain);
  }
  applyLook({}, null); assert.equal(lookKey(), lookKey({})); assert.notEqual(lookKey({ paint: 'batik' }), lookKey({ outfit: 'batik' }));
});

test('patterns are plain float shader code with weights that stay finite', () => {
  const js = (s) => s.replace(/float (\w+)\(([^)]*)\)\{/g, (m, n, a) => `function ${n}(${a.replace(/float /g, '')}){`).replace(/float /g, 'let ');
  const kit = 'const {abs,floor,sqrt,min,max,atan2:atan}=Math,fract=(x)=>x-Math.floor(x),sin=Math.sin,step=(e,x)=>x<e?0:1,clamp=(x,a,b)=>min(b,max(a,x)),mix=(a,b,t)=>a+(b-a)*t,smoothstep=(a,b,x)=>{const t=clamp((x-a)/(b-a),0,1);return t*t*(3-2*t);};';
  for (const [id, p] of Object.entries(PATTERNS)) {
    for (const code of [PATTERN_GLSL, p.a, p.b]) assert.doesNotMatch(code, /(?<![\w.])\d+(?![\d.])/, `${id}: whole numbers do not mix with floats in a shader`);
    const f = new Function('x', 'y', 'z', 'u', 'v', 'w', `${kit}${js(PATTERN_GLSL)}return [${p.a},${p.b}];`);
    for (let i = 0; i < 400; i++) { const [x, y, z] = [Math.sin(i * 3.1) * 0.5, 0.5 + Math.sin(i * 1.7) * 0.5, Math.cos(i * 2.3)]; for (const n of f(x, y, z, x * 5, y, 0.0004 + (i % 9) * 0.01)) assert.ok(n >= -0.01 && n <= 2.01, `${id}: ${n}`); }
  }
});

test('the pattern finds the shader lines it hooks into', () => {
  const look = { pattern: 'kart-batik' };
  for (const kind of ['lambert', 'physical']) {
    const s = { uniforms: {}, vertexShader: THREE.ShaderLib[kind].vertexShader, fragmentShader: THREE.ShaderLib[kind].fragmentShader }; patternShader(s, look);
    assert.match(s.vertexShader, /vRest=position;transformed\+=/); assert.match(s.fragmentShader, /gpKawung\(float/); assert.match(s.fragmentShader, /diffuseColor\.rgb=mix/);
    assert.equal(s.fragmentShader.split('varying vec3 vRest').length, 2);
  }
});
