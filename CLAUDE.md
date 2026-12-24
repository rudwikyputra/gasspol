# Gasspol

- Stack: ES modules tanpa build step, three.js r185 (disimpan di `web/lib/`). Lihat docs/adr/0001.
- Jalankan: `npm install` sekali, lalu `npm start`. Test: `npm test` (Node 22, tanpa browser).
- `server/` hanya meneruskan pesan dan menyajikan `web/`. Aturan balapan tetap di layar host (docs/adr/0004).
- `cloudflare/worker.js` memakai `server/rooms.js`; ubah aturan room di satu tempat. Jalur multiplayer: docs/adr/0005.
- `web/js/sim.js` = semua aturan balapan. Tidak boleh menyentuh DOM atau three.js (docs/adr/0002).
- Dua tampilan grafis, ringan dan penuh (docs/adr/0003). Setiap benda baru harus benar di keduanya.
- Lintasan baru: docs/lintasan.md.
- Nama dan istilah: CONTEXT.md. Aturan kode: docs/coding-standards.md.
- Tulis ke pemilik repo dalam bahasa Indonesia yang sederhana. Teks di layar game berbahasa Indonesia.
- Merge ke `main` selalu menunggu pemilik repo.
- Karakter, kart, dan lintasan harus orisinal. Jangan meniru karakter game lain.
