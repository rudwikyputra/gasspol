// The Adventure mode's story and levels: seven chapters, 52 levels. Data only, no DOM. The contract and
// what every goal means are in docs/adventure.md. Say a character's name or "dia", never a gender.
//
// The thread that ties it together (keep it straight when editing):
// - Mbah Karbu's workshop owes rent. The letter that closes it carries a small stamp of a helmet.
// - One entry per workshop: the driver may change on the way, but the final belongs to the name on the form (Nara).
// - Voices: Nara, Guri, Kelip, Rangga and Si Helm Hitam say gue/lo; Bimo and Baut say aku/kamu.
// - Kancil breaks at the end of b1 and is back in b5, so nobody drives a Kancil in b2, b3 and b4.
// - The saboteur leaves a black nut behind ("mur hitam") from b3 on. Rangga looks guilty until b5-5.
// - Season 2 (b6, b7): the stolen spark plug goes to Kalimantan with Uta, then to the harbour with Komo.
//   Uta says aku/kamu, Komo says gue/lo. A new chapter only needs a `track` id from tracks/index.js.

const say = (who) => (text) => ({ who, text });
const N = say('narator'), nara = say('nara'), guri = say('guri'), bimo = say('bimo'), kelip = say('kelip');
const rangga = say('rangga'), baut = say('baut'), helm = say('helmhitam'), komo = say('komo'), uta = say('uta');

// ---- who else is on the road
const RANGGA = { id: 'rangga', kart: 'badai', look: { paint: 'emas' } }; // the champion's gold car
const HELM = { id: 'baut', kart: 'badai', look: { hat: 'helm-hitam', outfit: 'hitam', paint: 'hitam' }, name: 'Si Helm Hitam' };
const NARA = { id: 'nara', kart: 'ombak' }; // a borrowed car while Kancil is in pieces
const GURI = { id: 'guri', kart: 'ombak' }, BIMO = { id: 'bimo', kart: 'badai' }, KELIP = { id: 'kelip', kart: 'gerobak' }, BAUT = { id: 'baut', kart: 'gerobak' };
const UTA = { id: 'uta', kart: 'angkot' };

// fills in what every level of a chapter shares; time trials and bonuses never have item boxes
const NO_ITEMS = ['time', 'lava', 'bakso', 'chase'], BONUS = ['lava', 'bakso', 'chase'];
const chapter = ({ levels, ...c }) => ({
  ...c,
  levels: levels.map(({ story, win, ...l }, i) => ({
    id: `${c.id}-${i + 1}`, chapter: c.id, track: c.track, driver: c.driver, kart: c.kart, laps: 2, difficulty: 'normal',
    items: !NO_ITEMS.includes(l.kind), goal: {}, ...(BONUS.includes(l.kind) && { bonus: true }), ...l,
    rivals: (l.rivals || []).map((r) => ({ ...r, ...(r.look && { look: { ...r.look } }) })), story, win,
  })),
});

