// What a shortcut looks like: the lane itself, the arrows that point into it and a line of small lamps.
// A track draws its own lanes when its shortcut has no `ground: true`.
import * as THREE from 'three';
import { LANE } from './sim.js';

const V = () => new THREE.Vector3();

/* A ribbon along the lane: trim on both edges, the surface between them, and a skirt down to the ground. */
function ribbon(cut, look) {
  const w = LANE + 0.6, surface = new THREE.Color(look.color ?? 0x8a6445), trim = new THREE.Color(look.trim ?? 0xf0d9a0), side = surface.clone().multiplyScalar(0.45);
  const strips = [[-w, -4, -w, 0, side], [-w, 0, -w + 0.5, 0, trim], [-w + 0.5, 0, w - 0.5, 0, surface], [w - 0.5, 0, w, 0, trim], [w, 0, w, -4, side]];
  const pos = [], col = [], ix = [], n = cut.F.length, c = new THREE.Color(), p = V();
  for (const [x0, y0, x1, y1, colour] of strips) {
    const at = pos.length / 3;
    cut.F.forEach((f, i) => {
      c.copy(colour).multiplyScalar(Math.floor(i / 4) % 2 ? 0.9 : 1); // bands, so speed can be read off the ground
      for (const [x, y] of [[x0, y0], [x1, y1]]) { p.copy(f.p).addScaledVector(f.r, x); pos.push(p.x, p.y + y - 0.04, p.z); col.push(c.r, c.g, c.b); }
    });
    for (let i = 0; i < n - 1; i++) { const a = at + i * 2; ix.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(ix); g.computeVertexNormals();
  return new THREE.Mesh(g, new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }));
}

/* One arrow head flat on the ground, pointing the way of the frame it is put on. */
function chevron(out, f, x) {
  const shape = [[-1.2, -0.7], [0, 0.6], [0, -0.1], [-1.2, -1.4], [1.2, -0.7], [1.2, -1.4]];
  const at = ([a, z]) => f.p.clone().addScaledVector(f.r, x + a).addScaledVector(f.t, z).addScaledVector(f.u, 0.07);
  for (const i of [0, 1, 2, 0, 2, 3, 2, 1, 4, 2, 4, 5]) out.push(...at(shape[i]).toArray());
}

/** onTrack is the scenery's own, so arrows sit on the road it actually drew. */
export function drawCuts(scene, track, onTrack) {
  const arrows = [], posts = [];
  (track.rules.cuts || []).forEach((cut, i) => {
    const look = track.shortcuts[i];
    // the arrows on the main road, on the half to drive on, are what gets a player in
    for (const back of [20, 12, 4]) chevron(arrows, onTrack(cut.from - back, cut.side * 4.3, 0, {}), 0);
    if (!look.ground) return;
    scene.add(ribbon(cut, look));
    for (const d of [9, 15, 21]) if (d < cut.len - 4) chevron(arrows, cut.onTrack(d, 0, 0, {}), 0);
    for (let d = 8; d < cut.len - 6; d += 9) for (const x of [-LANE - 0.45, LANE + 0.45]) posts.push(cut.onTrack(d, x, 0, {}).p.clone());
  });
  if (!arrows.length) return;
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(arrows, 3));
  scene.add(new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: new THREE.Color(1.7, 1.15, 0.2), side: THREE.DoubleSide, transparent: true, opacity: 0.92, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4 })));
  if (!posts.length) return;
  const lamps = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.1, 0.13, 0.8, 6).translate(0, 0.4, 0), new THREE.MeshBasicMaterial({ color: new THREE.Color(1.8, 1.25, 0.35) }), posts.length), M = new THREE.Matrix4();
  posts.forEach((p, i) => lamps.setMatrixAt(i, M.makeTranslation(p.x, p.y, p.z)));
  scene.add(lamps);
}
