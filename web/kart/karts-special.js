// karts-special.js: the shop karts of Adventure. Same clay and same layer rules as karts.js.
// They stay out of KARTS, so the free pick screens and the multiplayer lobby keep their four karts.
import * as THREE from 'three';
import { cap, ell, box, cyl, tor, line, cut, paint, wrap } from './sculpt.js';
import { KARTS, wheels, steerer, seat, tip, flat } from './karts.js';
const { sin, cos, PI, abs, max } = Math, both = (f) => [f(1), f(-1)], X = [0, 0, PI / 2], Z = [PI / 2, 0, 0];
const b = 'b', W = '#ffffff', DK = '#23262d', CH = '#d5dade', ST = '#8d949c', CV = '#f1e3c4';

// ---- BAJAJ ROKET: three-wheeled city taxi, one wheel in front (a close pair), a rocket on each flank
const BJ = [box(b, [0, .3, -.2], [.4, .17, .46], .1, W, { k: .06 }), box(b, [0, .34, .5], [.27, .2, .2], .13, W, { k: .12, rot: [-.2, 0, 0] }), ell(b, [0, .36, .72], [.17, .19, .17], W, { k: .12 }), both((s) => box(b, [s * .36, .47, -.3], [.045, .1, .26], .04, W, { k: .05 })), box(b, [0, .5, -.62], [.37, .13, .05], .045, W, { k: .05 }),
  cut(ell(b, [0, .62, -.15], [.29, .4, .4], DK, { k: .03 })), cut(cyl(b, [0, .16, .74], .235, .13, .03, DK, { rot: X, k: .02 })), both((s) => cut(cyl(b, [s * .5, .23, -.52], .29, .13, .03, DK, { rot: X, k: .02 }))), flat(.13)];
