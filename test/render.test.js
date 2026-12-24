import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

// world.js patches the glow shader of three.js by this exact line; an upgrade that changes it must be noticed.
test('the line the glow guard hooks into is still in three.js', () => {
  const read = (p) => fs.readFileSync(new URL(p, import.meta.url), 'utf8');
  const line = 'vec4 texel = texture2D( tDiffuse, vUv );';
  assert.ok(read('../web/lib/addons/shaders/LuminosityHighPassShader.js').includes(line));
  assert.ok(read('../web/js/world.js').includes(line));
});
