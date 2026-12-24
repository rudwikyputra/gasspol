# 0004: Multiplayer (Usulan, belum dibangun)

**Konteks.** Dua mode diminta: (1) satu layar di laptop atau TV dengan HP sebagai stik, (2) tiap pemain di perangkatnya sendiri dalam balapan yang sama.

**Usulan.** Satu lapisan jaringan untuk keduanya, host authoritative: satu perangkat menjalankan `sim.js`. Mode stik: HP mengirim input. Mode per perangkat: tamu mengirim input dan menerima posisi.

**Pilihan transport, belum diputuskan.**
- Server WebSocket kecil milik sendiri: siapa pun bisa gabung lewat QR tanpa akun; butuh hosting.
- Fitur `room` di halaman Claude: tanpa server, tapi semua perangkat harus login claude.ai dan punya akses ke halaman.
