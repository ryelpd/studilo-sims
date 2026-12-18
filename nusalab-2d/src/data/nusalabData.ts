import type {
  FloraFaunaItem,
  LifeAspectInfo,
  MyRegionTerrainId,
  NeighborPin,
  QuickJumpRegion,
  StudentAnalysisCard,
  TerrainZone,
} from '../types/geography';

export function assetUrl(relPath: string): string {
  const clean = relPath.replace(/^\/+/, '');
  const base = import.meta.env.BASE_URL || '/';
  return `${base.endsWith('/') ? base : `${base}/`}assets/${clean}`;
}

// Leaflet L.CRS.Simple bounds matching 16:9 Nano Banana 3 map (height=562, width=1000)
export const MAP_BOUNDS: [[number, number], [number, number]] = [
  [0, 0],
  [562, 1000],
];

export const ASSET_PATHS = {
  planetEarth: 'planet/earth_paper_1k.png',
  mapBase: 'maps/map_asia_australia.png',
  mapMaritim: 'maps/map_maritim_agraris.png',
  mapKhatulistiwa: 'maps/map_khatulistiwa_muson.png',
  zamrudNormal: 'dioramas/zamrud_normal.png',
  zamrudHujan: 'dioramas/zamrud_hujan.png',
  zamrudKemarau: 'dioramas/zamrud_kemarau.png',
  elemen: {
    kompas: 'cutouts/elemen/kompas_8arah.png',
    zamrud: 'cutouts/elemen/batu_zamrud.png',
    pinisi: 'cutouts/elemen/kapal_pinisi.png',
    matahari: 'cutouts/elemen/matahari_tropis.png',
    awan: 'cutouts/elemen/awan_muson.png',
    pin: 'cutouts/elemen/pin_daerah.png',
  },
} as const;

export const QUICK_JUMP_REGIONS: QuickJumpRegion[] = [
  {
    id: 'sumatra',
    label: 'Sumatra',
    center: [315, 250],
    zoom: 1,
    highlightFact: 'Gerbang barat Nusantara di tepi Samudra Hindia dan Selat Malaka; dilalui garis Khatulistiwa di Bonjol.',
  },
  {
    id: 'jawa',
    label: 'Jawa',
    center: [195, 385],
    zoom: 1,
    highlightFact: 'Dataran rendah vulkanik subur serta pelabuhan niaga utama di jalur laut Asia–Australia.',
  },
  {
    id: 'kalimantan',
    label: 'Kalimantan',
    center: [310, 445],
    zoom: 1,
    highlightFact: 'Dilintasi garis Khatulistiwa di Pontianak; kaya hutan hujan tropis dan budaya sungai besar.',
  },
  {
    id: 'sulawesi',
    label: 'Sulawesi',
    center: [295, 565],
    zoom: 1,
    highlightFact: 'Zona Peralihan (Wallacea) dengan fauna endemik unik dan tradisi pelayaran bahari Nusantara.',
  },
  {
    id: 'balinusra',
    label: 'Bali–Nusra',
    center: [175, 520],
    zoom: 1,
    highlightFact: 'Gugusan pulau vulkanik dan sabana eksotis, rumah komodo di Taman Nasional Komodo.',
  },
  {
    id: 'malukupapua',
    label: 'Maluku–Papua',
    center: [260, 765],
    zoom: 1,
    highlightFact: 'Kepulauan rempah bersejarah dan kawasan Australis timur dengan Cenderawasih serta Segitiga Terumbu Karang.',
  },
];

