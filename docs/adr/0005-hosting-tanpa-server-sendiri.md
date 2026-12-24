# 0005: GitHub Pages, relay Cloudflare, cadangan WebRTC

Status: diterima.

**Konteks.** Game mau ditaruh di GitHub Pages, termasuk multiplayer. Pages cuma menyajikan file, tidak bisa menjalankan `server/server.js` (ADR 0004). Harus tetap gratis.

**Keputusan.** Saat room dibuat atau dimasuki, `web/js/net.js` memilih jalur:
1. Server sendiri, kalau game dibuka dari `npm start`.
2. Relay di Cloudflare (`cloudflare/worker.js`, satu Durable Object per kode room), kalau alamatnya diisi di `web/js/config.js`.
3. Kalau relay tidak menjawab (mati atau kuota gratis habis): langsung antar perangkat dengan WebRTC (`web/js/peer.js`), dikenalkan oleh server publik PeerJS.

Jalur tidak berpindah di tengah balapan. Link undangan diberi `via=p2p` kalau room-nya langsung. HP yang mengetik kode mencoba relay dulu, lalu WebRTC.

**Alternatif yang ditolak.**
- WebRTC saja: di sebagian jaringan (kantor, seluler) sambungan langsung bisa gagal.
- Relay saja: berhenti total kalau kuota habis.

**Konsekuensi.**
- Kuota gratis Durable Objects: 100.000 request per hari, 20 pesan masuk dihitung 1 request (dicek di dokumen Cloudflare, Des 2026). Perkiraan: beberapa jam main ramai per hari. Room yang diam 15 menit ditutup.
- Relay hanya menerima halaman dari `ALLOWED_ORIGINS`. Program di luar browser masih bisa meniru, jadi kuota bisa dihabiskan orang iseng.
- Jalur WebRTC bergantung pada server PeerJS milik orang lain tanpa jaminan, dan alamat IP pemain terlihat oleh server itu dan pemain lain.