const bjBand = (x, y, z) => max(abs(y - .36 - .05 * max(0, z - .2)) - .026, .16 - abs(x));
const rocket = (s) => [s * .47, .6, -.55];
const bajaj = () => ({ anchors: { seat: [0, .37, -.24], wheel: [0, .66, .1], wheelR: .12, tilt: .5, pedals: [.12, .29, .44] }, track: [.05, .185, .74, .49, .24, -.52], layers: [
  { mat: 'paintjob', tint: 'color', cell: .013, prims: BJ },
  { mat: 'paintjob', tint: 'accent', cell: .0105, prims: [wrap(b, BJ, bjBand, W), { ...ell(b, [0, .19, .74], [.13, .235, .27], W), f: (() => { const o = ell(b, [0, .19, .74], [.13, .235, .27], W).f; return (x, y, z) => max(abs(o(x, y, z)) - .011, .27 - y); })() },
    both((s) => { const [x, y, z] = rocket(s); return [ell(b, [x, y, z + .33], [.088, .088, .17], W), [0, 1, 2].map((i) => { const a = i * PI * 2 / 3 + (s > 0 ? 0 : PI), n = [cos(a), sin(a)]; return box(b, [x + n[0] * .13, y + n[1] * .13, z - .27], [.06, .009, .1], .008, W, { rot: [0, 0, a], k: .012 }); })]; })] },
  { mat: 'gloss', cell: .0115, prims: [both((s) => { const [x, y, z] = rocket(s); return [cyl(b, [x, y, z], .093, .34, .03, '#f4efe4', { rot: Z }), [.18, -.16].map((d) => paint(tor(b, [x, y, z + d], .093, .022, '#e23b2a', { rot: Z }), .004)), paint(box(b, [x, y, z + .02], [.2, .012, .13], .002, '#2f3642'), .004)]; })] },
  { mat: 'cloth', cell: .0145, m: { rim: .2 }, prims: canopy() },
  { mat: 'metal', cell: .0105, prims: [both((s) => { const [x, y, z] = rocket(s); return [line(b, [[s * .27, .5, .36], [s * .32, .95, .28], [s * .365, 1.5, .175]], .019, .017, CH), line(b, [[s * .35, .56, -.6], [s * .37, 1.0, -.62], [s * .375, 1.49, -.6]], .019, .017, CH), [-.16, .14].map((d) => cap(b, [s * .36, .5, z + d], [x, y, z + d], .02, .02, ST)),
nozzle(x, y), tor(b, [x, y, -.98], .097, .012, CH, { rot: Z }), tor(b, [x, y, -.9], .082, .012, ST, { rot: Z }), cap(b, [s * .1, .18, .74], [s * .13, .42, .62], .018, .018, CH)]; }),
    line(b, [[-.3, .52, .39], [0, .56, .46], [.3, .52, .39]], .016, .016, CH), line(b, [[-.36, 1.49, .18], [0, 1.52, .22], [.36, 1.49, .18]], .015, .015, CH), line(b, [[-.36, .2, -.72], [0, .19, -.79], [.36, .2, -.72]], .026, .026, CH), tor(b, [0, .45, .875], .072, .015, CH, { rot: [PI / 2 - .12, 0, 0] }), cap(b, [-.49, .24, -.52], [.49, .24, -.52], .026, .026, ST), cap(b, [-.1, .185, .74], [.1, .185, .74], .02, .02, ST)] },
  { mat: 'glow', cell: .009, noOcc: 1, prims: [ell(b, [0, .45, .872], [.064, .064, .034], '#fff0c4')] },
  { mat: 'glow', cell: .01, noOcc: 1, prims: [both((s) => ell(b, [rocket(s)[0], .6, -.9], [.07, .07, .035], '#ff8a2a'))] },
  { mat: 'gloss', cell: .0095, prims: [both((s) => [ell(b, [s * .235, .52, .6], [.034, .03, .034], '#ff9a1f', { k: .006 }), cap(b, [s * .33, .92, .29], [s * .43, .95, .31], .008, .008, DK), ell(b, [s * .46, .97, .31], [.05, .036, .018], DK, { k: .008 })])] },
  { mat: 'gloss', m: { transparent: true, opacity: .26, roughness: .03, side: THREE.DoubleSide, rim: .8 }, cast: 0, geom: () => windscreen(.29, .35, .56, 1.49, .385, .19, .07) },
  seat('#2f4a52', .26, -.24, .225), ...steerer('#22252b'), ...wheels(.185, .044, .24, .1, 6, '#f2ead8', CH)] });
/** open bell at the back of a rocket */
function nozzle(x, y) { const o = cap(b, [x, y, -.88], [x, y, -1.02], .066, .098, CH); return { ...o, f: (p, q, r) => max(abs(o.f(p, q, r)) - .009, -.985 - r, r + .86) }; }
function canopy() { // soft roof with rolled side blinds, open at the back so the driver stays in view
  const out = [{ ...ell(b, [0, 1.490, -.2], [.44, .17, .56], CV), f: (() => { const o = box(b, [0, 1.430, -.2], [.425, .17, .5], .13, CV).f; return (x, y, z) => max(abs(o(x, y, z)) - .013, 1.500 - y); })() }];
  out.push(both((s) => [cap(b, [s * .425, 1.495, -.62], [s * .425, 1.495, .2], .026, .026, '#c9512f', { k: .012 })]), cap(b, [-.36, 1.505, .3], [.36, 1.505, .3], .022, .022, '#c9512f', { k: .012 }), cap(b, [-.36, 1.505, -.7], [.36, 1.505, -.7], .022, .022, '#c9512f', { k: .012 }), [-.45, -.2, .05].map((z) => box(b, [0, 1.613, z], [.3, .008, .012], .007, '#d9c79e', { k: .012 }))); return out; }
