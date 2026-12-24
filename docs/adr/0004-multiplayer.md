# 0004: Multiplayer lewat server room kecil milik sendiri

Status: diterima (teman harus bisa gabung tanpa akun claude.ai).

**Konteks.** Dua mode diminta: (1) satu layar di laptop atau TV dengan HP sebagai stik, (2) tiap pemain di perangkatnya sendiri dalam balapan yang sama.

**Keputusan.**
- `server/server.js` (Node + `ws`) menyajikan folder `web/` dan meneruskan pesan WebSocket dalam room berkode 4 huruf.
- Host authoritative: layar yang membuka room menjalankan `sim.js`. Server tidak tahu aturan balapan.
- Mode stik (`web/stik.html`): HP hanya mengirim tombol. Layar dibagi per pemain, maksimal 4.
- Mode HP masing-masing (`?join=KODE`): tamu mengirim tombol, menebak kartnya sendiri, lalu dikoreksi oleh posisi dari host 20 kali per detik. Maksimal 6 orang termasuk host.

**Alternatif yang ditolak.**
- Fitur `room` di halaman Claude: tanpa server, tapi semua perangkat harus login claude.ai.
- WebRTC antar perangkat: tetap butuh server untuk saling menemukan, dan bisa gagal antar jaringan tanpa server relay.

**Konsekuensi.**
- Satu Wi-Fi: cukup `npm start` di laptop. Lewat internet butuh hosting; tempatnya belum diputuskan.
- Kalau layar host ditutup atau tabnya disembunyikan, balapan berhenti untuk semua orang.
- Tidak ada akun atau password: siapa pun yang tahu kode room bisa masuk. Server publik bisa dipenuhi room kosong oleh orang iseng (batas 100 room).