export const NEIGHBOR_PINS: NeighborPin[] = [
  // 3 Batas Darat
  {
    id: 'malaysia',
    name: 'Malaysia',
    borderType: 'darat',
    direction: 'Utara (Kalimantan)',
    coords: [355, 435],
    note: 'Berbatasan darat langsung dengan Kalimantan Utara, Kalimantan Timur, dan Kalimantan Barat.',
  },
  {
    id: 'png',
    name: 'Papua Nugini',
    borderType: 'darat',
    direction: 'Timur (Papua)',
    coords: [130, 805],
    note: 'Berbatasan darat di sepanjang garis bujur 141° BT Pulau Papua.',
  },
  {
    id: 'timor_leste',
    name: 'Timor Leste',
    borderType: 'darat',
    direction: 'Selatan (NTT)',
    coords: [158, 608],
    note: 'Berbatasan darat dengan Provinsi Nusa Tenggara Timur di Pulau Timor.',
  },
  // 7 Batas Laut
  {
    id: 'singapura',
    name: 'Singapura',
    borderType: 'laut',
    direction: 'Barat Laut (Selat Singapura)',
    coords: [332, 305],
    note: 'Dipisahkan oleh Selat Singapura yang menjadi jalur pelayaran tersibuk di dunia.',
  },
  {
    id: 'filipina',
    name: 'Filipina',
    borderType: 'laut',
    direction: 'Utara (Laut Sulawesi)',
    coords: [410, 585],
    note: 'Berbatasan laut di sebelah utara Sulawesi Utara dan Kepulauan Sangihe-Talaud.',
  },
  {
    id: 'australia',
    name: 'Australia',
    borderType: 'laut',
    direction: 'Tenggara (Laut Timor & Arafura)',
    coords: [95, 650],
    note: 'Benua tetangga di selatan/tenggara yang memengaruhi Angin Muson Timur (musim kemarau).',
  },
  {
    id: 'india',
    name: 'India (Kep. Nikobar)',
    borderType: 'laut',
    direction: 'Barat Laut (Aceh)',
    coords: [410, 150],
    note: 'Berbatasan laut di sebelah barat laut Pulau Weh, Aceh.',
  },
  {
    id: 'thailand',
    name: 'Thailand',
    borderType: 'laut',
    direction: 'Utara (Selat Malaka)',
    coords: [435, 235],
    note: 'Berbatasan perairan di ujung utara Selat Malaka.',
  },
  {
    id: 'vietnam',
    name: 'Vietnam',
    borderType: 'laut',
    direction: 'Utara (Laut Natuna Utara)',
    coords: [440, 355],
    note: 'Berbatasan maritim di kawasan Laut Natuna Utara.',
  },
  {
    id: 'palau',
    name: 'Palau',
    borderType: 'laut',
    direction: 'Timur Laut (Samudra Pasifik)',
    coords: [375, 710],
    note: 'Berbatasan laut di sebelah timur laut perairan Papua dan Maluku Utara.',
  },
];

