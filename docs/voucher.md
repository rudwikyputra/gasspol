# Kode voucher

Kode voucher membuka pembalap, mobil, dan map tanpa bayar koin. Kodenya **hanya** disimpan di Cloudflare, tidak di repo dan tidak di game, jadi tidak bisa dibaca orang lain.

Selama secret `VOUCHERS` belum dipasang, kolom "Kode voucher" di Menu tidak muncul.

## Pasang atau ganti kode
Cloudflare: Workers & Pages > `gasspol-relay` > Settings > Variables and Secrets > tambah **Secret** bernama `VOUCHERS`.

Isinya satu baris, tiap kode dipisah titik koma:

```
KODEPERTAMA=driver:uta,track:hutan; KODEKEDUA=semua
```

(Itu cuma contoh bentuk. Jangan pakai contohnya sebagai kode beneran.)

- Kode minimal 8 huruf atau angka (yang lebih pendek diabaikan). Huruf besar kecil, spasi, dan tanda minus tidak dibedakan.
- Bikin kode yang susah ditebak, misalnya 10 karakter acak. Satu jaringan internet cuma dapat 10 kali coba tiap 10 menit.
- Satu kode bisa dipakai siapa saja, berkali-kali. Untuk mematikan, hapus dari secret.

## Isi yang bisa dibuka
| Tulis | Membuka |
|---|---|
| `driver:guri` `driver:bimo` `driver:kelip` `driver:rangga` `driver:baut` `driver:uta` `driver:komo` | pembalap |
| `kart:ombak` `kart:badai` `kart:gerobak` `kart:bajaj` `kart:becak` `kart:angkot` `kart:pinisi` | mobil |
| `track:hutan` `track:sumba` | map |
| `semua` | semua pembalap, mobil, dan map |

Voucher tidak membuka level cerita, koin, atau cat dan baju.

## Catatan
Progres game disimpan di HP pemain, jadi orang yang paham browser tetap bisa mengutak-atik progresnya sendiri. Voucher hanya menjaga kodenya tetap rahasia.
