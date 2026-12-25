// What lies or walks on the road, drawn: one shape per kind, unlit so both looks show the same.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { hazardX } from './sim.js';

/* One part in its own colour, a little brighter on top. */
function part(geo, hex, x = 0, y = 0, z = 0, sx = 1, sy = 1, sz = 1, rx = 0, ry = 0, rz = 0) {
  const g = geo.index ? geo.toNonIndexed() : geo.clone(); g.deleteAttribute('uv');
  g.scale(sx, sy, sz); g.rotateX(rx); g.rotateZ(rz); g.rotateY(ry); g.translate(x, y, z); g.computeVertexNormals();
  const n = g.attributes.position.count, N = g.attributes.normal, c = new THREE.Color(hex), a = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { const k = 0.62 + 0.5 * Math.max(0, N.getY(i)) + 0.12 * N.getX(i); a.set([c.r * k, c.g * k, c.b * k], i * 3); }
  g.setAttribute('color', new THREE.BufferAttribute(a, 3)); return g;
}
const box = () => new THREE.BoxGeometry(1, 1, 1), rock = () => new THREE.IcosahedronGeometry(1, 0), egg = () => new THREE.SphereGeometry(1, 10, 8), cone = () => new THREE.ConeGeometry(1, 1, 6);
const KINDS = {
  kayu: () => [part(new THREE.CylinderGeometry(0.34, 0.4, 2.0, 8), '#7a5230', 0, 0.36, 0, 1, 1, 1, 0, 0, Math.PI / 2), ...[-1.02, 1.02].map((x) => part(new THREE.CylinderGeometry(0.3, 0.3, 0.06, 8), '#e8bc7a', x, 0.36, 0, 1, 1, 1, 0, 0, Math.PI / 2)), part(rock(), '#5f8a34', -0.3, 0.66, 0.05, 0.42, 0.14, 0.3), part(new THREE.CylinderGeometry(0.09, 0.12, 0.6, 6), '#6c4428', 0.45, 0.72, 0, 1, 1, 1, 0, 0, -0.5)],
  kambing: () => [part(egg(), '#f1e6d2', 0, 0.72, -0.05, 0.36, 0.34, 0.6), part(egg(), '#8a5a3a', 0, 0.86, -0.2, 0.37, 0.24, 0.3), part(egg(), '#f1e6d2', 0, 1.14, 0.52, 0.2, 0.22, 0.26), part(egg(), '#d99a7a', 0, 1.05, 0.76, 0.1, 0.1, 0.1), ...[-1, 1].flatMap((s) => [part(cone(), '#5a4030', s * 0.13, 1.4, 0.45, 0.06, 0.38, 0.06, -0.6, 0, -s * 0.3), part(egg(), '#8a5a3a', s * 0.23, 1.16, 0.46, 0.14, 0.06, 0.08), part(egg(), '#1c1418', s * 0.16, 1.2, 0.68, 0.04, 0.05, 0.04), ...[-0.34, 0.3].map((z) => part(box(), '#6a4a34', s * 0.19, 0.24, z, 0.1, 0.52, 0.11))]), part(cone(), '#f1e6d2', 0, 0.96, -0.68, 0.09, 0.3, 0.09, -0.7)],
  es: () => [part(rock(), '#bfe6ff', 0, 0.35, 0, 0.8, 0.55, 0.7), part(cone(), '#e8f7ff', 0.3, 0.75, 0.1, 0.3, 1.0, 0.3, 0, 0, -0.35), part(cone(), '#9fd4f5', -0.4, 0.65, -0.1, 0.26, 0.8, 0.26, 0, 0, 0.4), part(egg(), '#ffffff', 0, 0.08, 0, 1.1, 0.16, 0.95)],
  batu: () => [part(rock(), '#6a585c', 0, 0.42, 0, 0.82, 0.62, 0.75), part(rock(), '#857074', 0.55, 0.22, 0.3, 0.42, 0.32, 0.4), part(rock(), '#4c3c42', -0.6, 0.2, -0.2, 0.36, 0.3, 0.36), part(box(), '#ff8a2a', 0, 0.62, 0.4, 0.5, 0.07, 0.4, 0, 0.5, 0.3)],
  kerucut: () => [part(box(), '#ffffff', 0, 0.55, 0, 1.9, 0.42, 0.22), ...[-0.62, 0, 0.62].map((x) => part(box(), '#ff5a2a', x, 0.55, 0, 0.3, 0.44, 0.24)), ...[-0.8, 0.8].map((x) => part(box(), '#2c2a3a', x, 0.22, 0, 0.16, 0.44, 0.6)), part(egg(), '#ffd23f', 0.8, 0.92, 0, 0.14, 0.14, 0.14), part(egg(), '#ffd23f', -0.8, 0.92, 0, 0.14, 0.14, 0.14)],
  bebek: () => [-0.55, 0.55].flatMap((x, i) => [part(egg(), '#fff6e0', x, 0.45, i * 0.35, 0.34, 0.3, 0.48), part(egg(), '#fff6e0', x, 0.9, 0.3 + i * 0.35, 0.21, 0.21, 0.21), part(cone(), '#ff9a1f', x, 0.86, 0.56 + i * 0.35, 0.11, 0.24, 0.11, Math.PI / 2), part(box(), '#ff9a1f', x, 0.08, i * 0.35, 0.3, 0.14, 0.2), part(cone(), '#e8dcc0', x, 0.58, -0.45 + i * 0.35, 0.16, 0.36, 0.16, -Math.PI / 2.6)]),
  kepiting: () => [part(egg(), '#ee4a32', 0, 0.42, 0, 0.66, 0.3, 0.46), ...[-1, 1].flatMap((s) => [part(egg(), '#ff6a45', s * 0.78, 0.55, 0.3, 0.27, 0.22, 0.2), ...[0, 1, 2].map((i) => part(box(), '#c8341f', s * 0.72, 0.2, -0.3 + i * 0.22, 0.56, 0.08, 0.08, 0, 0, -s * 0.5)), part(egg(), '#ffffff', s * 0.2, 0.74, 0.3, 0.11, 0.13, 0.11), part(egg(), '#1c1418', s * 0.2, 0.76, 0.4, 0.05, 0.06, 0.05)])],
};

