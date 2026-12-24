# Gasspol

Game balap kart 3D di browser: lintasan gunung es malam hari, 6 pembalap, 4 kart, lawan bot atau bareng teman.

```bash
npm install     # sekali saja
npm start       # server game + multiplayer, buka http://localhost:8080
npm test        # aturan balapan dan server
```

Tidak ada build step. Isi folder `web/` adalah game-nya; main sendiri bisa dari hosting statis apa saja.

## Main bareng

1. Laptop dan semua HP di Wi-Fi yang sama, lalu `npm start` di laptop.
2. Buka game di laptop, tekan **Main bareng**.
3. Pilih **HP jadi stik** (balapan tampil di laptop) atau **HP masing-masing**, lalu scan QR-nya.
4. Tekan **Mulai balapan** di laptop.

Untuk main lewat internet, `server/server.js` perlu dipasang di server yang bisa diakses publik (lihat docs/adr/0004).

Dokumen: [CLAUDE.md](CLAUDE.md), [CONTEXT.md](CONTEXT.md), [docs/adr](docs/adr), [docs/coding-standards.md](docs/coding-standards.md).