export const BIODIVERSITY_ITEMS: FloraFaunaItem[] = [
  {
    id: 'rafflesia',
    name: 'Rafflesia arnoldii',
    kind: 'flora',
    zone: 'asiatis',
    zoneLabel: 'Barat (Asiatis)',
    regionLabel: 'Bengkulu, Sumatra',
    assetPath: 'cutouts/hayati/rafflesia.png',
    coords: [216, 228],
    description: 'Bunga terbesar di dunia yang tumbuh subur di hutan hujan tropis Sumatra bagian barat.',
  },
  {
    id: 'orangutan',
    name: 'Orangutan',
    kind: 'fauna',
    zone: 'asiatis',
    zoneLabel: 'Barat (Asiatis)',
    regionLabel: 'Sumatra & Kalimantan',
    assetPath: 'cutouts/hayati/orangutan.png',
    coords: [320, 430],
    description: 'Kera besar pemakan buah yang bergantung pada kanopi hutan hujan tropis lebat.',
  },
  {
    id: 'harimau_sumatra',
    name: 'Harimau Sumatra',
    kind: 'fauna',
    zone: 'asiatis',
    zoneLabel: 'Barat (Asiatis)',
    regionLabel: 'Sumatra',
    assetPath: 'cutouts/hayati/harimau_sumatra.png',
    coords: [265, 198],
    description: 'Mamalia besar khas Indonesia bagian barat di sebelah barat Garis Wallace.',
  },
  {
    id: 'anggrek_hitam',
    name: 'Anggrek Hitam',
    kind: 'flora',
    zone: 'peralihan',
    zoneLabel: 'Tengah (Peralihan)',
    regionLabel: 'Kalimantan & Sulawesi',
    assetPath: 'cutouts/hayati/anggrek_hitam.png',
    coords: [275, 470],
    description: 'Anggrek langka berbibir gelap kehitaman yang menyukai kelembapan hutan tropis.',
  },
  {
    id: 'komodo',
    name: 'Komodo',
    kind: 'fauna',
    zone: 'peralihan',
    zoneLabel: 'Tengah (Peralihan)',
    regionLabel: 'NTT (Pulau Komodo)',
    assetPath: 'cutouts/hayati/komodo.png',
    coords: [165, 555],
    description: 'Kadal purba raksasa endemik zona Peralihan di antara Garis Wallace dan Weber.',
  },
  {
    id: 'cenderawasih',
    name: 'Burung Cenderawasih',
    kind: 'fauna',
    zone: 'australis',
    zoneLabel: 'Timur (Australis)',
    regionLabel: 'Papua & Maluku',
    assetPath: 'cutouts/hayati/cenderawasih.png',
    coords: [255, 795],
    description: 'Burung surga berbulu emas khas zona Australis di sebelah timur Garis Weber.',
  },
];