export function hazardKit(scene, onTrack, kind) {
  let mesh = null; const o = {}, M = new THREE.Matrix4(), side = new THREE.Vector3();
  return (race, t) => {
    const list = race.hazards || [];
    if (mesh) mesh.visible = list.length > 0;
    if (!list.length || !KINDS[kind]) return;
    if (!mesh || mesh.count !== list.length) {
      if (mesh) { scene.remove(mesh); mesh.dispose(); }
      mesh = new THREE.InstancedMesh(mergeGeometries(KINDS[kind]()).scale(1.3, 1.3, 1.3), new THREE.MeshBasicMaterial({ vertexColors: true }), list.length); mesh.frustumCulled = false; scene.add(mesh);
    }
    list.forEach((h, i) => {
      onTrack(h.s, hazardX(h, race.time), 0.02, o);
      // walkers face the way they are going and waddle; the rest face the karts coming
      const going = h.sway ? Math.sign(Math.cos(race.time * h.rate + h.s)) || 1 : 0, hop = h.sway ? Math.abs(Math.sin(t * 9 + i)) * 0.1 : 0;
      const ahead = going && (kind === 'bebek' || kind === 'kambing') ? side.copy(o.r).multiplyScalar(going) : side.copy(o.t).negate();
      const right = o.u.clone().cross(ahead).normalize();
      o.p.addScaledVector(o.u, hop);
      mesh.setMatrixAt(i, M.makeBasis(right, o.u, ahead).setPosition(o.p));
    });
    mesh.instanceMatrix.needsUpdate = true;
  };
}
