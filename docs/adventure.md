# Mode Adventure "Busi Emas"

Spec dan kontrak antar modul. Disetujui pemilik repo 24 Des 2026.

## Cerita
Bengkel tempat Nara bekerja mau ditutup. Hanya hadiah juara piala keliling (piala Busi Emas) yang bisa menyelamatkannya. Rangga rival, Baut pemandu (narator di bengkel), Si Helm Hitam muncul sebagai penyabot dan pencuri (kelanjutan di season 2). Tiap bab dipecah jadi potongan cerita pendek; dua balapan per langkah cerita itu wajar. Teks layar bahasa Indonesia santai, kalimat pendek. Pakai "Nara", "dia", bukan jenis kelamin.

## Bab (id, pembalap, kart, lintasan utama, isi)
1. `b1` Nara, `kancil`, `sawah`: 4 balapan + 1 duel (lawan `rangga`). Surat penutupan datang, cari ongkos, seleksi kampung.
2. `b2` Guri, `ombak`, `teluk`: 6 balapan + 1 duel (`rangga`). Kancil rusak, Guri bantu berburu suku cadang di pesisir.
3. `b3` Bimo, `badai`, `merapi`: 6 balapan + bonus `lava` di tengah + 1 duel (`rangga`). Ngawal kiriman suku cadang yang diincar Rangga.
4. `b4` Kelip, `gerobak`, `beku`: 8 balapan + bonus `bakso` di tengah + 1 duel (lawan Helm Hitam). Tur malam, ada yang menyabot mobil peserta.
5. `b5` Nara, `kancil`, `jakarta`: 8 balapan + bonus `chase` di tengah + 1 duel final (`rangga`). Rangga ternyata ikut disabot; di akhir Si Helm Hitam muncul.

6. `b6` Uta, `angkot`, `hutan` (musim 2): 4 balapan + bonus `chase` + 1 duel (Helm Hitam). Jejak busi ke rimba.
7. `b7` Komo, `pinisi`, `teluk` (musim 2): 4 balapan + bonus `bakso` + 1 duel (Helm Hitam). Busi direbut kembali di pelabuhan.

Total 52 level. Balapan dalam satu bab boleh mampir ke lintasan bab sebelumnya (tidak boleh lintasan bab yang belum dibuka).

## Data level (`web/js/adventure/chapters.js`, tanpa DOM)
```js
export const CHAPTERS = [{ id: 'b1', no: 1, title, driver: 'nara', kart: 'kancil', track: 'sawah', intro: [Line], outro: [Line], levels: [Level] }];
export const LEVELS = CHAPTERS.flatMap((c) => c.levels);
export const levelById = (id) => LEVELS.find((l) => l.id === id);
// Level = { id: 'b1-1', chapter: 'b1', title, kind, track, driver, kart, laps, difficulty: 'santai'|'normal'|'ngebut',
//           items: true|false, goal, rivals: [{ id, kart, look? }], story: [Line], win: [Line], bonus?: true }
// Line = { who: driverId | 'helmhitam' | 'narator', text }
```
`rivals` = semua lawan (tanpa pemain). `id` pembalap tidak boleh dobel dalam satu balapan, dan tidak boleh sama dengan pemain.
Helm Hitam di lintasan = `{ id: 'baut', kart: 'badai', look: { hat: 'helm-hitam', outfit: 'hitam', paint: 'hitam' }, name: 'Si Helm Hitam' }` (cerita tidak pernah bilang itu Baut).

| kind | rivals | goal | arti |
|---|---|---|---|
| `race` | 5 (boleh 3) | `{ place: 3 }` atau `{ place: 1 }` | finis di posisi itu atau lebih baik |
| `duel` | 1 | `{ place: 1 }` | satu lawan satu |
| `time` | 0 | `{ pace: 1 }` | lawan waktu; target dihitung dari panjang lintasan. pace 0.9 = longgar, 1.05 = ketat |
| `coins` | 0 sampai 3 | `{ coins: 20 }` | kumpulkan koin yang tersebar di jalan sebelum finis |
| `lava` | 0 | `{}` | kabur dari lahar yang mengejar; jangan terkejar sampai finis |
| `bakso` | 0 | `{ soup: 30 }` | antar bakso; tabrakan menumpahkan kuah; finis dengan kuah minimal segitu |
| `chase` | 1 (pencuri) | `{ bumps: 5 }` | seruduk pencuri sebanyak itu sebelum dia finis |

`items: false` = tanpa peti item (boleh untuk `race` dan `duel`; `time`, `lava`, `bakso`, `chase` selalu tanpa item).

## Aturan balapan (`web/js/sim.js`)
- `createRace(rules, entries, { difficulty, laps, seed, items, mode })`, `mode = { kind, goal }` (default balapan biasa, perilaku lama tidak berubah).
- `entries[i] = { id, kart, bot, stats?, look?, name? }`; `racer.stats = e.stats || KART_STATS[e.kart]`.
- Keadaan mode: `race.coins = [{ s, x, got }]` dan `racer.coins`; `race.lava = { s }`; `racer.soup` (100 turun ke 0); `race.thief = { index, hits }`; `race.over = null | { win, why }` kalau mode selesai sebelum finis (terkejar lahar, kuah habis, pencuri berhenti atau lolos).
- Event baru: `coin`, `spill`, `caught`, `ram`, `over`.
- Babak bakso punya lubang jalan (`race.holes`) yang menumpahkan kuah. `verdict.bumps` dan `starGoals(level, rules)` tersedia untuk layar.
- Di balapan ber-`mode`, lawan sedikit lebih pelan dan tidak pakai jalan pintas, supaya pemain yang pakai jalan pintas diuntungkan.
- `snapshot/restore` tidak perlu membawa keadaan mode (Adventure hanya main sendiri).

