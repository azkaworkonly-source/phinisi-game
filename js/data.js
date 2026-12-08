/* =========================================================
   data.js — konstanta & data teks game
   ========================================================= */

const $ = id => document.getElementById(id);

const CFG = {
  EYE: 1.7,        // tinggi mata pemain (meter)
  WALK: 4.2,       // kecepatan jalan
  RUN: 7.5,        // kecepatan lari
  WATER_Y: -0.15,  // tinggi permukaan laut
  REACH: 5.5,      // jarak maksimal mengambil bagian kapal
};

// Dermaga panjang untuk naik/turun kapal
const DOCK  = { x: -24, z0: 0, z1: 26, w: 2.6, y: 0.55 };
// Jembatan kayu pendek: tempat memancing
const JETTY = { x: 24, z0: 2, z1: 12, w: 2.4, y: 0.5 };

// Pelampung yang harus dilewati saat berlayar [x, z]
const BUOYS = [[-30, 48], [10, 78], [55, 64], [74, 30], [26, 40]];

// Pulau kecil di laut
const ISLANDS = [
  { x: -78, z: 100, r: 14 },
  { x: 88, z: 118, r: 10 },
];

// Jenis ikan: chance = peluang muncul, diff = tingkat kesulitan (1-3)
const FISH = [
  { name: 'Ikan Baronang', rarity: 'Umum', chance: 34, diff: 1, w: [0.3, 1.2],
    fact: 'Baronang banyak hidup di sekitar padang lamun dan terumbu karang di perairan Sulawesi Selatan, dan sering diolah menjadi ikan bakar.' },
  { name: 'Ikan Kakap Merah', rarity: 'Umum', chance: 24, diff: 2, w: [1, 4],
    fact: 'Kakap merah adalah ikan karang bernilai jual tinggi. Di Sulawesi Selatan ikan ini sering dimasak menjadi pallumara, sup ikan khas Bugis-Makassar.' },
  { name: 'Ikan Kerapu', rarity: 'Agak langka', chance: 20, diff: 2, w: [1, 5],
    fact: 'Kerapu suka bersembunyi di celah terumbu karang dan menjadi salah satu komoditas perikanan penting dari Indonesia timur.' },
  { name: 'Ikan Cakalang', rarity: 'Langka', chance: 15, diff: 3, w: [2, 8],
    fact: 'Cakalang adalah perenang cepat yang hidup bergerombol di laut lepas, dan menjadi bahan berbagai masakan khas Sulawesi.' },
  { name: 'Ikan Terbang (Torani)', rarity: 'Sangat langka', chance: 7, diff: 3, w: [0.2, 0.5],
    fact: 'Di pesisir Galesong, Takalar, dikenal nelayan patorani yang secara turun-temurun memburu ikan terbang dan telurnya di Selat Makassar.' },
];

/* ---------- Rumah panggung yang bisa dimasuki ----------
   Setiap rumah punya 4 papan informasi.
   short = ringkasan di papan, body = isi lengkap saat dibaca */