export const TERRAIN_ZONES: TerrainZone[] = [
  {
    id: 'pesisir_laut',
    name: 'Wilayah Pesisir & Laut Kepulauan',
    shortLabel: 'Pesisir & Laut',
    examples: ['Kepulauan Maluku', 'Pesisir Sulawesi', 'Pesisir Pantura/Selatan'],
    dioramaPath: 'terrains/pesisir_laut.png',
    professionCutoutPath: 'cutouts/profesi/nelayan.png',
    coords: [250, 680],
    livelihoods: [
      'Nelayan tangkap',
      'Petani tambak garam',
      'Pembudidaya rumput laut & mutiara',
      'Pengolah ikan & pemandu wisata bahari',
    ],
    workTools: ['Perahu layar / motor', 'Jaring & pancing', 'Rakit budidaya rumput laut', 'Tambak penguapan garam'],
    naturalProducts: ['Ikan segar & udang', 'Garam laut', 'Rumput laut & mutiara', 'Terumbu karang wisata'],
    geographicReason: 'Sekitar 2/3 wilayah Indonesia berupa lautan tropis hangat dengan garis pantai sangat panjang.',
    geographicImpacts: {
      economy: 'Jalur rempah dan hasil perikanan laut melimpah.',
      culture: 'Akulturasi budaya maritim dan tradisi gotong royong bahari.',
      transport: 'Mengandalkan kapal feri, speedboat antar-pulau, dan perahu nelayan.',
    },
  },
  {
    id: 'dataran_rendah',
    name: 'Dataran Rendah Subur',
    shortLabel: 'Dataran Rendah',
    examples: ['Pantura Jawa', 'Sumatra Selatan', 'Sulawesi Selatan'],
    dioramaPath: 'terrains/dataran_rendah.png',
    professionCutoutPath: 'cutouts/profesi/petani_padi.png',
    coords: [200, 385],
    livelihoods: [
      'Petani padi & palawija',
      'Peternak unggas & sapi',
      'Pekerja industri & perdagangan',
      'Penyedia jasa & transportasi darat',
    ],
    workTools: ['Traktor & cangkul', 'Saluran irigasi sawah', 'Kendaraan angkut hasil panen'],
    naturalProducts: ['Beras & jagung', 'Kedelai & tebu', 'Daging & telur ternak'],
    geographicReason: 'Tanah aluvial yang rata, curah hujan cukup, dan kemudahan akses jalan raya.',
    geographicImpacts: {
      economy: 'Sentra lumbung pangan nasional dan pusat perdagangan barang.',
      culture: 'Tradisi panen raya (sedekah bumi) dan kuliner berbasis beras.',
      transport: 'Menggunakan jalan raya, angkutan umum, dan jalur kereta api.',
    },
  },
  {
    id: 'dataran_tinggi',
    name: 'Dataran Tinggi & Pegunungan Vulkanik',
    shortLabel: 'Dataran Tinggi',
    examples: ['Dieng (Jateng)', 'Bandung/Lembang', 'Batu (Malang)', 'Tanah Karo (Sumut)'],
    dioramaPath: 'terrains/dataran_tinggi.png',
    professionCutoutPath: 'cutouts/profesi/pekebun_teh.png',
    coords: [190, 345],
    livelihoods: [
      'Pekebun teh, kopi & cengkeh',
      'Petani sayuran dataran tinggi',
      'Peternak sapi perah',
      'Pelaku wisata alam pegunungan',
    ],
    workTools: ['Keranjang petik teh', 'Terasering lereng bukit', 'Alat perah susu'],
    naturalProducts: ['Daun teh & biji kopi', 'Kentang, kubis, wortel', 'Susu segar'],
    geographicReason: 'Suhu udara sejuk dan tanah vulkanik subur akibat rangkaian gunung api.',
    geographicImpacts: {
      economy: 'Komoditas perkebunan ekspor (kopi, teh, rempah) dan agrowisata.',
      culture: 'Rumah berdinding rapat penghangat suhu dan pakaian berlapis.',
      transport: 'Jalan berkelok pegunungan dengan kendaraan angkut hasil kebun.',
    },
  },
  {
    id: 'sungai_rawa',
    name: 'Aliran Sungai Besar & Rawa',
    shortLabel: 'Sungai & Rawa',
    examples: ['Banjarmasin (Kalimantan)', 'Palembang (Sumsel)', 'Asmat (Papua)'],
    dioramaPath: 'terrains/sungai_rawa.png',
    professionCutoutPath: 'cutouts/profesi/pedagang_terapung.png',
    coords: [295, 455],
    livelihoods: [
      'Pedagang pasar terapung',
      'Pengrajin rotan & kayu',
      'Penyedia transportasi sungai (klotok)',
      'Nelayan perairan tawar',
    ],
    workTools: ['Perahu sampan / klotok', 'Bubu ikan air tawar', 'Anyaman rotan'],
    naturalProducts: ['Ikan sungai (patin, gabus)', 'Hasil kebun pasar terapung', 'Kerajinan rotan'],
    geographicReason: 'Curah hujan tropis tinggi membentuk sungai-sungai lebar yang menjadi urat nadi warga.',
    geographicImpacts: {
      economy: 'Perdagangan tradisional di atas air (pasar terapung).',
      culture: 'Rumah panggung tepi sungai dan gotong royong menjaga aliran air.',
      transport: 'Perahu motor klotok dan jembatan gantung antar-kampung.',
    },
  },
  {
    id: 'selat_pelabuhan',
    name: 'Jalur Pelayaran & Selat Strategis',
    shortLabel: 'Selat & Pelabuhan',
    examples: ['Selat Malaka', 'Batam', 'Tanjung Priok', 'Makassar'],
    dioramaPath: 'terrains/selat_pelabuhan.png',
    professionCutoutPath: 'cutouts/profesi/nakhoda_pelabuhan.png',
    coords: [330, 290],
    livelihoods: [
      'Nakhoda & awak kapal',
      'Pekerja pelabuhan & bongkar muat',
      'Petugas logistik ekspor-impor',
      'Pelaku usaha jasa maritim',
    ],
    workTools: ['Kapal kargo & pinisi', 'Crane peti kemas', 'Radar navigasi selat'],
    naturalProducts: ['Jasa distribusi perdagangan', 'Komoditas ekspor rempah & hasil bumi'],
    geographicReason: 'Posisi silang di antara Samudra Hindia dan Samudra Pasifik dilalui kapal dagang dunia.',
    geographicImpacts: {
      economy: 'Pusat bongkar muat ekspor-impor dan jasa pelabuhan internasional.',
      culture: 'Kota pelabuhan multikultural dengan beragam bahasa dan kuliner.',
      transport: 'Kapal peti kemas, feri penumpang, dan pelabuhan udara penghubung.',
    },
  },
];

