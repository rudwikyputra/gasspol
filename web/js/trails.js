// Two streaks of light behind the back wheels of a kart that is really moving. Only tracks with
// `cine` in their scenery use them; each kart is one small mesh that is hidden while there is no streak.
import * as THREE from 'three';

const N = 16;
const V = () => new THREE.Vector3();

export function makeTrail() {
  const g = new THREE.BufferGeometry(), pos = new Float32Array(N * 4 * 3), col = new Float32Array(N * 4 * 3), ix = [];
  for (let side = 0; side < 2; side++) for (let i = 0; i < N - 1; i++) { const a = side * N * 2 + i * 2; ix.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3).setUsage(THREE.DynamicDrawUsage)); g.setAttribute('color', new THREE.BufferAttribute(col, 3).setUsage(THREE.DynamicDrawUsage)); g.setIndex(ix);
  const mesh = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, fog: false }));
  mesh.frustumCulled = false; mesh.visible = false;
  // where each wheel has been: newest first
  const past = [0, 1].map(() => Array.from({ length: N }, () => ({ p: V(), k: 0 }))), across = V(), p = V();
  let live = false, since = 0;
  return {
    mesh,
    reset() { live = false; mesh.visible = false; for (const side of past) for (const q of side) q.k = 0; },
    /** group = the kart as drawn, rear = its back wheel offset, strength 0..1, color = [r, g, b] */
    update(dt, group, rear, strength, color) {
      if (dt <= 0) return;
      // a new point about 45 times a second, so the streak is as long on any screen; in between the newest one follows the wheel
      since += dt; const step = since >= 0.022; if (step) since = 0;
      across.set(1, 0, 0).applyQuaternion(group.quaternion);
      let any = false;
      past.forEach((list, side) => {
        if (step || !live) { list.unshift(list.pop()); }
        const head = list[0];
        head.p.set((side ? 1 : -1) * Math.abs(rear.x), 0.16, rear.z - 0.2).applyQuaternion(group.quaternion).add(group.position); head.k = strength;
        if (!live) for (const q of list) { q.p.copy(head.p); q.k = 0; }
        list.forEach((q, i) => {
          const fade = (1 - i / (N - 1)) ** 1.5 * q.k, w = 0.075 * (1 - (i / N) * 0.5), v = (side * N + i) * 2;
          if (fade > 0.01) any = true;
          for (let e = 0; e < 2; e++) { p.copy(q.p).addScaledVector(across, e ? w : -w); pos.set([p.x, p.y, p.z], (v + e) * 3); col.set([color[0] * fade, color[1] * fade, color[2] * fade], (v + e) * 3); }
        });
      });
      live = true; mesh.visible = any;
      if (any) g.attributes.position.needsUpdate = g.attributes.color.needsUpdate = true;
    },
  };
}
