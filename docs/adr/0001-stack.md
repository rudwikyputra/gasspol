# 0001: Web, three.js, tanpa build

**Konteks.** Game harus bisa dibuka di laptop dan HP tanpa pasang apa-apa. Visualnya sudah dibuat dengan three.js.

**Keputusan.** ES modules biasa + three.js r185 yang disimpan di repo. Tidak ada build step, tidak ada framework.

**Ditolak.** Tauri (tidak membuat rendering lebih ringan), Godot atau Bevy (harus merakit ulang semua aset dan kode).

**Konsekuensi.** Bisa dihosting sebagai file statis. Performa bergantung pada WebGL di browser pemain.
