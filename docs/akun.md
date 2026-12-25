# Menyalakan login

Selama tiga secret di bawah belum dipasang, tombol "Masuk pakai Google" tidak muncul dan game jalan seperti biasa.

## 1. Daftarkan aplikasi di Google (pemilik repo)
1. Buka Google Cloud Console, buat project, misalnya `gasspol`.
2. Google Auth Platform: isi nama aplikasi, email kontak, audience **External**, home page `https://rudwikyputra.github.io/gasspol/`, privacy policy `https://rudwikyputra.github.io/gasspol/privasi.html`.
3. Buat **OAuth client** jenis **Web application** dengan Authorized redirect URI:
   `https://gasspol-relay.wiky-01-oke.workers.dev/auth/callback`
4. Publish aplikasinya (status **In production**), supaya bukan cuma akun test yang bisa masuk.

## 2. Pasang secret di Cloudflare
Workers & Pages > `gasspol-relay` > Settings > Variables and Secrets, tambahkan tiga bertipe **Secret**:

| Nama | Isi |
|---|---|
| `GOOGLE_CLIENT_ID` | Client ID dari Google |
| `GOOGLE_CLIENT_SECRET` | Client secret dari Google |
| `SESSION_SECRET` | Teks acak panjang (minimal 32 karakter), bikin sendiri, jangan dipakai di tempat lain |

Jangan tulis nilainya di repo atau kirim lewat chat.

## Cek
Buka game, Menu, **Masuk pakai Google**. Setelah balik ke game harus muncul "Progres tersimpan di akun."