function windscreen(w0, w1, y0, y1, z0, z1, bow) {
  const g = new THREE.PlaneGeometry(1, 1, 10, 4), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const u = p.getX(i) * 2, v = p.getY(i) + .5; p.setXYZ(i, u * (w0 + (w1 - w0) * v), y0 + (y1 - y0) * v, z0 + (z1 - z0) * v + bow * (1 - u * u)); }
  g.computeVertexNormals(); g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(p.count * 3).fill(.85), 3)); return g; }

// ---- BECAK TURBO: pedicab with two tall front wheels, one wheel behind (a close pair) and a far too big engine
const BC = [box(b, [0, .36, .0], [.31, .13, .4], .1, W, { k: .06 }), ell(b, [0, .37, .42], [.3, .13, .22], W, { k: .1 }), both((s) => box(b, [s * .275, .53, -.12], [.045, .13, .28], .04, W, { k: .06 })), box(b, [0, .6, -.36], [.29, .16, .045], .04, W, { k: .06, rot: [-.14, 0, 0] }), cut(ell(b, [0, .7, -.06], [.24, .42, .36], DK, { k: .03 })), flat(.235)];
const BR = '#b5652f';
const becak = () => ({ anchors: { seat: [0, .43, -.16], wheel: [0, .71, .17], wheelR: .12, tilt: .5, pedals: [.11, .36, .47] }, track: [.46, .29, .36, .075, .25, -.78], layers: [
  { mat: 'paintjob', tint: 'color', cell: .0125, prims: BC },
  { mat: 'paintjob', tint: 'accent', cell: .0105, prims: [both((s) => [mudguard([s * .46, .29, .36], .335, .058, .35, 2.75), box(b, [s * .322, .53, -.12], [.006, .012, .27], .006, W), box(b, [s * .322, .65, -.12], [.008, .014, .28], .008, W)]), mudguard([0, .25, -.78], .3, .13, .75, 3.0), line(b, [[-.24, .46, .53], [0, .49, .63], [.24, .46, .53]], .02, .02, W)] },
  { mat: 'gloss', cell: .008, prims: [both((s) => { const x = s * .319; return [box(b, [x, .59, -.12], [.006, .05, .2], .006, '#ffd27a', { k: .004 }), paint(ell(b, [x, .57, -.05], [.02, .03, .03], '#f0512d'), .003), paint(ell(b, [x, .53, -.2], [.02, .062, .06], '#2f8f86'), .003), paint(ell(b, [x, .52, -.07], [.02, .045, .08], '#1f6f7c'), .003), paint(box(b, [x, .543, -.12], [.02, .008, .3], .001, '#7ab648'), .003)]; }), // the little hills-and-sun panel every becak has
    Array.from({ length: 7 }, (_, i) => { const x = -.21 + i * .07; return ell(b, [x, .425 + .02 * cos(x * 6), .6 - abs(x) * .22], [.018, .03, .014], ['#ffce3a', '#e8452e', '#2f9fb0'][i % 3], { k: .003 }); })] },
  { mat: 'cloth', cell: .0125, m: { rim: .22 }, prims: hood() },
  { mat: 'metal', cell: .0105, prims: [ // engine: a finned block with two banks, blower and four open stacks
    box(b, [0, .47, -.62], [.13, .11, .15], .025, '#6e757e'), both((s) => [box(b, [s * .125, .56, -.62], [.055, .085, .155], .02, CH, { rot: [0, 0, s * -.65], k: .01 }), [-.09, 0, .09].map((z) => box(b, [s * .16, .6, -.62 + z], [.062, .016, .03], .01, ST, { rot: [0, 0, s * -.65], k: .004 })), [0, 1].map((i) => { const z = -.55 - i * .13, e = [s * (.27 + i * .02), .84 + i * .05, z - .13]; return [line(b, [[s * .16, .5, z], [s * .25, .52, z - .01], [s * .265, .68, z - .05], e], .03, .042, CH, { k: .01 }), tip(e, [s * .03, .16, -.13], .042)]; })]),
    cyl(b, [0, .66, -.62], .085, .045, .012, CH), box(b, [0, .735, -.62], [.1, .04, .13], .03, CH, { k: .02 }), cut(box(b, [0, .74, -.49], [.078, .024, .05], .015, '#17181b', { k: .006 })), Array.from({ length: 4 }, (_, i) => tor(b, [0, .635 + i * .018, -.62], .09, .006, ST, { k: .002 }))] },
  { mat: 'metal', cell: .0105, m: { roughness: .38 }, prims: [cap(b, [-.46, .29, .36], [.46, .29, .36], .02, .02, ST), cap(b, [-.14, .25, -.78], [.14, .25, -.78], .024, .024, ST), both((s) => [line(b, [[s * .24, .27, .3], [s * .23, .25, -.3], [s * .17, .25, -.78]], .022, .02, CH), cap(b, [s * .1, .42, -.72], [s * .165, .25, -.78], .016, .016, CH), line(b, [[s * .26, .3, .5], [s * .2, .27, .66], [0, .26, .7]], .019, .019, CH), tor(b, [s * .19, .38, .635], .058, .013, CH, { rot: [PI / 2 - .1, s * .3, 0] })]), cyl(b, [.19, .4, -.45], .07, .012, .005, BR, { rot: X }), tor(b, [.19, .4, -.45], .07, .012, '#caa04a', { rot: X }), line(b, [[.192, .47, -.45], [.192, .36, -.66], [.192, .3, -.78]], .009, .009, ST), line(b, [[.192, .33, -.45], [.192, .25, -.62], [.192, .2, -.78]], .009, .009, ST)] },
  { mat: 'metal', cell: .0085, prims: [ell(b, [.255, .73, .06], [.036, .03, .036], '#e2b44e'), cap(b, [.255, .66, .06], [.255, .75, .06], .008, .01, '#e2b44e')] },
  { mat: 'glow', cell: .009, noOcc: 1, prims: [both((s) => ell(b, [s * .19, .38, .635], [.052, .052, .026], '#ffe6ad'))] },
  seat('#7d2631', .32, -.16, .205), ...steerer('#3b1f1a', '#e2b44e'), ...wheels(.29, .042, .25, .062, 8, '#f1ede2', '#e2b44e')] });
