# Aturan kode

- ES modules biasa, tanpa build dan tanpa dependensi saat jalan selain three.js di `web/lib/`.
- Aturan balapan hanya di `sim.js`, dengan test di `test/`. Acak hanya lewat `race.rnd`, supaya balapan bisa diulang persis.
- Semua teks di layar berbahasa Indonesia.
- Jangan memuat apa pun dari luar kecuali font Google.
- Perubahan grafis diukur (ms per frame, draw calls) sebelum dan sesudah.