export const CHAPTERS = [
  // ================================================================== 1. Nara, the letter
  chapter({
    id: 'b1', no: 1, title: 'Surat di Bawah Pintu', driver: 'nara', kart: 'kancil', track: 'sawah',
    intro: [
      N('Pagi di kampung sawah. Bengkel Mbah Karbu baru buka, kopinya aja belum diaduk.'),
      baut('Nara, ada surat di bawah pintu. Aku scan dulu. Hasilnya: gawat. Nasi juga gosong.'),
      nara('"Tunggakan sewa tiga tahun. Lunas akhir musim, atau bengkel ditutup." Lah, Mbah gak pernah cerita!'),
      N('Di pojok surat ada cap kecil bergambar helm. Gak ada nama pengirimnya.'),
      baut('Hadiah Piala Busi Emas cukup buat bayar semuanya. Peluang kita dua persen. Tadi pagi masih satu.'),
      nara('Berarti lagi naik dong. Keluarin Kancil, kita daftar!'),
    ],
    levels: [
      { title: 'Arisan Gas', kind: 'race', goal: { place: 3 }, rivals: [BIMO, GURI, BAUT], items: false, difficulty: 'santai',
        story: [baut('Daftar piala butuh ongkos. Kebetulan arisan kampung hari ini dikocoknya pakai balapan.'), nara('Hadiahnya sekarung beras? Tiga besar kebagian? Gas, nanti kita jual ke warung.')],
        win: [nara('Berasnya dapet! Baut, jangan dilirik terus. Ini buat dijual, bukan buat lo masak.')] },
      { title: 'Celengan Ayam Bocor', kind: 'coins', goal: { coins: 12 }, difficulty: 'santai',
        story: [baut('Mbah Karbu nyumbang celengan ayamnya. Sayang, ayamnya bolong di bagian yang gak sopan.'), nara('Jadi koinnya kececer sepanjang jalan sawah? Ya udah, gue pungutin sambil ngebut.')],
        win: [baut('Dua belas koin lebih. Ayamnya aku tambal pakai plester. Dia kelihatan lega.')] },
      { title: 'Nasi Bungkus Jam Dua Belas', kind: 'time', goal: { pace: 0.9 }, difficulty: 'santai',
        story: [N('Ongkos daftar masih kurang dikit. Warung sebelah butuh kurir buat makan siang orang panen.'), baut('Telat dikit, lauknya dimakan bebek. Aku punya data tentang bebek itu. Datanya serem.')],
        win: [nara('Masih anget semua! Upahnya pas buat formulir, bonusnya bakwan satu.')] },
      { title: 'Seleksi Kampung', kind: 'race', goal: { place: 3 }, rivals: [RANGGA, BIMO, GURI, KELIP, BAUT], laps: 3, difficulty: 'santai',
        story: [N('Hari seleksi. Tiga besar boleh ikut Piala Busi Emas. Satu kampung nonton dari pematang.'), rangga('Gue juara bertahan, gak perlu seleksi. Cuma mau manasin mesin sambil manasin lo.')],
        win: [N('Nama Bengkel Mbah Karbu resmi masuk daftar. Hansip nangis paling kenceng.')] },
      { title: 'Duel Formulir', kind: 'duel', goal: { place: 1 }, rivals: [RANGGA], difficulty: 'santai',
        story: [rangga('Lolos seleksi doang belum pantes satu lintasan sama gue. Duel. Kalah, formulir lo gue sobek.'), nara('Kalau gue menang?'), rangga('Gak bakal. Tapi oke, gue bakal inget nama lo. Itu jarang banget, lho.')],
        win: [rangga('Hmph. Nara, ya? Oke, kecatet. Awas, kecipratan lumpur dikit aja jaket gue, kita tanding ulang.')] },
    ],
    outro: [
      N('Baru lewat garis finis, Kancil bunyi "krek", lalu "duar", lalu diem.'),
      baut('Diagnosa: gir rontok, piston bengkok, karburator pindah ke pohon pisang.'),
      nara('Formulirnya aman, mobilnya yang sobek. Kita butuh suku cadang, dan toko di sini gak punya.'),
      guri('Di Teluk Layang ada! Yang tadi lo salip di tikungan itu gue. Santai, gue gak dendam.'),
      guri('Lo bongkar mesinnya, gue yang berburu barangnya. Lengan gue delapan, sekali belanja beres.'),
    ],
  }),

  // ================================================================== 2. Guri, the parts hunt
  chapter({
    id: 'b2', no: 2, title: 'Berburu di Pesisir', driver: 'guri', kart: 'ombak', track: 'teluk',
    intro: [
      N('Teluk Layang, sore yang cerah. Guri turun dari Ombak bawa daftar belanja sepanjang tiga lengan.'),
      guri('Gir, rantai, karburator, paking, piston. Sama sambal, tapi itu buat gue.'),
      baut('Tambahan info: Rangga juga ada di pesisir. Katanya liburan. Liburannya sambil borong suku cadang.'),
      guri('Dia punya duit. Gue punya delapan lengan dan kenal semua pedagang. Adil lah.'),
    ],
    levels: [
      { title: 'Sebelum Air Pasang', kind: 'time', goal: { pace: 0.91 }, laps: 3, difficulty: 'santai',
        story: [guri('Lapak gir bekas ada di ujung pantai. Begitu air pasang, lapaknya ikut hanyut sama yang jual.'), baut('Pasangnya sebentar lagi. Yang jual udah pakai pelampung bebek.')],
        win: [guri('Gir dapet! Airnya udah semata kaki. Untung kaki gue... lengan juga, sih, sebenernya.')] },
      { title: 'Rantai Juragan Ikan', kind: 'race', goal: { place: 3 }, rivals: [RANGGA, KELIP, BIMO], laps: 3, difficulty: 'santai',
        story: [N('Juragan ikan punya rantai yang pas buat Kancil, tapi gak mau dibayar pakai uang.'), guri('Maunya dihibur. Tiga besar balapan nelayan boleh milih barang di gudangnya.')],
        win: [guri('Rantai aman. Baunya cumi, tapi kuat. Gue gak mau mikirin kenapa bisa bau cumi.')] },
      { title: 'Koin Kapal Karam', kind: 'coins', goal: { coins: 16 }, rivals: [RANGGA, KELIP], laps: 3, difficulty: 'santai',
        story: [N('Semalam ombak gede. Koin dari kapal karam terdampar sampai ke jalan.'), guri('Karburator mahal, kita perlu modal. Yang penting cepet, orang lain juga udah pada nunduk.')],
        win: [guri('Dompet gue basah tapi tebel. Rangga cuma dapet kerang. Kerangnya juga gak kelihatan seneng.')] },
      { title: 'Pasar Malam Kesiangan', kind: 'race', goal: { place: 3 }, rivals: [RANGGA, NARA, KELIP, BIMO, BAUT], track: 'sawah',
        story: [baut('Pedagang karburator lagi mudik ke kampung sawah. Dia buka lapak di balapan pasar malam.'), guri('Barangnya cuma dijual ke tiga besar? Strategi dagang yang aneh. Gue suka.'), nara('Gue ikut pakai mobil pinjeman, biar yang ngincer karburatornya rame!')],
        win: [guri('Karburator kebeli, dapet bonus arum manis delapan tusuk. Hidup ini indah.')] },
      { title: 'Paking Getah Karet', kind: 'time', goal: { pace: 0.94 }, laps: 2,
        story: [guri('Paking mesinnya gue cetak dari getah. Harus nyampe dermaga sebelum kering, atau jadi sandal.'), baut('Koreksi: jadi sandal sebelah. Lebih gak berguna lagi.')],
        win: [guri('Masih lentur! Kapal paket langsung berangkat ke bengkel. Tinggal piston, terus beres.')] },
      { title: 'Regata Darat', kind: 'race', goal: { place: 3 }, rivals: [RANGGA, NARA, KELIP, BIMO, BAUT], laps: 3,
        story: [N('Piston terakhir di pesisir jadi hadiah utama Regata Darat. Tiga besar dapat undian.'), guri('Regata tapi di darat. Panitianya mabuk laut, jadi lombanya dipindahin.')],
        win: [N('Guri naik podium dan menang undian! Tapi kotak hadiahnya kosong. Pistonnya udah dibeli Rangga tadi pagi.')] },
      { title: 'Piston Terakhir', kind: 'duel', goal: { place: 1 }, rivals: [RANGGA], laps: 3,
        story: [guri('Rangga, itu piston buat Kancil. Mobil lo aja gak muat. Lo pakai buat apa?'), rangga('Tatakan gelas. Mau? Menang dulu. Kalau kalah, lo cuci mobil gue. Pakai semua lengan.')],
        win: [rangga('Ambil. Tatakan gelasnya juga udah jelek. Dan jangan bilang siapa-siapa gue bilang lo cepet.')] },
    ],
    outro: [
      N('Semua suku cadang nyampe di bengkel. Nara bongkar mesin Kancil, terus mendadak diem.'),
      nara('Blok mesinnya retak. Percuma pasang yang baru kalau rumahnya bocor.'),
      baut('Yang bisa nempa blok baru cuma satu: tungku di Lereng Merapi. Jalannya batu semua.'),
      guri('Ombak ceper, sekali kena batu langsung jadi perahu lagi. Kita butuh yang badannya tebel.'),
      bimo('Permisi. Itu tungku keluargaku. Aku tempa, aku anter. Badai kuat, kok. Asal jangan ada yang nyenggol.'),
    ],
  }),

  // ================================================================== 3. Bimo, the delivery
  chapter({
    id: 'b3', no: 3, title: 'Kiriman dari Merapi', driver: 'bimo', kart: 'badai', track: 'merapi',
    intro: [
      N('Lereng Merapi menjelang malam. Tungku nyala, langit merah, Bimo minum teh.'),
      bimo('Rencananya simpel. Tempa blok mesin, masukin peti, anter ke bengkel. Pelan-pelan aja.'),
      baut('Gak bisa pelan. Babak dua piala minggu ini. Terus, Rangga kelihatan parkir di bawah.'),
      bimo('Rangga lagi, Rangga lagi. Ya udah, aku habisin teh dulu.'),
    ],
    levels: [
      { title: 'Antrean Tungku', kind: 'race', goal: { place: 3 }, rivals: [RANGGA, KELIP, GURI],
        story: [N('Semua orang mau pakai tungku hari ini. Biar adil, nomor antrean ditentuin lewat balapan.'), bimo('Padahal tungku keluarga sendiri. Tapi aturan ya aturan. Tiga besar kebagian malam ini.')],
        win: [bimo('Dapet giliran. Aku sempet disenggol dua kali, tapi aku sabar. Hampir.')] },
      { title: 'Masih Merah Membara', kind: 'time', goal: { pace: 0.94 },
        story: [bimo('Blok mesinnya jadi. Sekarang harus dicelup ke kolam pendingin selagi merah.'), baut('Kolamnya di sisi lain gunung. Siapa sih yang naruh kolam di situ?'), bimo('Simbahku. Katanya biar cucunya olahraga.')],
        win: [N('Cesss! Blok mesin Kancil matang sempurna. Bimo langsung nyeduh teh pakai uapnya.')] },
      { title: 'Kantong Upah Bolong', kind: 'coins', goal: { coins: 18 }, rivals: [GURI, RANGGA],
        story: [bimo('Upah tukang tempa kececer di jalan. Aneh, kantongnya baru. Aku jahit sendiri.'), baut('Itu bukan sobek. Itu digunting, rapi banget. Terus ada mur hitam nyangkut di jahitannya.')],
        win: [bimo('Upah tukang lengkap lagi. Mur hitamnya aku simpen. Perasaanku gak enak.')] },
      { title: 'Lari dari Lahar', kind: 'lava',
        story: [N('Rambu jalan turun ternyata diputar orang. Bimo dan petinya malah nyasar naik ke arah kawah.'), baut('Gunungnya batuk. Itu lahar beneran. Tolong jangan berhenti buat minum teh.'), bimo('Oke. Kali ini gak pelan-pelan.')],
        win: [bimo('Petinya aman. Bemperku agak mateng. Siapa pun yang muter rambu itu, kita perlu ngobrol.')] },
      { title: 'Numpang Lewat Karnaval', kind: 'race', goal: { place: 3 }, rivals: [RANGGA, NARA, GURI, KELIP, BAUT], track: 'sawah',
        story: [N('Jalan ke bengkel ditutup karnaval panen. Yang boleh lewat cuma peserta balap karnaval.'), nara('Bimo! Finis tiga besar, nanti gerbangnya dibuka buat rombongan juara!')],
        win: [bimo('Gerbang kebuka, dikalungin padi pula. Tapi kenapa jembatan ke bengkel mendadak ditutup?')] },
      { title: 'Kapal Terakhir', kind: 'time', goal: { pace: 0.96 }, track: 'teluk', laps: 3,
        story: [baut('Jembatan ditutup soalnya semua murnya hilang. Yang tersisa cuma satu. Warnanya hitam.'), guri('Muter lewat pesisir aja. Kapal terakhir berangkat sebentar lagi, gue tahanin pakai empat lengan!')],
        win: [guri('Naik, naik! Petinya di sebelah sini. Eh, petinya kok jadi lebih berat, ya?')] },
      { title: 'Isinya Batu Kali', kind: 'race', goal: { place: 1 }, rivals: [RANGGA, NARA, GURI, KELIP, BAUT], laps: 3,
        story: [N('Di bengkel, peti dibuka. Isinya batu kali. Ada yang nuker petinya sebelum turun gunung.'), baut('Peti asli ketemu di gudang Merapi. Dianggep barang gak bertuan, jadi hadiah lomba gudang.'), bimo('Hadiah juara satu. Oke. Tehnya nanti aja.')],
        win: [N('Bimo menang. Begitu petinya dibalik, ada label gede bertuliskan "Punya Rangga".')] },
      { title: 'Label di Peti', kind: 'duel', goal: { place: 1 }, rivals: [RANGGA], laps: 3,
        story: [bimo('Kamu yang nuker petinya, ya?'), rangga('Enak aja! Tapi kalau ada nama gue, ya berarti punya gue. Mau? Rebut di lintasan.'), bimo('Aku orangnya sabar. Tapi barusan kamu nyenggol.')],
        win: [rangga('Bawa sana. Tapi denger, label itu bukan gue yang nulis. Tulisan gue jauh lebih bagus.')] },
    ],
    outro: [
      N('Blok mesin akhirnya nyampe. Nara mulai ngerakit Kancil. Di meja ada dua mur hitam.'),
      nara('Kantong digunting, rambu diputar, peti dituker. Ini bukan sial. Ada yang sengaja.'),
      baut('Kancil butuh berhari-hari. Babak dua mulai besok malam di Puncak Beku. Bimo?'),
      bimo('Badai tadi kepanasan, kalau kena salju langsung mogok. Aku juga. Aku tidur dulu, ya.'),
      kelip('Gue gak tidur! Gue emang jarang tidur! Gerobak bakso gue kompornya nyala terus, gak bakal beku!'),
      baut('Aturan piala: satu bengkel, pembalapnya boleh ganti. Kelip, ini kunci... oh, dia udah berangkat.'),
    ],
  }),

  // ================================================================== 4. Kelip, the night tour
  chapter({
    id: 'b4', no: 4, title: 'Tur Malam Kelip', driver: 'kelip', kart: 'gerobak', track: 'beku',
    intro: [
      N('Puncak Beku, tengah malam. Babak dua Piala Busi Emas: tur beberapa etape, semuanya malam.'),
      kelip('Dingin, gelap, sepi. Sempurna! Ada yang mau bakso? Gak ada? Nanti gue tanya lagi.'),
      baut('Aku pantau dari radio. Tugasmu dua: kumpulin poin buat ke final, sama buka mata.'),
      kelip('Buka mata itu keahlian gue. Lihat deh ukurannya.'),
    ],
    levels: [
      { title: 'Lampu Hijau di Salju', kind: 'race', goal: { place: 3 }, rivals: [RANGGA, NARA, GURI, BIMO, BAUT],
        story: [N('Etape pembuka. Tiga besar dapet poin. Semua peserta menggigil, kecuali yang bawa kompor.'), rangga('Kalian kirim tukang bakso? Ini piala, bukan pos ronda.')],
        win: [kelip('Poin pertama! Rangga, paruh lo ada esnya. Mau kuah anget? Dua mangkok gratis satu.')] },
      { title: 'Genset Ngambek', kind: 'time', goal: { pace: 0.96 },
        story: [baut('Lampu lintasan mati satu-satu. Kabel genset dicabut orang, solarnya tinggal dikit.'), kelip('Gue bisa lihat dalam gelap, yang lain nggak. Gue anter jerikennya sekarang!')],
        win: [kelip('Terang lagi! Oh ya, di samping genset ada mur hitam. Udah gue kantongin.')] },
      { title: 'Ban Kempes Berjamaah', kind: 'coins', goal: { coins: 20 }, rivals: [GURI, BIMO, BAUT], laps: 3,
        story: [N('Pagi-pagi buta, ban semua peserta kempes. Semua, kecuali punya Rangga.'), kelip('Sponsor nyebar koin di lintasan buat beli ban baru. Ayo pungut bareng, hasilnya kita bagi!')],
        win: [guri('Ban baru buat semua! Kenapa punya Rangga gak dikempesin? Hmm. Hmm delapan kali.')] },
      { title: 'Etape Sawah Subuh', kind: 'race', goal: { place: 3 }, rivals: [RANGGA, NARA, GURI, BIMO, BAUT], track: 'sawah', laps: 3,
        story: [N('Tur turun ke kampung sawah. Warga nonton sambil sarungan.'), nara('Kelip, hati-hati! Gue lihat orang asing keluar dari garasi peserta. Mukanya ketutup.')],
        win: [N('Kelip aman di tiga besar. Tapi rem Bimo blong, dan dia nyebur ke sawah. Pelan-pelan, sih.')] },
      { title: 'Bakso Penyelidikan', kind: 'bakso', goal: { soup: 30 },
        story: [kelip('Balik ke puncak! Peserta lagi kumpul di pos atas. Gue anter bakso sambil nanya-nanya.'), baut('Orang kedinginan yang dikasih kuah biasanya jujur. Makanya kuahnya jangan sampai tumpah.')],
        win: [kelip('Semua cerita hal yang sama: sebelum mobil rusak, ada orang pakai helm hitam. Gak pernah dibuka.')] },
      { title: 'Kampas Rem Buat Bimo', kind: 'time', goal: { pace: 0.98 }, track: 'merapi',
        story: [bimo('Etape Merapi mulai sebentar lagi, remku masih blong. Aku bisa berhenti pakai pohon, sih.'), kelip('Jangan pakai pohon! Kampas remnya gue bawa! Lo duduk aja di atas mobilnya!')],
        win: [bimo('Remnya pakem lagi. Makasih. Di dalem yang lama ada mur hitam, persis kayak yang kemarin.')] },
      { title: 'Balapan Tanpa Peti', kind: 'race', goal: { place: 1 }, rivals: [RANGGA, GURI, NARA], track: 'teluk', laps: 3, items: false,
        story: [N('Di Teluk Layang, isi peti item ditukar petasan. Panitia nyabut semua petinya.'), kelip('Berarti murni ngebut. Kompor gede, api gede! Kali ini harus juara satu biar poinnya cukup!')],
        win: [rangga('Gue kalah. Lagi. Dan mobil gue dari tadi narik ke kiri terus. Aneh. Ah, udah, lupain.')] },
      { title: 'Jejak Koin Hitam', kind: 'coins', goal: { coins: 23 }, rivals: [NARA, BIMO], laps: 3, difficulty: 'ngebut',
        story: [kelip('Jam tiga pagi gue lihat dia! Helm hitam, lari dari garasi! Tasnya nyangkut pagar, terus sobek!'), baut('Koinnya kececer dan jadi jejak. Ikutin, kumpulin. Nara sama Bimo nyisir dari sisi lain.')],
        win: [kelip('Jejaknya berhenti di garis start. Di papan peserta ada nama baru: nomor nol.')] },
      { title: 'Peserta Nomor Nol', kind: 'race', goal: { place: 1 }, rivals: [HELM, RANGGA, NARA, GURI, BIMO], laps: 3, difficulty: 'ngebut',
        story: [N('Etape terakhir tur malam. Juaranya ngunci tiket final buat bengkelnya.'), baut('Aku tetep di radio. Nomor nol gak punya nama, gak punya bengkel, dan gak bales waktu disapa.'), helm('...')],
        win: [kelip('Tiket final dapet! Eh, si nomor nol masih di lintasan. Dia nungguin gue.')] },
      { title: 'Buka Helmnya!', kind: 'duel', goal: { place: 1 }, rivals: [HELM], laps: 3, difficulty: 'ngebut',
        story: [helm('Tukang bakso. Mata lo kelewat banyak lihat.'), kelip('Emang segini ukurannya! Kita duel. Kalau gue menang, helmnya dibuka!'), helm('Kalau gue menang, bengkel itu biar tutup.')],
        win: [helm('Cepet juga. Tapi janji itu cuma berlaku buat orang yang kelihatan mukanya.')] },
    ],
    outro: [
      N('Lampu lintasan mati sedetik. Begitu nyala lagi, nomor nol udah hilang ditelan salju.'),
      kelip('Curang! Tapi dia ngejatuhin ini. Stiker tua. Tulisannya... "Bengkel Mbah Karbu"?!'),
      nara('Stiker model itu udah gak dicetak dari sebelum gue lahir. Kok dia bisa punya?'),
      baut('Nanti kita pikirin. Kabar baik: Kancil selesai. Kabar lain: final wajib disetir nama di formulir.'),
      nara('Berarti gue. Kelip, lo udah kerja keras. Tidur, gih.'),
      kelip('Tidur itu apa? Ayo ke Jakarta!'),
    ],
  }),

  // ================================================================== 5. Nara, the final
  chapter({
    id: 'b5', no: 5, title: 'Final di Jakarta', driver: 'nara', kart: 'kancil', track: 'jakarta',
    intro: [
      N('Jakarta, malam. Lampu di mana-mana, klakson di mana-mana, tukang nasi goreng di mana-mana.'),
      nara('Dengerin mesin Kancil. Gir dari Guri, blok dari Bimo, tiket dari Kelip. Ini mobil kita semua.'),
      baut('Kotak bukti udah aku siapin: semua mur hitam, plus stikernya. Tersangka utama: Rangga.'),
      nara('Dia nyebelin, iya. Tapi nyabot orang? Gue pengin lihat sendiri dulu.'),
    ],
    levels: [
      { title: 'Daftar Ulang Tengah Malam', kind: 'time', goal: { pace: 0.98 },
        story: [baut('Loket daftar ulang tutup jam dua belas. Sekarang jam dua belas kurang dikit banget.'), nara('Jakarta malem-malem masih macet juga? Oke, Kancil, tunjukin jantung baru lo.')],
        win: [nara('Sempet! Petugas loketnya udah pakai piyama, tapi masih mau nyetempel.')] },
      { title: 'Penyisihan Kota', kind: 'race', goal: { place: 3 }, rivals: [RANGGA, GURI, BIMO, KELIP, BAUT], laps: 3,
        story: [N('Babak penyisihan. Temen-temen ikut turun, dan di lintasan gak ada yang mau ngalah.'), bimo('Kita temen. Tapi kalau kamu nyenggol, aku nyenggol balik. Dengan sayang.')],
        win: [guri('Lolos! Gue tos sama semua orang sekaligus. Itulah gunanya delapan lengan.')] },
      { title: 'Saweran Kota', kind: 'coins', goal: { coins: 26 }, rivals: [GURI, KELIP, RANGGA], laps: 3, difficulty: 'ngebut',
        story: [baut('Panitia minta uang jaminan buat semifinal. Dompet kita isinya struk sama bakwan.'), N('Untungnya penonton Jakarta suka nyawer. Koinnya boleh dibawa pulang siapa pun yang sempet mungut.')],
        win: [nara('Jaminan kebayar! Ada yang nyawer kancing baju, tapi niatnya gue hargai.')] },
      { title: 'Perempat Final Lereng', kind: 'race', goal: { place: 3 }, rivals: [RANGGA, BIMO, KELIP], track: 'merapi', laps: 2, items: false, difficulty: 'ngebut',
        story: [N('Perempat final di Lereng Merapi, lolos kalau masuk 3 besar. Tanpa item, biar gak ada yang bisa main kotor.'), rangga('Mur hitam kalian itu, gue denger, ya. Kalian kira gue pelakunya? Tersinggung nih, jaket gue juga.')],
        win: [N('Nara lolos. Di belakangnya, roda mobil Rangga goyang parah dan hampir copot.')] },
      { title: 'Kejar Si Helm Hitam', kind: 'chase', goal: { bumps: 5 }, rivals: [HELM], laps: 3, difficulty: 'ngebut',
        story: [baut('Nara! Kotak bukti dicuri! Helm hitam, mobil hitam, kabur ke arah jalan layang!'), nara('Seruduk aja sampai kotaknya jatuh. Maaf ya, Kancil, bemper lo baru dicat.')],
        win: [nara('Kotaknya dapet! Lho, isinya nambah. Ini kan mur roda mobil Rangga. Dia korban juga!')] },
      { title: 'Roda Rangga', kind: 'time', goal: { pace: 1.01 }, track: 'beku', difficulty: 'ngebut',
        story: [baut('Rangga lagi latihan di Puncak Beku. Rodanya cuma dipegang satu mur. Radionya dimatiin.'), nara('Dia bisa masuk jurang! Gue harus nyampe sebelum dia mulai turunan.')],
        win: [rangga('Lo jauh-jauh ke sini buat nyelametin gue? Bentar. Ini mata gue kena salju. Bukan nangis.')] },
      { title: 'Celengan Ayam Kedua', kind: 'coins', goal: { coins: 30 }, rivals: [RANGGA, GURI, BIMO], track: 'sawah', laps: 3, difficulty: 'ngebut',
        story: [rangga('Tim gue kabur bawa semua suku cadang. Gue gak minta tolong, ya. Cuma cerita. Agak keras.'), nara('Mbah Karbu punya celengan ayam satu lagi. Kampung ikut patungan. Dan ya, yang ini bocor juga.')],
        win: [rangga('Sekampung patungan buat mobil gue? Padahal gue nyebelin. Oke, jaket ini boleh dipegang. Sebentar.')] },
      { title: 'Semifinal', kind: 'race', goal: { place: 3 }, rivals: [RANGGA, GURI, BIMO, KELIP, BAUT], laps: 3, difficulty: 'ngebut',
        story: [N('Semifinal. Tiga besar lanjut ke final. Rangga udah pasti lolos, ikut cuma biar jaketnya keanginan.'), baut('Tips: gang-gang Jakarta itu jalan pintas. Pakai.'), kelip('Gue, Guri, sama Bimo bakal ngebut beneran! Kalau lo menang, biar menangnya bener!')],
        win: [bimo('Lolos bersih. Aku sampai lupa minum teh. Sana, bayar uang muka sewanya pakai hadiah ini.')] },
      { title: 'Kantor Sewa Tutup Cepat', kind: 'time', goal: { pace: 1.03 }, difficulty: 'ngebut',
        story: [baut('Ada surat baru, capnya helm lagi: batas bayar dimajuin jadi malam ini. Uang muka harus masuk.'), nara('Mereka curang soal tanggal? Gak apa-apa. Kita kan emang spesialis mepet.')],
        win: [N('Uang muka diterima dua menit sebelum tutup. Sisanya tergantung satu balapan: final.')] },
      { title: 'Final Piala Busi Emas', kind: 'duel', goal: { place: 1 }, rivals: [RANGGA], laps: 3, difficulty: 'ngebut',
        story: [rangga('Gue berutang roda sama lo. Makanya gue gak bakal ngalah. Itu cara gue bilang makasih.'), nara('Bagus. Gue juga gak mau dikasih. Buat Mbah, buat bengkel, buat semuanya.'), baut('Jangan lewatin satu pun jalan pintas. Nasi udah mateng. Gasspol, Nara!')],
        win: [rangga('Nara. Gue inget nama lo dari sawah dulu. Sekarang satu Jakarta juga bakal inget.')] },
    ],
    outro: [
      N('Piala diangkat, tunggakan lunas, bengkel selamat. Mbah Karbu akhirnya ngaduk kopinya.'),
      rangga('Bengkel kalian butuh pembalap cadangan, gak? Gue bawa jaket sendiri.'),
      N('Tiba-tiba lampu kota padam. Di atas panggung berdiri seseorang berhelm hitam.'),
      helm('Bengkelnya boleh kalian simpan. Yang gue cari dari dulu cuma ini.'),
      N('Dia nyopot busi emas dari puncak piala, lalu hilang di antara lampu Jakarta.'),
      baut('Di panggung ada kartu, capnya sama persis kayak di surat sewa. Dari awal ini ulah dia.'),
      nara('Mbah, kok pucat? Mbah kenal dia?'),
      N('Mbah Karbu cuma bisik-bisik: "Helm itu... harusnya masih kekunci di gudang bengkel kita."'),
      helm('Busi pertama udah di tangan. Sampai ketemu musim depan, Nara.'),
    ],
  }),
  // ================================================================== 6. Uta, into the forest
  chapter({
    id: 'b6', no: 6, title: 'Jejak di Rimba', driver: 'uta', kart: 'angkot', track: 'hutan',
    intro: [
      N('Musim baru. Di balik kartu si helm hitam nempel serbuk kayu ulin. Kayu dari Kalimantan.'),
      nara('Jadi businya dibawa ke hutan? Kita gak hafal jalan di sana.'),
      uta('Aku hafal. Aku Uta, sopir angkot jurusan rimba. Trayekku lewat semua pohon.'),
      baut('Kabar baik: angkotnya muat kita semua. Kabar lain: remnya cuma saran.'),
      uta('Santai. Tanganku panjang, kalau kelewatan aku pegangan dahan.'),
    ],
    levels: [
      { title: 'Trayek Pertama', kind: 'race', goal: { place: 3 }, rivals: [RANGGA, NARA, GURI, KELIP, BAUT],
        story: [N('Pangkalan angkot hutan punya aturan: yang mau nanya-nanya harus finis tiga besar dulu.'), uta('Gampang. Aku kalau nyetir pelan, pelannya cuma di awal.')],
        win: [uta('Sopir pangkalan bilang ada helm hitam numpang tadi malam. Bayarnya pakai mur.')] },
      { title: 'Uang Receh Penumpang', kind: 'coins', goal: { coins: 21 }, rivals: [GURI, KELIP],
        story: [N('Bensin di tengah hutan mahal. Uang kembalian penumpang kececer sepanjang trayek.'), uta('Pungut semua. Ini bukan korupsi, ini kembalian yang gak diambil.')],
        win: [uta('Tangki penuh. Sisanya buat beli pisang, bahan bakar sopir.')] },
      { title: 'Seruduk Ojek Hitam', kind: 'chase', goal: { bumps: 5 }, rivals: [HELM], laps: 3,
        story: [uta('Itu dia! Di tasnya ada yang berkilat emas!'), nara('Seruduk! Angkot kamu kan gede.'), uta('Penumpang, pegangan.')],
        win: [N('Tasnya jatuh. Isinya bukan busi, cuma peta pelabuhan dan sebungkus mur hitam.')] },
      { title: 'Antar Obat Sebelum Gelap', kind: 'time', goal: { pace: 0.99 }, difficulty: 'ngebut',
        story: [N('Kakek penjaga jembatan tahu arah si helm hitam. Dia cuma mau cerita kalau obatnya sampai.'), uta('Gelapnya sebentar lagi. Pegangan lagi, ya.')],
        win: [uta('Sampai! Katanya si helm hitam lewat jembatan ulin, buru-buru ke arah sungai.')] },
      { title: 'Jembatan Ulin', kind: 'race', goal: { place: 3 }, rivals: [RANGGA, NARA, BIMO], items: false, difficulty: 'ngebut',
        story: [rangga('Gue ikut. Bukan karena kangen. Jaket gue belum pernah difoto di hutan.'), baut('Jembatannya cuma cukup buat yang serius. Tanpa peti item.')],
        win: [N('Di ujung jembatan ada jejak ban baru yang belok ke dermaga.')] },
      { title: 'Duel Pohon Tumbang', kind: 'duel', goal: { place: 1 }, rivals: [HELM], laps: 3, difficulty: 'ngebut',
        story: [helm('Masih ngikutin juga. Menang dulu, baru gue kasih tahu businya di mana.'), uta('Di hutanku, yang nyetir paling tenang yang sampai duluan.')],
        win: [helm('Di laut, sopir angkot gak ada gunanya.')] },
    ],
    outro: [
      N('Si helm hitam kabur naik rakit. Yang ketinggalan cuma tiket kapal, tujuan Teluk Layang.'),
      uta('Laut bukan urusanku. Tapi aku kenal yang urusannya laut.'),
      nara('Galak gak orangnya?'),
      uta('Gigitnya cuma garis finis. Biasanya.'),
    ],
  }),

  // ================================================================== 7. Komo, the harbour
  chapter({
    id: 'b7', no: 7, title: 'Pinisi Terakhir', driver: 'komo', kart: 'pinisi', track: 'teluk',
    intro: [
      N('Teluk Layang lagi. Di dermaga, seekor komodo lagi ngelap mobil yang mirip kapal.'),
      komo('Gue Komo. Ini Pinisi. Lo yang nyari helm hitam? Kapalnya angkat jangkar minggu ini.'),
      guri('Bisa dibantu, gak? Gue bayar pakai delapan tos.'),
      komo('Bisa. Syaratnya gue yang nyetir. Gue gak pernah jadi penumpang.'),
    ],
    levels: [
      { title: 'Antrean Dermaga', kind: 'race', goal: { place: 3 }, rivals: [RANGGA, NARA, GURI, UTA, KELIP],
        story: [N('Cuma tiga besar yang boleh masuk dermaga barang. Yang lain antre sampai musim depan.'), komo('Gue gak antre. Gue nyalip.')],
        win: [komo('Kita masuk. Mandornya bilang ada peti kecil emas dititip atas nama nomor nol.')] },
      { title: 'Koin Juru Mudi', kind: 'coins', goal: { coins: 26 }, rivals: [RANGGA, GURI], laps: 3,
        story: [komo('Juru mudi mau bocorin jadwal kapal, asal dompetnya diisi. Pungut koinnya.')],
        win: [komo('Jadwalnya dapet: berangkat begitu bulan naik. Peti emasnya ikut.')] },
      { title: 'Bakso Buat Awak Kapal', kind: 'bakso', goal: { soup: 30 },
        story: [kelip('Awak kapal lapar gampang diajak ngobrol. Gue yang masak, lo yang anter!'), komo('Kuahnya tumpah, gue yang rugi. Gue juga lapar.')],
        win: [kelip('Katanya si helm hitam sering ngobrol sendiri soal bengkel Mbah Karbu. Sedih nadanya.')] },
      { title: 'Sebelum Jangkar Naik', kind: 'time', goal: { pace: 1 }, difficulty: 'ngebut',
        story: [N('Tali kapal sudah dilepas satu. Jalan pantai satu-satunya cara nyampe ke ujung dermaga.'), komo('Pegang topi lo.')],
        win: [N('Komo nyampe tepat waktu. Kapalnya batal berangkat, jangkarnya keburu disangkutin Guri.')] },
      { title: 'Balapan Buruh Pelabuhan', kind: 'race', goal: { place: 1 }, rivals: [RANGGA, NARA, UTA], items: false, difficulty: 'ngebut',
        story: [N('Kunci gudang peti dipegang mandor. Dia cuma nurut sama juara balapan buruh.'), komo('Juara satu doang? Kebetulan gue cuma bisa itu.')],
        win: [komo('Kunci di tangan. Gue gigit dikit biar yakin asli.')] },
      { title: 'Duel Busi Emas', kind: 'duel', goal: { place: 1 }, rivals: [HELM], laps: 3, difficulty: 'ngebut',
        story: [helm('Busi ini dulu dimenangin berdua. Yang dipajang cuma nama Mbah kalian.'), komo('Urusan lama lo beresin nanti. Sekarang balapan.')],
        win: [helm('Kalah juga. Ambil. Gue capek nyimpen dendam segini lama.')] },
    ],
    outro: [
      N('Mbah Karbu nyusul ke dermaga bawa dua gelas kopi. Satu disodorin ke si helm hitam.'),
      N('Helmnya gak dibuka. Tapi kopinya diambil.'),
      nara('Jadi nama di piala itu nambah satu?'),
      baut('Aku udah pesan plakat baru. Diskon, soalnya salah ketik sedikit.'),
      komo('Kalau ada balapan lagi, panggil. Gue lapar.'),
    ],
  }),
];

export const LEVELS = CHAPTERS.flatMap((c) => c.levels);
export const levelById = (id) => LEVELS.find((l) => l.id === id);
