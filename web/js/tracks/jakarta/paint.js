// Jakarta Malam paints its light straight into the colours, so buildings and streets need no lights at all.
import * as THREE from 'three';
import { noise } from '../../common.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

export const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
export const box = (w, h, d, x = 0, y = 0, z = 0) => new THREE.BoxGeometry(w, h, d).translate(x, y, z);
export const cyl = (a, b, h, n, x = 0, y = 0, z = 0) => new THREE.CylinderGeometry(a, b, h, n).translate(x, y, z);
/* Places a shape: turned by ry, then moved to p. */
export const at = (g, p, ry = 0) => g.rotateY(ry).translate(p.x, p.y, p.z);
/* A shape in one colour, ready to merge. glow above 1 makes it shine (bloom picks it up). Faces that look up
   catch a little moon, faces that look down get the orange of the street. */
export function tint(geo, hex, glow = 0) {
  const g = geo.index ? geo.toNonIndexed() : geo, P = g.attributes.position, N = g.attributes.normal, a = new Float32Array(P.count * 3), c = new THREE.Color(hex);
  for (const n of Object.keys(g.attributes)) if (n !== 'position' && n !== 'normal') g.deleteAttribute(n);
  for (let i = 0; i < P.count; i++) {
    let r = c.r, gg = c.g, b = c.b;
    if (glow) { r *= glow; gg *= glow; b *= glow; }
    else {
      const ny = N.getY(i), side = N.getX(i) * 0.6 + N.getZ(i) * 0.8, k = 0.72 + 0.34 * Math.max(0, ny) + 0.14 * side + noise(P.getX(i) * 0.7, P.getZ(i) * 0.7 + P.getY(i)) * 0.08;
      r *= k * 1.05; gg *= k; b *= k * 1.08;
    }
    a[i * 3] = r; a[i * 3 + 1] = gg; a[i * 3 + 2] = b;
  }
  g.setAttribute('color', new THREE.BufferAttribute(a, 3)); return g;
}
export const merge = (list) => mergeGeometries(list);
export const solidMat = new THREE.MeshBasicMaterial({ vertexColors: true });
export const glowMat = new THREE.MeshBasicMaterial({ vertexColors: true, fog: false });

/* A canvas turned into a texture. */
export function picture(w, h, draw, repeat = false) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}
/* Big static geometry cut into squares of the map, so the part behind the camera is not drawn. */
export function sectors(scene, list, mat, size = 90) {
  const bins = new Map(), c = V();
  for (const g of list) { g.computeBoundingBox(); g.boundingBox.getCenter(c); const k = Math.floor(c.x / size) + '|' + Math.floor(c.z / size); if (!bins.has(k)) bins.set(k, []); bins.get(k).push(g); }
  return [...bins.values()].map((l) => { const m = new THREE.Mesh(merge(l), mat); scene.add(m); return m; });
}