/** thin curved guard over a wheel at c: from angle a0 to a1, where 0 is forward and it turns up and back */
function mudguard(c, R, w, a0, a1) {
  const o = cyl(b, c, R + .008, w, .008, W, { rot: X }).f, mid = (a0 + a1) / 2, half = (a1 - a0) / 2;
  return { ...box(b, c, [w, R + .02, R + .02], .01, W), f: (x, y, z) => { const dy = y - c[1], dz = z - c[2], r = Math.hypot(dy, dz); let a = Math.atan2(dy, dz) - mid; if (a > PI) a -= 2 * PI; if (a < -PI) a += 2 * PI; return max(o(x, y, z), R - .012 - r, (abs(a) - half) * r); } };
}
function hood() { // the folding hood, rolled down behind the seat like an accordion
  const cs = ['#e8452e', '#fff1d6', '#2f9fb0', '#fff1d6', '#e8452e'], out = []; cs.forEach((c, i) => { const z = -.41 - i * .028, y = .76 - i * .012, w = .315 + i * .008; out.push(line(b, [[-w, y - .12, z + .1], [-w * .92, y + .03, z], [0, y + .055, z - .02], [w * .92, y + .03, z], [w, y - .12, z + .1]], .03, .03, c, { k: .006 })); }); return out; }

export const SPECIAL_KARTS = [{ id: 'bajaj', name: 'Bajaj Roket', make: bajaj, special: true }, { id: 'becak', name: 'Becak Turbo', make: becak, special: true }];
export const ALL_KARTS = [...KARTS, ...SPECIAL_KARTS];
export const findKart = (id) => ALL_KARTS.find((k) => k.id === id);
