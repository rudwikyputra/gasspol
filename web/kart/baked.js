// baked.js: unpacks models that were sculpted ahead of time, so a page does not have to sculpt them itself.
import * as THREE from 'three';
export const canUnpack = () => typeof DecompressionStream !== 'undefined';
/** file = parsed JSON from baked/<id>.json. Resolves to (layerIndex) => BufferGeometry, for the geo option of Driver and Kart. */
export async function unpack(file) {
  const bin = Uint8Array.from(atob(file.data), (c) => c.charCodeAt(0));
  const raw = new Uint8Array(await new Response(new Blob([bin]).stream().pipeThrough(new DecompressionStream('deflate'))).arrayBuffer());
  let at = 0; const bytes = (n) => raw.subarray(at, at += n);
  const s16 = (n, st) => { const lo = bytes(n), hi = bytes(n), o = new Int16Array(n); for (let c = 0, m = n / st; c < st; c++) { let p = 0; for (let i = 0; i < m; i++) { const z = lo[c * m + i] | hi[c * m + i] << 8; p = (p + ((z >>> 1) ^ -(z & 1))) << 16 >> 16; o[i * st + c] = p; } } return o; };
  const u8 = (n, st) => { const a = bytes(n), o = new Uint8Array(n); for (let c = 0, m = n / st; c < st; c++) { let p = 0; for (let i = 0; i < m; i++) { p = (p + a[c * m + i]) & 255; o[i * st + c] = p; } } return o; };
  const out = file.layers.map((L) => { if (!L) return null; const { n, t, c, s } = L, g = new THREE.BufferGeometry();
    const q = s16(n * 3, 3), P = new Float32Array(n * 3); for (let i = 0; i < n * 3; i++) P[i] = c[i % 3] + q[i] * s; g.setAttribute('position', new THREE.BufferAttribute(P, 3));
    const e = s16(n * 2, 2), N = new Float32Array(n * 3); for (let i = 0; i < n; i++) { let x = e[i * 2] / 2047, y = e[i * 2 + 1] / 2047, z = 1 - Math.abs(x) - Math.abs(y); if (z < 0) { const a = (1 - Math.abs(y)) * (x < 0 ? -1 : 1), b = (1 - Math.abs(x)) * (y < 0 ? -1 : 1); x = a; y = b; } const l = Math.hypot(x, y, z); N[i * 3] = x / l; N[i * 3 + 1] = y / l; N[i * 3 + 2] = z / l; } g.setAttribute('normal', new THREE.BufferAttribute(N, 3));
    const k = u8(n * 3, 3), C = new Float32Array(n * 3); for (let i = 0; i < n * 3; i++) C[i] = (k[i] / 255) ** 2; g.setAttribute('color', new THREE.BufferAttribute(C, 3));
    if (L.skin) { const a = u8(n * 4, 4), b = u8(n * 4, 4); g.setAttribute('skinIndex', new THREE.BufferAttribute(new Uint16Array(a), 4)); g.setAttribute('skinWeight', new THREE.BufferAttribute(new Float32Array(b).map((v) => v / 255), 4)); }
    if (L.fur) g.setAttribute('furLen', new THREE.BufferAttribute(new Float32Array(u8(n, 1)).map((v) => v / 255), 1));
    const I = n > 65535 ? new Uint32Array(t) : new Uint16Array(t), b0 = bytes(t), b1 = bytes(t), b2 = bytes(t); let hi = 0; for (let i = 0; i < t; i++) { const d = b0[i] | b1[i] << 8 | b2[i] << 16; I[i] = hi - d; if (d === 0) hi++; } g.setIndex(new THREE.BufferAttribute(I, 1));
    return g; });
  return (i) => out[i];
}
