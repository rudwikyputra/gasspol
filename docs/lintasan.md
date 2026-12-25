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
| `cine` | opsional: `true` menambah blur saat ngebut, silau matahari (tampilan penuh), dan jejak cahaya di roda |
| `filmic` | opsional: `false` kalau warna sudah jadi dan tidak perlu kurva film di tampilan penuh |
| `racer` | `{snow}` salju menempel di kart atau tidak |
| `setLevel(L)` | pasang tampilan ringan (`L.lite`) atau penuh |
| `update(time, dt, kamera)`, `focus(titik, tick, L)`, `cull(pos, dir, cos, keep, reach)` | animasi, lampu dekat, buang yang tidak kelihatan |
| `dispose()` | lepas yang tidak ada di `scene` (misalnya environment map) |

## Pinggir jalan dan jalan pintas

- Keluar jalan bikin kart makin pelan, sampai batas `LIMIT` (18 m dari tengah). Tidak ada tembok, kecuali di rentang yang disebut `rules.walls = [[s0, s1], ...]` (jembatan, terowongan, gang sempit): di situ batasnya `WALL` (5,8 m). `scenery` jangan menaruh benda padat di pinggir jalan di luar rentang itu, karena kart menembusnya.
- Jalan pintas: `shortcuts: [{ points, ground, color, trim }]` di `track.js`. `points` = titik `[x, y, z]` dari jalan ke jalan; `across(F, LEN, dariS, keS)` di `path.js` membuatkannya. Masuknya lewat sisi luar jalan di titik awal (ada panah), lebarnya `2 × LANE` dan bertembok.
- `ground: true`: mesin yang menggambar lajurnya (`web/js/cuts.js`); tanah dan pohon harus minggir pakai `nearCuts(rules.cuts, x, z)`. Tanpa `ground`, `scenery` menggambar lajurnya sendiri (mesin tetap menaruh panah di jalan utama).

Di `track.js`, `look: 'sore'` memakai layar balapan dan garasi gaya sore (`web/js/hud-sore.js`).

Contoh: `tracks/beku/` (Puncak Beku, memakai berkas lama). Lintasan harus orisinal dan benar di dua tampilan.
`npm test` mengecek tiap lintasan bisa diselesaikan bot, jalannya tidak menabrak diri sendiri, dan tiap jalan pintas bisa dimasuki, lebih pendek, dan keluar lagi.
Gambar teaser di menu dibuat dengan `node tools/teasers.mjs <id>`.

## Rintangan dan jalan ramai

- `hazards: { kind, word, count, sway?, rate? }` di `track.js` menaruh benda di jalan (batu, batang kayu, bebek, dan lain-lain). Posisinya dihitung sendiri (`scatterHazards`), bentuknya ada di `web/js/hazards.js`; jenis baru ditambah di sana. `word` muncul di layar saat tertabrak. Mode Petualangan tidak memakainya. `sway` membuat bendanya berjalan bolak-balik.
- `buildStreet(...)` (`web/js/street.js`) membangun jalan pasar di garis start. Rentangnya harus masuk `rules.walls` (`around(len, start, -52, 64)`).
- `wetPatches(...)` (genangan di gambar aspal) dan `CLOUD_GLSL` (awan lukisan di langit) juga ada di `street.js`.
- `web/img/pit-<id>.webp` (1600×900) jadi latar layar pilih pembalap untuk lintasan bergaya `sore`.