## Penilaian (`web/js/adventure/goals.js`, murni)
- `judge(race, me)` → `null` kalau belum selesai, atau `{ passed, stars: 0..3, why, time, place, coins, soup, hits }`. Selesai = pemain finis atau `race.over`.
- `describeGoal(level, rules)` → teks target untuk layar ("Finis 3 besar", "Di bawah 2:05", "Kumpulkan 20 koin").
- `hudFor(race, me)` → `null` atau `{ label, value, ratio?, warn? }` untuk penunjuk mode di layar.
- `timeTarget(rules, laps, pace)` → detik.
Level `time` otomatis gagal 20 detik setelah target lewat.
`judge` menghitung `hits` dari `racer.hits` (ditambah sim setiap kena item atau tumbang).

## Progres dan ekonomi (`web/js/adventure/progress.js`, `catalog.js`, murni)
Dua mata uang saja: bintang (tidak pernah berkurang, membuka kunci) dan koin (dibelanjakan). Tidak ada uang asli.
Awal permainan: hanya Nara dan Kancil. Pembalap, mobil, dan map cerita terbuka gratis saat babnya terbuka, atau dibeli lebih awal pakai koin, atau dibuka pakai kode voucher (docs/voucher.md). Map yang tidak ada di `CATALOG.tracks` terbuka untuk semua. Map baru yang mau dikunci: satu baris di `CATALOG.tracks`. Multiplayer tetap bebas semua dengan stat standar. Di Adventure, pembalap dan kart ditentukan cerita (dipinjamkan walau belum dimiliki); modifikasi dan tampilan yang dimiliki tetap terpasang.

`createProgress(storage)` dengan `storage = { get(key, fallback), set(key, value) }`, semua di key `'adventure'`:
- `coins()`, `totalStars()`, `levelStars(levelId)`, `isOpen(levelId)` (level sebelumnya lulus), `nextLevel()`
- `record(level, verdict)` → `{ coins, stars, newStars, unlocked: [{ type: 'driver'|'kart'|'item', id, name }] }`
- `freeRace(place)` → `{ coins }` (balapan biasa juga dapat koin)
- `driverUnlocked(id)`, `kartState(id)` → `'owned' | 'buyable' | 'locked'`
- `owns(itemId, slot?)`, `buy(itemId, slot?)` → `{ ok, why }` (kart, paint, hat, outfit, glasses); `slot` wajib untuk id yang ada di dua slot (`batik`, `hitam`)
- `modLevel(kartId, modId)`, `buyMod(kartId, modId)` → `{ ok, why }`
- `equip(slot, targetId, itemId | null)`: `slot = 'paint'` (target kart) atau `'hat' | 'outfit' | 'glasses'` (target pembalap)
- `look(driverId, kartId)` → `{ paint?, hat?, outfit?, glasses? }`
- `statsFor(kartId)` → `{ top, accel, turn }` (stat dasar `KART_STATS` plus mod)

`catalog.js`: `export const CATALOG = { drivers: [{ id, name, stars }], karts: [{ id, name, price, stars, special? }], mods: [{ id, name, about, levels: [{ price }] }], paints, hats, outfits, glasses }`, tiap barang `{ id, name, price, stars? }`.

Id yang dipakai semua modul:
- kart standar `kancil badai ombak gerobak`; kart khusus toko `bajaj` (Bajaj Roket), `becak` (Becak Turbo)
- mod `mesin` (kecepatan dan tarikan), `ban` (belok); 3 tingkat
- paint `emas merah-putih hitam batik`
- hat `caping blangkon helm-balap topi-koki mahkota helm-hitam` (`helm-hitam` tidak dijual)
- outfit `batik jaket-balap rompi-bengkel hitam` (`hitam` tidak dijual)
- glasses `kacamata-hitam goggle`

## Tampilan 3D (`web/kart/cosmetics.js`, `karts-special.js`)
- `applyLook({ kart, driver }, look)` memasang paint, topi, baju, kacamata pada objek `Kart` dan `Driver` yang sudah jadi; aman dipanggil ulang (yang lama dilepas). `look = {}` = polos.
- `makeRacer(i, { id, kart, look })` dan `Stage` mengenali kart khusus. `Stage.setLook(look)` untuk pratinjau di garasi.

## Layar Adventure (`web/js/adventure/ui.js`, `adventure.css`)
`createAdventureUI(root, { onPlay(level), onClose(), onShop() })` →
- `showMap(progress)`: daftar bab dan level, bintang, koin, yang terkunci
- `showStory(lines, onDone)`: dialog satu per satu dengan potret `img/pick/<id>.webp`, bisa dilewati
- `showResult({ level, verdict, reward }, { onNext, onRetry, onMap })`
- `setHud(info | null)` untuk hasil `hudFor`
- `hide()`, `open` (boolean)

## Layar garasi dan toko (`web/js/adventure/shop-ui.js`, `shop.css`)
`createShopUI(root, { progress, preview({ driver, kart, look }), onClose })` → `{ show(), hide(), open }`. Tab Mobil, Modifikasi, Cat, Topi, Baju, Kacamata. Latar tembus supaya model 3D garasi di belakang tetap kelihatan.
