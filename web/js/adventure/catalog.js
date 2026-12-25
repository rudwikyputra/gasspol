// Everything Adventure can unlock or sell. `stars` = total stars needed, `price` = coins.
// An id is unique only within its slot ('batik' and 'hitam' are both a paint and an outfit).

const inSlot = (slot, items) => items.map((i) => ({ slot, stars: 0, ...i }));

export const CATALOG = {
  // `chapter`: joins for free when that chapter opens; `stars`: or at that star total; `price`: or bought with coins
  drivers: [
    { id: 'nara', name: 'Nara', stars: 0 },
    { id: 'guri', name: 'Guri', stars: 0, chapter: 'b2', price: 1200 },
    { id: 'bimo', name: 'Bimo', stars: 0, chapter: 'b3', price: 1200 },
    { id: 'kelip', name: 'Kelip', stars: 0, chapter: 'b4', price: 1200 },
    { id: 'rangga', name: 'Rangga', stars: 45, price: 1500 },
    { id: 'baut', name: 'Baut', stars: 75, price: 2000 },
    { id: 'uta', name: 'Uta', stars: 0, chapter: 'b6', price: 1500 },
    { id: 'komo', name: 'Komo', stars: 0, chapter: 'b7', price: 1800 },
  ],
  // tracks that have to be opened; every track not listed here is open to everyone
  tracks: [
    { id: 'hutan', name: 'Hutan Kalimantan', chapter: 'b6', price: 800 },
    { id: 'sumba', name: 'Savana Sumba', chapter: 'b7', price: 800 },
  ],
  karts: inSlot('kart', [
    { id: 'kancil', name: 'Kancil', price: 0, about: 'Mobil pertama kamu. Lincah dan gampang diajak belok.' },
    { id: 'ombak', name: 'Ombak', price: 400, stars: 8, about: 'Seimbang, enak dipakai di mana aja.' },
    { id: 'badai', name: 'Badai', price: 600, stars: 20, about: 'Paling kencang, tapi beloknya butuh nyali.' },
    { id: 'gerobak', name: 'Gerobak Turbo', price: 700, stars: 34, about: 'Tarikannya paling galak dari semua.' },
    { id: 'bajaj', name: 'Bajaj Roket', price: 1000, stars: 50, special: true, about: 'Belok seenaknya, cuma sopirnya yang tahu mau ke mana.' },
    { id: 'becak', name: 'Becak Turbo', price: 1300, stars: 70, special: true, about: 'Becak kok ngebut? Ya bisa dong.' },
    { id: 'angkot', name: 'Angkot Ngebut', price: 900, chapter: 'b6', about: 'Trayek rimba. Klaksonnya lebih kencang dari mesinnya.' },
    { id: 'pinisi', name: 'Pinisi', price: 1100, chapter: 'b7', about: 'Setengah kapal, setengah mobil, semuanya gaya.' },
  ]),
  // gains are totals at that level, not added on top of the level before
  mods: [
    { id: 'mesin', name: 'Mesin', about: 'Lari lebih kencang, tarikan lebih enteng.', levels: [
      { price: 100, top: 0.5, accel: 0.08 }, { price: 200, top: 1.0, accel: 0.16 }, { price: 400, top: 1.5, accel: 0.24 },
    ] },
    { id: 'ban', name: 'Ban', about: 'Lebih gigit, jadi belok lebih nurut.', levels: [
      { price: 80, turn: 0.06 }, { price: 160, turn: 0.12 }, { price: 300, turn: 0.18 },
    ] },
  ],
  paints: inSlot('paint', [
    { id: 'hitam', name: 'Hitam Doff', price: 150, stars: 4, about: 'Kalem tapi sangar.' },
    { id: 'merah-putih', name: 'Merah Putih', price: 200, stars: 12, about: 'Tujuhbelasan tiap hari.' },
    { id: 'batik', name: 'Batik', price: 300, stars: 28, about: 'Motif kawung, siap kondangan.' },
    { id: 'emas', name: 'Emas', price: 800, stars: 80, about: 'Silau, Bos!' },
  ]),
  hats: inSlot('hat', [
    { id: 'caping', name: 'Caping', price: 100, about: 'Adem, anti panas-panasan.' },
    { id: 'topi-koki', name: 'Topi Koki', price: 150, stars: 16, about: 'Yang masak siapa, yang balap siapa.' },
    { id: 'blangkon', name: 'Blangkon', price: 200, stars: 24, about: 'Alon-alon? Nggak dulu.' },
    { id: 'helm-balap', name: 'Helm Balap', price: 300, stars: 40, about: 'Biar kelihatan profesional.' },
    { id: 'mahkota', name: 'Mahkota', price: 700, stars: 90, about: 'Khusus raja jalanan.' },
  ]),
  outfits: inSlot('outfit', [
    { id: 'rompi-bengkel', name: 'Rompi Bengkel', price: 150, stars: 6, about: 'Seragam kebanggaan bengkel.' },
    { id: 'batik', name: 'Kemeja Batik', price: 250, stars: 30, about: 'Rapi, tetap gaspol.' },
    { id: 'jaket-balap', name: 'Jaket Balap', price: 350, stars: 55, about: 'Tahan angin, tahan gaya.' },
  ]),
  glasses: inSlot('glasses', [
    { id: 'kacamata-hitam', name: 'Kacamata Hitam', price: 120, stars: 2, about: 'Silau? Udah biasa.' },
    { id: 'goggle', name: 'Goggle', price: 180, stars: 18, about: 'Debu lewat, mata aman.' },
  ]),
};

/** Everything bought once with coins (or opened by a voucher): karts, looks, drivers, tracks. Mods are per kart and separate. */
export const GOODS = [
  ...CATALOG.karts, ...CATALOG.paints, ...CATALOG.hats, ...CATALOG.outfits, ...CATALOG.glasses,
  // for these, stars open them for free and are no condition for buying
  ...CATALOG.drivers.filter((d) => d.price).map(({ id, name, price }) => ({ slot: 'driver', id, name, price, stars: 0 })),
  ...CATALOG.tracks.map(({ id, name, price }) => ({ slot: 'track', id, name, price, stars: 0 })),
];
