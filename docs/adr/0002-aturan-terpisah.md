# 0002: Aturan balapan terpisah dari gambar

**Konteks.** Multiplayer akan menyusul. Perangkat lain perlu bisa mengendalikan sebuah racer.

**Keputusan.** `sim.js` hanya data: satu langkah tetap (1/60 detik) menerima satu input per racer (`steer, gas, brake, drift, turbo, item`). Keyboard, tombol sentuh, bot, dan nantinya pemain jarak jauh hanyalah sumber input. Posisi dicatat relatif lintasan (`s`, `x`, `psi`).

**Ditolak.** Fisika 3D penuh: lebih berat dan lebih sulit disamakan antar perangkat.

**Konsekuensi.** Aturan bisa dites di Node. Racer tidak bisa berbalik arah atau keluar lintasan, dan tidak ada lompatan.