export const LIFE_ASPECTS: LifeAspectInfo[] = [
  {
    id: 'ekonomi',
    title: 'Aspek Ekonomi & Perdagangan',
    shortLabel: 'Ekonomi',
    cutoutPath: 'cutouts/budaya/pasar_pelabuhan.png',
    causeChain: [
      'Posisi silang di jalur pelayaran Asia–Australia',
      'Pelabuhan Nusantara ramai disinggahi kapal dagang dunia',
      'Ekspor-impor hasil bumi, rempah, perikanan & pariwisata berkembang pesat',
    ],
    summary:
      'Letak strategis di persimpangan dua samudra menjadikan Indonesia pusat perdagangan maritim serta lumbung sumber daya alam tropis.',
    advantage: 'Jalur perdagangan internasional ramai, kaya komoditas rempah, hasil laut, dan wisata alam.',
    challenge: 'Perlu mengawasi perairan luas dari pencurian ikan (illegal fishing) dan menjaga kualitas produk lokal.',
    mapFocusCoords: [320, 310],
  },
  {
    id: 'sosial_budaya',
    title: 'Aspek Sosial & Keragaman Budaya (Kebinekaan)',
    shortLabel: 'Sosial & Budaya',
    cutoutPath: 'cutouts/budaya/festival_budaya.png',
    causeChain: [
      'Interaksi pelaut & pedagang berbagai bangsa sejak masa lampau',
      'Terjadi akulturasi bahasa serapan, kuliner rempah, seni & busana adat',
      'Melahirkan masyarakat majemuk yang menjunjung gotong royong & toleransi',
    ],
    summary:
      'Pertemuan budaya di pelabuhan dan kondisi kepulauan yang beragam membentuk kekayaan suku, bahasa, kuliner, serta semangat kebinekaan.',
    advantage: 'Kaya ragam budaya, kuliner rempah, seni musik/tari, serta sikap ramah dan terbuka.',
    challenge: 'Perlu melestarikan budaya dan bahasa daerah agar tidak tergerus budaya asing.',
    mapFocusCoords: [215, 395],
  },
  {
    id: 'transportasi',
    title: 'Aspek Transportasi & Komunikasi',
    shortLabel: 'Transportasi',
    cutoutPath: 'cutouts/elemen/kapal_pinisi.png',
    causeChain: [
      'Wilayah berupa ribuan pulau yang dipisahkan selat dan laut',
      'Kebutuhan menghubungkan antarpulau untuk distribusi logistik & warga',
      'Berkembangnya kapal feri, kapal kargo, pesawat perintis & jaringan digital',
    ],
    summary:
      'Sebagai negara kepulauan, Indonesia memadukan transportasi darat, laut (tol laut), dan udara agar seluruh daerah terhubung.',
    advantage: 'Mendorong kemajuan teknologi pelayaran, pelabuhan, serta konektivitas udara antar-pulau.',
    challenge: 'Biaya pengiriman ke pulau terpencil lebih tinggi dan jadwal pelayaran bergantung cuaca laut.',
    mapFocusCoords: [275, 590],
  },
  {
    id: 'lingkungan',
    title: 'Aspek Lingkungan & Pola Adaptasi Permukiman',
    shortLabel: 'Adaptasi Lingkungan',
    cutoutPath: 'cutouts/budaya/rumah_adaptasi.png',
    causeChain: [
      'Iklim tropis bercurah hujan tinggi, wilayah sungai & pesisir kepulauan',
      'Masyarakat menyesuaikan bentuk rumah dan pola hidup dengan alam',
      'Tercipta rumah panggung tahan pasang air & atap miring penahan hujan lebat',
    ],
    summary:
      'Rumah adat Nusantara (rumah panggung, atap miring tinggi, bahan kayu/bambu) merupakan bukti kecerdasan warga beradaptasi dengan alam tropis.',
    advantage: 'Rumah sejuk alami, tahan banjir pasang, dan selaras dengan lingkungan sekitar.',
    challenge: 'Kewaspadaan terhadap cuaca ekstrem musim hujan, gelombang tinggi, dan sampah laut.',
    mapFocusCoords: [320, 465],
  },
];