const HOUSES = [
  {
    x: -15, z: -28, ry: 0.3, sign: 'Rumah Sejarah', title: 'Tana Beru, Tanah Para Ahli Perahu',
    boards: [
      { title: 'Letak Tana Beru',
        short: 'Tana Beru berada di Kecamatan Bonto Bahari, Kabupaten Bulukumba, di ujung selatan Pulau Sulawesi.',
        body: [
          'Tana Beru adalah kelurahan pesisir di Kecamatan Bonto Bahari, Kabupaten Bulukumba, Sulawesi Selatan. Letaknya di ujung selatan Pulau Sulawesi, menghadap Laut Flores.',
          'Bersama Ara, Lemo-Lemo, dan Bira, Tana Beru dikenal sebagai kampung pembuat perahu. Masyarakatnya berbahasa Konjo, salah satu rumpun bahasa Makassar.',
          'Karena keahlian ini, Bulukumba dijuluki "Butta Panrita Lopi", yang berarti tanah para ahli pembuat perahu.',
        ] },
      { title: 'Legenda Sawerigading',
        short: 'Menurut kisah I La Galigo, pecahan kapal Sawerigading terdampar di pesisir Bulukumba lalu dirakit kembali oleh warga.',
        body: [
          'Dalam epos Bugis I La Galigo, Sawerigading berlayar dengan kapal yang dibuat secara ajaib. Ia melanggar janjinya untuk tidak kembali, sehingga kapalnya tenggelam.',
          'Pecahan kapal itu terdampar di tiga tempat: Ara, Lemo-Lemo, dan Bira. Masyarakat di sana merakitnya kembali, dan sejak itu mereka mewarisi keahlian membuat dan melayarkan perahu.',
          'Legenda ini sangat penting bagi masyarakat Bonto Bahari, karena menjadi dasar kebanggaan mereka sebagai pewaris ilmu perahu.',
        ] },
      { title: 'Bantilang, Galangan Kapal Tradisional',
        short: 'Phinisi dibangun di bantilang, galangan di tepi pantai, tanpa gambar kerja tertulis.',
        body: [
          'Kapal dibangun di bantilang, galangan kapal tradisional di tepi pantai. Satu kapal bisa dikerjakan puluhan orang selama berbulan-bulan.',
          'Phinisi dibuat tanpa gambar teknik atau rencana tertulis. Seluruh rancangan tersimpan dalam ingatan punggawa, kepala tukang yang memimpin pekerjaan.',
          'Alat yang dipakai antara lain pahat, palu kayu, dan gergaji tangan. Papan-papan disambung dengan pasak kayu, bukan paku besi.',
        ] },
      { title: 'Ilmu yang Diwariskan',
        short: 'Keahlian membuat perahu diturunkan dari ayah dan paman kepada anak-anak lewat praktik sehari-hari.',
        body: [
          'Pekerjaan membuat perahu bersifat kekeluargaan. Anak-anak belajar dari ayah atau paman mereka dengan ikut bekerja di bantilang setiap hari.',
          'Pekerja pemula, yang disebut calon sawi, belajar langsung di samping tukang yang sudah berpengalaman.',
          'Sebagian pengetahuan, terutama doa dan detail ritual, dijaga dan tidak dibagikan kepada orang luar.',
        ] },
    ],
  },
  {
    x: 11, z: -30, ry: -0.2, sign: 'Museum Phinisi', title: 'Mengenal Kapal Phinisi', miniature: true,
    boards: [
      { title: 'Pinisi Adalah Layar',
        short: 'Kata pinisi sebenarnya merujuk pada susunan tiang dan layar. Bentuk lambungnya bisa palari atau lambo.',
        body: [
          'Banyak orang mengira pinisi adalah bentuk kapal. Sebenarnya pinisi adalah nama susunan tiang, tali, dan layar (rig). Kapal disebut pinisi karena memakai rig ini.',
          'Ada dua bentuk lambung yang umum. Palari adalah jenis yang lebih tua, dengan buritan melengkung dan dua kemudi samping.',
          'Lambo memiliki lambung ramping dengan buritan lurus dan satu kemudi di tengah. Jenis inilah yang banyak dipakai sampai sekarang, terutama setelah kapal memakai mesin.',
        ] },
      { title: 'Dua Tiang, Tujuh Layar',
        short: 'Phinisi memiliki dua tiang dan tujuh layar: tiga layar depan, dua layar utama, dan dua layar puncak.',
        body: [
          'Susunan klasik phinisi terdiri dari dua tiang dengan tujuh layar: tiga layar segitiga di depan (cocoroq), dua layar utama, dan dua layar puncak di atasnya.',
          'Layar utama dan layar puncak dibentangkan dari tiang seperti tirai, bukan dinaikkan dan diturunkan seperti layar kapal Eropa.',
          'Sebagian masyarakat memaknai dua tiang sebagai dua kalimat syahadat dan tujuh layar sebagai tujuh ayat Surah Al-Fatihah.',
        ] },
      { title: 'Sejak Kapan Ada Pinisi?',
        short: 'Pinisi Sulawesi pertama diperkirakan dibuat sekitar tahun 1906 oleh tukang dari Ara dan Lemo-Lemo.',
        body: [
          'Pelaut Bugis-Makassar sudah mengarungi lautan sejak berabad-abad lalu. Namun rig pinisi sendiri relatif baru.',
          'Pinisi Sulawesi pertama diperkirakan dibuat sekitar tahun 1906 oleh tukang dari Ara dan Lemo-Lemo untuk seorang nakhoda dari Bira. Catatan tertulis paling awal tentang kapal bernama pinisi berasal dari tahun 1917.',
          'Sejak tahun 1970-an, banyak phinisi dipasangi mesin, sehingga tiangnya menjadi lebih pendek dan lambung jenis lambo makin populer.',
        ] },
      { title: 'Ukuran dan Muatan',
        short: 'Palari klasik panjangnya 15–21 meter. Phinisi modern bisa mencapai 50 meter dengan muatan ratusan ton.',
        body: [
          'Palari klasik memiliki panjang sekitar 15 sampai 21 meter. Phinisi modern jauh lebih besar; salah satu kapal yang selesai dibangun di Bulukumba pada 2011 panjangnya sekitar 50 meter dengan daya muat sekitar 500 ton.',
          'Phinisi dipakai sebagai kapal barang antarpulau, mengangkut kayu dan berbagai muatan antara pelabuhan seperti Sunda Kelapa, Surabaya, Banjarmasin, dan Makassar.',
          'Lihat miniatur di atas meja: itulah bentuk kapal yang tadi kamu rakit di pantai.',
        ] },
    ],
  },
  {
    x: 25, z: -24, ry: -0.6, sign: 'Rumah Panrita Lopi', title: 'Tukang Perahu dan Ritualnya',
    boards: [
      { title: 'Panrita Lopi, Punggawa, dan Sawi',
        short: 'Pembuatan kapal dipimpin panrita lopi atau punggawa, dibantu para sawi.',
        body: [
          'Panrita lopi berarti ahli perahu. Ia adalah tukang utama, sering juga disebut punggawa, yang memimpin seluruh pembuatan kapal dan memimpin doa dalam setiap ritual.',
          'Punggawa dibantu oleh sawi, yaitu para pekerja. Calon sawi adalah pekerja pemula yang sedang belajar.',
          'Orang yang memesan kapal disebut sambalu. Kerja sama, ketelitian, keindahan, dan keyakinan agama menjadi nilai utama dalam pekerjaan ini.',
        ] },
      { title: 'Memilih Hari dan Kayu',
        short: 'Pencarian kayu dimulai pada hari baik, dan penebangan pohon diawali ritual.',
        body: [
          'Para tukang memilih tanggal 5 atau 7 untuk mulai mencari kayu. Angka lima melambangkan rezeki sudah di tangan, sedangkan tujuh melambangkan rezeki yang terus datang.',
          'Sebelum pohon ditebang, dilakukan ritual agar roh penunggu pohon berkenan pindah ke pohon lain.',
          'Kayu yang dipakai antara lain ulin, bitti, jati lokal, dan welengreng, yang kuat dan tahan air. Kayu dipilih dengan ketat dan dikeringkan secara alami selama beberapa minggu.',
        ] },
      { title: 'Memotong Lunas',
        short: 'Lunas dipotong sekali tebas sambil menghadap timur laut. Potongannya melambangkan laki-laki dan perempuan.',
        body: [
          'Sebelum lunas dipasang, punggawa melakukan ritual appasili untuk memohon keselamatan.',
          'Lunas dipotong sambil menghadap ke arah timur laut, didahului bacaan doa, dan harus diselesaikan dalam satu kali usaha tanpa terputus.',
          'Potongan depan melambangkan laki-laki dan dibuang ke laut sebagai penolak bala. Potongan belakang melambangkan perempuan dan disimpan di rumah, sebagai lambang istri yang setia menunggu.',
        ] },
      { title: 'Menutup Celah dan Meluncurkan',
        short: 'Celah papan ditutup dengan serat kulit kayu dan dempul. Kapal diluncurkan saat air pasang di pagi hari.',
        body: [
          'Celah di antara papan ditutup dengan serat dari kulit pohon barruk, lalu dilapisi dempul (allepa) dari kapur yang dicampur minyak kelapa.',
          'Peluncuran dilakukan saat air pasang ketika matahari terbit. Hewan disembelih sebagai syukuran: sapi untuk kapal 100 ton ke atas, kambing untuk kapal yang lebih kecil.',
          'Punggawa duduk di sisi kiri lunas dan memimpin doa, lalu warga beramai-ramai mendorong kapal ke laut.',
        ] },
    ],
  },
  {
    x: -32, z: -22, ry: 0.5, sign: 'Rumah Warisan', title: 'Warisan Dunia dari Bulukumba',
    boards: [
      { title: 'Warisan Budaya Takbenda UNESCO',
        short: 'Pada 2017, UNESCO menetapkan seni pembuatan perahu Sulawesi Selatan sebagai Warisan Budaya Takbenda dunia.',
        body: [
          'Pada Desember 2017, UNESCO memasukkan "Pinisi, seni pembuatan perahu di Sulawesi Selatan" ke dalam Daftar Representatif Warisan Budaya Takbenda Kemanusiaan.',
          'Yang diakui bukan hanya kapalnya, tetapi juga pengetahuan, keterampilan, ritual, dan kerja sama masyarakat yang membuatnya.',
          'Pengakuan ini menjadikan Tana Beru dan Bonto Bahari dikenal sebagai salah satu pusat budaya bahari dunia.',
        ] },
      { title: 'Pelaut Bugis-Makassar',
        short: 'Pelaut Bugis-Makassar berlayar jauh, sampai ke Maluku, Australia utara, bahkan Madagaskar.',
        body: [
          'Masyarakat Bugis-Makassar terkenal sebagai pelaut ulung. Catatan dalam lontara dan catatan pelaut Belanda dan Inggris menyebutkan pelayaran mereka hingga Maluku, Australia utara, dan Madagaskar.',
          'Para pelaut dari Bira dan sekitarnya banyak memakai phinisi sebagai kapal dagang antarpulau.',
          'Kapal-kapal ini menjadi penghubung penting perdagangan Nusantara jauh sebelum ada kapal besi modern.',
        ] },
      { title: 'Phinisi Masa Kini',
        short: 'Kini phinisi dipakai sebagai kapal barang dan juga diubah menjadi kapal wisata.',
        body: [
          'Sampai sekarang phinisi masih dipakai sebagai kapal barang antarpulau.',
          'Banyak phinisi juga diubah menjadi kapal pesiar dan kapal wisata, misalnya untuk menjelajahi perairan Labuan Bajo dan Raja Ampat.',
          'Pesanan kapal datang dari dalam maupun luar negeri, sehingga galangan di Tana Beru tetap ramai.',
        ] },
      { title: 'Menjaga Warisan',
        short: 'Kayu makin sulit didapat dan tidak semua anak muda melanjutkan keahlian ini. Warisan perlu dijaga bersama.',
        body: [
          'Para tukang menghadapi tantangan: kayu berkualitas makin sulit dan mahal didapat, dan tidak semua anak muda mau melanjutkan pekerjaan ini.',
          'Menjaga warisan berarti mendukung para tukang, merawat hutan sebagai sumber kayu, dan terus mengenalkan budaya ini kepada generasi muda.',
          'Dengan memainkan game ini, kamu ikut mengenal salah satu warisan budaya terpenting Indonesia. Terima kasih sudah berkunjung ke Tana Beru!',
        ] },
    ],
  },
];
