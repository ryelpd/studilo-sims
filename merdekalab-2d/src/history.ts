export const portraits = [
  "Soekarno",
  "Mohammad Hatta",
  "Sayuti Melik",
  "Fatmawati",
  "Bung Tomo",
  "Soedirman",
  "Mohammad Toha",
  "I Gusti Ngurah Rai",
  "Sri Sultan Hamengkubuwono IX",
  "Sutan Sjahrir",
  "Amir Sjarifuddin",
  "Mohammad Roem",
  "Sultan Hamid II",
  "Wim Schermerhorn",
  "J.H. van Roijen",
  "Merle Cochran",
];
type Point = [number, number, string, string, number?];
export const eras: {
  title: string;
  date: string;
  short: string;
  place: string;
  lead: string;
  spots: Point[];
}[] = [
  {
    title: "Dari perkumpulan menjadi persatuan",
    date: "1908 – 1928",
    short: "Pergerakan",
    place: "Batavia (Jakarta)",
    lead: "Para pemuda datang dari berbagai daerah dan berbicara dalam bahasa yang berbeda. Apa yang membuat mereka merasa sebangsa?",
    spots: [
      [
        17,
        68,
        "Budi Utomo · 20 Mei 1908",
        "Para pelajar sekolah kedokteran STOVIA mendirikan Budi Utomo. Mereka bekerja bersama untuk memajukan pendidikan. Organisasi ini menjadi salah satu perintis kebangkitan nasional.",
      ],
      [
        53,
        38,
        "Sumpah Pemuda · 28 Oktober 1928",
        "Dalam Kongres Pemuda II, para pemuda mengikrarkan satu tanah air dan satu bangsa, Indonesia. Mereka menjunjung bahasa Indonesia sebagai bahasa persatuan.",
      ],
      [
        82,
        55,
        "Biola W.R. Supratman",
        "Sebelum kongres ditutup, W.R. Supratman memainkan lagu Indonesia Raya dengan biola. Musik ikut menyatukan para peserta kongres.",
      ],
    ],
  },
  {
    title: "Merancang dasar negara",
    date: "Maret – Agustus 1945",
    short: "Persiapan",
    place: "Jakarta",
    lead: "Jika Indonesia merdeka, dasar dan aturan apa yang akan dipakai bersama? Para wakil bangsa membahasnya dalam beberapa sidang.",
    spots: [
      [
        30,
        41,
        "Sidang pertama BPUPKI",
        "Pembentukan Badan Penyelidik Usaha-usaha Persiapan Kemerdekaan Indonesia diumumkan pada 1 Maret 1945. Dalam sidang 29 Mei–1 Juni, para tokoh membahas dasar negara. Soekarno memperkenalkan nama Pancasila pada 1 Juni.",
        0,
      ],
      [
        62,
        58,
        "Rancangan Undang-Undang Dasar",
        "Pada 10–17 Juli 1945, BPUPKI membahas rancangan undang-undang dasar. Aturan dasar itu akan menjadi pedoman penyelenggaraan negara.",
      ],
      [
        80,
        33,
        "PPKI · 7 Agustus 1945",
        "Panitia Persiapan Kemerdekaan Indonesia melanjutkan persiapan dengan Soekarno sebagai ketua dan Hatta sebagai wakilnya. Pada 18 Agustus, PPKI mengesahkan UUD 1945.",
        1,
      ],
    ],
  },
  {
    title: "Desakan untuk segera merdeka",
    date: "16 Agustus 1945",
    short: "Rengasdengklok",
    place: "Karawang, Jawa Barat",
    lead: "Setelah Jepang menyerah kepada Sekutu, para pemuda dan pemimpin bangsa berbeda pendapat tentang cara menyatakan kemerdekaan.",
    spots: [
      [
        25,
        66,
        "Desakan para pemuda",
        "Golongan muda ingin kemerdekaan segera dinyatakan atas kehendak bangsa sendiri, tanpa menunggu keputusan PPKI.",
      ],
      [
        55,
        28,
        "Rumah di Rengasdengklok",
        "Pemuda membawa Soekarno dan Hatta ke Rengasdengklok agar keduanya jauh dari pengaruh Jepang. Kedua pemimpin mempertimbangkan keselamatan rakyat.",
        0,
      ],
      [
        74,
        72,
        "Kesepakatan untuk kembali",
        "Ahmad Soebardjo meyakinkan pemuda bahwa Proklamasi akan dilaksanakan pada 17 Agustus. Malamnya, rombongan kembali ke Jakarta untuk merumuskan naskah.",
      ],
    ],
  },
  {
    title: "Satu malam, satu naskah",
    date: "Malam 16–17 Agustus 1945",
    short: "Perumusan",
    place: "Rumah Laksamana Maeda, Jakarta",
    lead: "Di rumah Laksamana Tadashi Maeda, para tokoh menyusun pernyataan singkat yang akan mengubah sejarah Indonesia.",
    spots: [
      [
        36,
        81,
        "Konsep tulisan tangan",
        "Soekarno menulis konsep bersama Mohammad Hatta dan Ahmad Soebardjo. Mereka menimbang kata demi kata agar maksudnya jelas.",
        0,
      ],
      [
        78,
        49,
        "Mesin tik Sayuti Melik",
        "Sayuti Melik mengetik naskah dengan beberapa perubahan. Atas usul Sukarni, Soekarno dan Hatta menandatangani naskah atas nama bangsa Indonesia.",
        2,
      ],
      [
        14,
        33,
        "Bendera jahitan Fatmawati",
        "Sementara itu, Merah Putih yang dijahit Fatmawati telah siap untuk dikibarkan di Pegangsaan Timur. Bendera ini dikenal sebagai Sang Saka Merah Putih.",
        3,
      ],
    ],
  },
  {
    title: "Indonesia menyatakan kemerdekaan",
    date: "17 Agustus 1945 · 10.00 WIB",
    short: "Proklamasi",
    place: "Pegangsaan Timur No. 56, Jakarta",
    lead: "Pagi itu, warga berkumpul di halaman rumah Soekarno. Dunia perlu mendengar bahwa bangsa Indonesia menyatakan kemerdekaannya.",
    spots: [
      [
        23,
        56,
        "Pembacaan Proklamasi",
        "Soekarno membacakan naskah Proklamasi. Pernyataan ini menandai lahirnya Indonesia sebagai negara merdeka.",
        0,
      ],
      [
        47,
        60,
        "Mohammad Hatta",
        "Hatta mendampingi Soekarno. Keduanya menandatangani naskah atas nama bangsa Indonesia dan dikenal sebagai Proklamator.",
        1,
      ],
      [
        82,
        21,
        "Merah Putih dikibarkan",
        "S.K. Trimurti mengusulkan agar seorang prajurit mengerek bendera. Latief Hendraningrat bersama Suhud mengibarkan Merah Putih jahitan Fatmawati. Hadirin menyanyikan Indonesia Raya.",
        3,
      ],
    ],
  },
];
export const battles = [
  {
    city: "Medan",
    title: "Medan Area",
    date: "Mulai Oktober 1945",
    geo: [98.67, 3.59],
    label: [138, 24],
    person: "Pemuda dan rakyat Medan",
    heroes: [],
    cause:
      "Tentara Sekutu mendarat bersama petugas NICA, badan Belanda yang ingin memulihkan kekuasaan kolonial.",
    tacticTitle: "Batas Medan Area",
    tactic:
      "Warga membentuk kelompok perjuangan. Papan bertuliskan “Fixed Boundaries Medan Area” menandai batas yang ditetapkan Sekutu.",
    meaning:
      "Perjuangan di Sumatra menunjukkan bahwa rakyat di luar Jawa juga mempertahankan Republik.",
    link: "Sumatra termasuk wilayah yang kemudian diakui secara de facto dalam Linggarjati.",
    treaty: 0,
  },
  {
    city: "Surabaya",
    title: "Pertempuran Surabaya",
    date: "10 November 1945",
    geo: [112.75, -7.26],
    label: [448, 242],
    person: "Bung Tomo dan arek-arek Suroboyo",
    heroes: [4],
    cause:
      "Pasukan Sekutu mengeluarkan ultimatum agar pejuang menyerahkan senjata. Warga Surabaya menolak.",
    tacticTitle: "Siaran radio",
    tactic:
      "Bung Tomo menggunakan siaran radio untuk menguatkan semangat warga. Rakyat dan pejuang bekerja bersama mempertahankan kota.",
    meaning:
      "Keberanian mereka dikenang setiap 10 November sebagai Hari Pahlawan.",
    link: "Pertahanan kota memperlihatkan kuatnya dukungan rakyat kepada Republik yang diperjuangkan para diplomat.",
    treaty: 0,
  },
  {
    city: "Ambarawa",
    title: "Palagan Ambarawa",
    date: "Puncak 15 Desember 1945",
    geo: [110.4, -7.26],
    label: [301, 199],
    person: "Kolonel Soedirman dan TKR",
    heroes: [5],
    cause:
      "Ketegangan meningkat saat Sekutu yang datang untuk mengurus tawanan juga membawa NICA.",
    tacticTitle: "Supit Urang",
    tactic:
      "Tentara Keamanan Rakyat memakai taktik Supit Urang. Dua kelompok bergerak dari arah berbeda untuk mengepung lawan.",
    meaning: "Kerja sama antarpasukan membuat Sekutu mundur ke Semarang.",
    link: "Pertahanan di Jawa Tengah membantu Republik menjaga wilayah sambil mengupayakan pengakuan lewat perundingan.",
    treaty: 0,
  },
  {
    city: "Bandung",
    title: "Bandung Lautan Api",
    date: "23–24 Maret 1946",
    geo: [107.61, -6.91],
    label: [210, 350],
    person: "A.H. Nasution dan warga Bandung",
    heroes: [6],
    cause:
      "Sekutu meminta pejuang meninggalkan Bandung Selatan. Warga menghadapi pilihan yang berat.",
    tacticTitle: "Pengungsian",
    tactic:
      "Warga mengungsi. Para pejuang membakar bangunan penting agar tidak dijadikan markas lawan. Mohammad Toha kemudian ikut berjuang di Dayeuhkolot pada Juli 1946.",
    meaning: "Warga rela meninggalkan rumah demi mempertahankan kemerdekaan.",
    link: "Setelah Renville, pasukan Divisi Siliwangi juga harus meninggalkan wilayah Jawa Barat untuk menuju Jawa Tengah.",
    treaty: 1,
  },
  {
    city: "Margarana",
    title: "Puputan Margarana",
    date: "20 November 1946",
    geo: [115.17, -8.45],
    label: [513, 352],
    person: "I Gusti Ngurah Rai dan pasukan Ciung Wanara",
    heroes: [7],
    cause:
      "Belanda berusaha menguasai kembali Bali. Para pejuang menolak melepaskan Bali dari Republik.",
    tacticTitle: "Ciung Wanara",
    tactic:
      "Di Marga, Tabanan, pasukan Ciung Wanara berjuang hingga akhir. Tekad itu dikenal dengan istilah puputan.",
    meaning:
      "Perjuangan di Bali memperlihatkan bahwa semangat persatuan melampaui batas wilayah pengakuan.",
    link: "Bali belum termasuk wilayah pengakuan Linggarjati. Bandingkan dengan wilayah RIS sesudah KMB.",
    treaty: 3,
  },
  {
    city: "Yogyakarta",
    title: "Serangan Umum 1 Maret",
    date: "1 Maret 1949",
    geo: [110.37, -7.8],
    label: [360, 388],
    person:
      "Sri Sultan Hamengkubuwono IX, Jenderal Soedirman dan Letkol Soeharto",
    heroes: [8, 5],
    cause:
      "Belanda menduduki Yogyakarta dan berusaha meyakinkan dunia bahwa Republik telah runtuh.",
    tacticTitle: "Enam jam",
    tactic:
      "Pasukan dari beberapa arah bergerak serentak. Letkol Soeharto memimpin serangan di kota, didukung rakyat dan jaringan gerilya. Kota dikuasai sekitar enam jam.",
    meaning:
      "Kabar serangan menunjukkan kepada dunia bahwa TNI masih mampu bertindak bersama.",
    link: "Bukti bahwa Republik masih bertahan memperkuat posisi diplomasi menjelang perundingan Roem–Royen.",
    treaty: 2,
  },
];
export const treaties = [
  {
    name: "Linggarjati",
    date: "10–15 November 1946",
    place: "Kuningan, Jawa Barat",
    delegates: ["Sutan Sjahrir", "Wim Schermerhorn", "Lord Killearn"],
    heroes: [9, 13, -1],
    result:
      "Belanda mengakui secara de facto bahwa pemerintah RI berkuasa di Jawa, Madura, dan Sumatra. Artinya, kekuasaan yang nyata di lapangan diakui.",
    impact:
      "Naskah ditandatangani di Jakarta pada 25 Maret 1947. Kedua pihak merencanakan pembentukan Republik Indonesia Serikat (RIS).",
    key: "Jawa, Madura, dan Sumatra diakui",
    bg: "table0",
  },
  {
    name: "Renville",
    date: "17 Januari 1948",
    place: "USS Renville, Teluk Jakarta",
    delegates: [
      "Amir Sjarifuddin",
      "Abdulkadir Widjojoatmodjo",
      "Komisi Tiga Negara",
    ],
    heroes: [10, -1, -1],
    result:
      "Garis pemisah yang dikenal sebagai Garis van Mook mempersempit wilayah yang dikuasai RI. Pasukan RI harus meninggalkan daerah di balik garis itu.",
    impact:
      "Wilayah Republik terpencar di sebagian Sumatra dan Jawa, termasuk Yogyakarta. Australia, Belgia, dan Amerika Serikat menjadi penengah.",
    key: "Wilayah RI menyempit dan terpisah",
    bg: "table1",
  },
  {
    name: "Roem–Royen",
    date: "7 Mei 1949",
    place: "Hotel Des Indes, Jakarta",
    delegates: ["Mohammad Roem", "J.H. van Roijen", "Merle Cochran · UNCI"],
    heroes: [11, 14, 15],
    result:
      "Para pihak sepakat menghentikan pertempuran, membebaskan pemimpin Republik, dan mengembalikan pemerintahan RI ke Yogyakarta.",
    impact:
      "Kesepakatan ini membuka jalan ke Konferensi Meja Bundar. Peta menandai pusat pemerintahan, tanpa menetapkan batas wilayah baru.",
    key: "Pemerintahan RI kembali ke Yogyakarta",
    bg: "table0",
  },
  {
    name: "KMB",
    date: "23 Agustus – 2 November 1949",
    place: "Den Haag, Belanda",
    delegates: [
      "Mohammad Hatta",
      "J.H. van Maarseveen",
      "UNCI",
      "Sultan Hamid II",
    ],
    heroes: [1, -1, -1, 12],
    result:
      "Pada 27 Desember 1949 Belanda menyerahkan kedaulatan kepada RIS. Pembicaraan tentang Irian Barat ditunda untuk diselesaikan dalam satu tahun.",
    impact:
      "BFO mewakili negara-negara bagian. Pada 17 Agustus 1950, Indonesia kembali menjadi Negara Kesatuan Republik Indonesia (NKRI).",
    key: "Kedaulatan RIS · Irian Barat masih tertunda",
    bg: "table3",
  },
];