export const MY_REGION_PRESETS: Record<
  MyRegionTerrainId,
  {
    label: string;
    livelihoodOptions: string[];
    cultureFoodOptions: string[];
    transportOptions: string[];
  }
> = {
  pesisir: {
    label: 'Pesisir & Pulau',
    livelihoodOptions: [
      'Nelayan tangkap & pengolah ikan laut',
      'Pembudidaya rumput laut & petani garam',
      'Pemandu wisata bahari & pelaut',
    ],
    cultureFoodOptions: [
      'Masakan ikan bakar/kuah kuning berbumbu rempah & tradisi gotong royong melaut',
      'Festival perahu hias & kerajinan kerang pesisir',
    ],
    transportOptions: [
      'Perahu motor, kapal feri antar-pulau, dan jalan pesisir',
      'Kapal pelayaran rakyat & pelabuhan lokal',
    ],
  },
  dataran_rendah: {
    label: 'Dataran Rendah',
    livelihoodOptions: [
      'Petani padi/palawija, pedagang pasar, dan pekerja jasa',
      'Peternak sapi/unggas dan pelaku usaha rumahan',
    ],
    cultureFoodOptions: [
      'Kuliner berbahan beras/umbi dengan bumbu rempah serta tradisi syukuran panen',
      'Kehidupan kampung beragam suku yang saling membantu (gotong royong)',
    ],
    transportOptions: [
      'Jalan raya beraspal, angkutan umum, sepeda motor, dan kereta api',
      'Jalur darat penghubung antarkota yang mudah diakses',
    ],
  },
  dataran_tinggi: {
    label: 'Dataran Tinggi',
    livelihoodOptions: [
      'Pekebun teh, kopi, cengkeh, dan petani sayuran sejuk',
      'Peternak sapi perah dan pemandu wisata alam',
    ],
    cultureFoodOptions: [
      'Minuman hangat rempah/kopi/teh lokal dan rumah berdinding hangat',
      'Gotong royong merawat terasering lereng bukit',
    ],
    transportOptions: [
      'Jalan berkelok perbukitan dengan kendaraan angkut hasil kebun',
      'Angkutan desa pegunungan menuju pasar kota',
    ],
  },
  tepi_sungai: {
    label: 'Tepi Sungai Besar',
    livelihoodOptions: [
      'Pedagang pasar terapung, nelayan air tawar, dan pengrajin rotan',
      'Penyedia jasa perahu klotok & pekebun tepian sungai',
    ],
    cultureFoodOptions: [
      'Rumah panggung kayu menghadap sungai & olahan ikan air tawar',
      'Budaya jual beli di atas perahu yang rukun dan ramah',
    ],
    transportOptions: [
      'Perahu sampan, kapal klotok sungai, dan jembatan penghubung',
      'Kombinasi jalur sungai dan jalan papan tepi air',
    ],
  },
};

export const DEFAULT_ANALYSIS_CARD: StudentAnalysisCard = {
  studentName: '',
  myRegionTerrain: 'dataran_rendah',
  livelihoodFocus: MY_REGION_PRESETS.dataran_rendah.livelihoodOptions[0],
  cultureFoodFocus: MY_REGION_PRESETS.dataran_rendah.cultureFoodOptions[0],
  transportFocus: MY_REGION_PRESETS.dataran_rendah.transportOptions[0],
};
