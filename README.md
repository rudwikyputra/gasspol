# Gasspol

Game balap kart 3D di browser: tujuh lintasan (Puncak Beku, Teluk Layang, Lereng Merapi, Sawah Terasering, Jakarta Malam, Hutan Kalimantan, Savana Sumba), 8 pembalap, 6 kart, lawan bot atau bareng teman.

```bash
npm install     # sekali saja
npm start       # server game + multiplayer, buka http://localhost:8080
npm test        # aturan balapan dan server
```

Tidak ada build step. Isi folder `web/` adalah game-nya; main sendiri bisa dari hosting statis apa saja.

## Petualangan "Busi Emas"

Mode cerita main sendiri: 5 bab, 40 level (balapan, lawan waktu, kumpulin koin, duel, dan babak bonus). Tiap level dapat bintang (buka kunci) dan koin (belanja di Toko: mobil, modifikasi, cat, topi, baju, kacamata). Progres disimpan di browser itu. Spec: [docs/adventure.md](docs/adventure.md).

## Akun (opsional)

Main sebagai tamu tetap penuh. Masuk pakai Google (lewat Menu) menyimpan progres supaya bisa lanjut di perangkat lain. Tombolnya baru muncul setelah secret dipasang: [docs/akun.md](docs/akun.md). Data yang disimpan: [web/privasi.html](web/privasi.html).

## Main bareng

1. Laptop dan semua HP di Wi-Fi yang sama, lalu `npm start` di laptop.
2. Buka game di laptop, tekan **Main bareng**.
3. Pilih **HP jadi stik** (balapan tampil di laptop) atau **HP masing-masing**, lalu scan QR-nya.
4. Tekan **Mulai balapan** di laptop.

## GitHub Pages

Setiap merge ke `main` memasang folder `web/` ke GitHub Pages (Settings > Pages > Source: GitHub Actions). Di sana multiplayer jalan lewat WebRTC.

Relay Cloudflare (opsional, plan gratis):

1. `cd cloudflare && npx wrangler deploy` (diminta login Cloudflare di browser).
2. Salin alamat `https://gasspol-relay.NAMA.workers.dev` yang muncul ke `web/js/config.js` sebagai `wss://...`.
3. Commit dan merge.

Kalau alamat halamannya bukan `https://rudwikyputra.github.io`, ubah `ALLOWED_ORIGINS` di `cloudflare/wrangler.toml`. Lihat docs/adr/0005.

Dokumen: [CLAUDE.md](CLAUDE.md), [CONTEXT.md](CONTEXT.md), [docs/adr](docs/adr), [docs/coding-standards.md](docs/coding-standards.md).
