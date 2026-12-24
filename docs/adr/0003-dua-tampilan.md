# 0003: Tampilan ringan dan penuh

**Konteks.** Scene penuh (shader prosedural, bloom, bayangan, pantulan) terlalu berat untuk sebagian laptop.

**Keputusan.** Geometri sama, dua cara menggambar. Ringan (`lite.js`): cahaya dipanggang ke warna vertex, bayangan bulat palsu, langit difoto sekali, tanpa post-processing. Penuh: tampilan asli. Level 0-3 ringan (beda resolusi), 4-5 penuh; mode Otomatis mengukur waktu frame.

**Ditolak.** Memodelkan ulang semuanya jadi low-poly: mengubah tampilan yang sudah disetujui, padahal beban terbesar ada di efek per piksel.

**Konsekuensi.** Benda baru harus benar di dua tampilan.
