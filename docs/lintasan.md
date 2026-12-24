# Menambah lintasan

1. Buat folder `web/js/tracks/<id>/`.
2. `track.js` (tanpa DOM, dipakai test): `export default { id, name, rules, F, items, scenery }`.
   Jalannya dibuat dengan `makePath(titik)` dari `web/js/path.js`; `rules` dari `path.rules({ start, pads, boxes })` (tambah `laps` kalau bukan 3 lap), `F` = `path.F`.
3. `scenery.js`: `export async function createScenery({ scene, renderer, Q, q, progress, wait })`.
4. Tambah satu baris di `web/js/tracks/index.js`. Menu, peta kecil, dan multiplayer ikut sendiri.

`createScenery` mengembalikan:

| Nama | Isi |
|---|---|
| `onTrack(s, x, y, out)`, `height(x, z)` | posisi di jalan, tinggi tanah (kamera tidak boleh tembus) |
| `sky` | Object3D yang ikut posisi kamera |
| `sun`, `sunDir` | DirectionalLight untuk bayangan (kamera bayangannya sudah diatur) dan arahnya |
| `heavy` | array mesh yang berat (boleh kosong) |
| `spray` | warna debu di belakang kart `[r,g,b]` |
| `beam`, `fill` | `{color, power}` lampu depan, `{color, lite, full}` cahaya isian |
| `exposure` | opsional: terang tampilan penuh (bawaan 1.18) |
| `bloom`, `tint` | `[kuat, radius, ambang]`, warna bayangan di tampilan penuh |
| `itemLook` | opsional: `{box, edge, ball, mine}` warna peti dan item |
| `filmic` | opsional: `false` kalau warna sudah jadi dan tidak perlu kurva film di tampilan penuh |
| `racer` | `{snow}` salju menempel di kart atau tidak |
| `setLevel(L)` | pasang tampilan ringan (`L.lite`) atau penuh |
| `update(time, dt, kamera)`, `focus(titik, tick, L)`, `cull(pos, dir, cos, keep, reach)` | animasi, lampu dekat, buang yang tidak kelihatan |
| `dispose()` | lepas yang tidak ada di `scene` (misalnya environment map) |

Contoh: `tracks/beku/` (Puncak Beku, memakai berkas lama). Lintasan harus orisinal dan benar di dua tampilan.
`npm test` mengecek tiap lintasan bisa diselesaikan bot dan jalannya tidak menabrak diri sendiri.
