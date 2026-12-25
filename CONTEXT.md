# Istilah

Satu konsep, satu nama, di layar, kode, dan obrolan.

| Istilah | Di kode | Arti |
|---|---|---|
| Pembalap | `driver`, `DRIVERS` | Karakter yang menyetir: Nara, Bimo, Kelip, Rangga, Baut, Guri, Komo, Uta |
| Kart | `kart`, `KARTS` | Kancil, Badai, Ombak, Gerobak Turbo; beda kecepatan, tarikan, belok |
| Racer | `racer` | Satu peserta balapan: pembalap + kart + posisi |
| Balapan | `race` | 3 lap, 6 racer |
| Bot | `bot` | Racer yang disetir komputer |
| Drift | `drift` | Geser di tikungan sambil mengisi bar |
| Turbo | `turbo` | Tombol boost di kode; juga nama salah satu item |
| Boost | `boost` | Sisa waktu kecepatan tambahan, dari tombol Boost, start, item, atau jalur biru |
| Bar boost | `power`, `BOOST` | Terisi selama drift; kalau penuh bisa tekan Boost |
| Lintasan | `track`, `TRACKS` | Sirkuit yang dibalapin: Puncak Beku, dan yang ditambah di `web/js/tracks/` |
| Peti | `boxes` | Kotak es di jalan yang memberi item |
| Item | `item` | `turbo`, `bola` (bola salju; kelapa di Teluk Layang), `ranjau` (ranjau es; bulu babi di Teluk Layang) |
| Tampilan ringan / penuh | `lite` / full | Dua cara menggambar lintasan yang sama |
| Layar | `host` | Perangkat yang membuka room dan menjalankan balapan di mode multiplayer |
| Stik | `stik`, `web/stik.html` | HP yang hanya mengirim tombol ke layar |
| HP masing-masing | `each`, `guest` | Mode saat tiap pemain melihat balapan di perangkatnya sendiri |
| Room | `rooms`, kode 4 huruf | Ruangan tempat layar dan HP tersambung |
| Jalur | `route` | Cara tersambung: `server` (npm start), `relay` (Cloudflare), `p2p` (WebRTC) |
| Petualangan | `adventure`, `web/js/adventure/` | Mode cerita "Busi Emas", main sendiri |
| Bab | `chapter`, `CHAPTERS` | 5 bagian cerita, masing-masing dengan pembalap dan kart sendiri |
| Level | `level`, `LEVELS` | Satu tantangan di dalam bab (40 semuanya) |
| Duel | `kind: 'duel'` | Balapan 1 lawan 1 di ujung bab |
| Babak bonus | `lava`, `bakso`, `chase` | Kabur dari lahar, antar bakso, kejar pencuri |
| Bintang | `stars` | Nilai 1 sampai 3 per level; membuka kunci, tidak pernah berkurang |
| Koin | `coins` | Uang di dalam game untuk belanja di Toko; bukan uang asli |
| Toko | `shop`, `CATALOG` | Beli mobil, modifikasi, cat, topi, baju, kacamata |
| Tamu | `tamu` | Main tanpa akun; progres cuma di perangkat |
| Akun | `Account`, `akun` | Opsional, masuk pakai Google; menyimpan salinan progres Petualangan (docs/adr/0006) |
| Kode voucher | `voucher`, `VOUCHERS` | Kode dari pemilik game untuk membuka pembalap, mobil, atau map (docs/voucher.md) |
