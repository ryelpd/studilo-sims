import type {
  CulturalItem,
  HistoricalEra,
  HistoricalSite,
  PreservationScene,
  RegionPreset,
  StoryboardDocument,
  StorySticker,
  TimelineScenario,
} from '../types/heritage';

export function assetUrl(relPath: string): string {
  const base = import.meta.env.BASE_URL || '/';
  return `${base.endsWith('/') ? base : `${base}/`}assets/${relPath}`;
}

export const ERA_META: Record<
  HistoricalEra,
  { label: string; shortLabel: string; color: string; bg: string; desc: string }
> = {
  kerajaan: {
    label: 'Era Kerajaan Nusantara',
    shortLabel: 'Kerajaan',
    color: '#9a3412',
    bg: '#ffedd5',
    desc: 'Candi, prasasti, keraton, masjid kuno, dan pelabuhan dagang Hindu–Buddha & Islam.',
  },
  kolonial: {
    label: 'Era Kolonial & Perjuangan',
    shortLabel: 'Perjuangan',
    color: '#1e40af',
    bg: '#dbeafe',
    desc: 'Benteng pertahanan, stasiun/gedung tua, rumah singgah tokoh, dan monumen pahlawan lokal.',
  },
  tradisional: {
    label: 'Permukiman & Kearifan Adat',
    shortLabel: 'Kearifan Adat',
    color: '#166534',
    bg: '#dcfce7',
    desc: 'Kampung adat, lumbung pangan tradisional, pasar rakyat, dan sistem pengairan leluhur.',
  },
};

export const REGION_PRESETS: RegionPreset[] = [
  {
    id: 'sumatra',
    name: 'Sumatra',
    shortName: 'Sumatra',
    subtitle: 'Minangkabau, Aceh & Jalur Selat Malaka',
    mapX: 9,
    mapY: 57,
    dioramaBg: 'dioramas/sumatra/bg.png',
    dioramaFg: 'dioramas/sumatra/fg.png',
    accentColor: '#b45309',
  },
  {
    id: 'jawa',
    name: 'Jawa',
    shortName: 'Jawa',
    subtitle: 'Candi, Keraton & Perjuangan Kemerdekaan',
    mapX: 34,
    mapY: 83,
    dioramaBg: 'dioramas/jawa/bg.png',
    dioramaFg: 'dioramas/jawa/fg.png',
    accentColor: '#9a3412',
  },
  {
    id: 'kalimantan',
    name: 'Kalimantan',
    shortName: 'Kalimantan',
    subtitle: 'Kerajaan Kutai & Peradaban Sungai Mahakam',
    mapX: 33,
    mapY: 26,
    dioramaBg: 'dioramas/kalimantan/bg.png',
    dioramaFg: 'dioramas/kalimantan/fg.png',
    accentColor: '#15803d',
  },
  {
    id: 'sulawesi',
    name: 'Sulawesi',
    shortName: 'Sulawesi',
    subtitle: 'Pelaut Pinisi, Benteng & Tanah Toraja',
    mapX: 64,
    mapY: 32,
    dioramaBg: 'dioramas/sulawesi/bg.png',
    dioramaFg: 'dioramas/sulawesi/fg.png',
    accentColor: '#0369a1',
  },
  {
    id: 'bali-nusra',
    name: 'Bali & Nusa Tenggara',
    shortName: 'Bali–Nusra',
    subtitle: 'Pura, Subak & Harmoni Kepulauan Timur',
    mapX: 56,
    mapY: 87,
    dioramaBg: 'dioramas/bali-nusra/bg.png',
    dioramaFg: 'dioramas/bali-nusra/fg.png',
    accentColor: '#a21caf',
  },
  {
    id: 'maluku-papua',
    name: 'Maluku & Papua',
    shortName: 'Maluku–Papua',
    subtitle: 'Kepulauan Rempah & Lembah Baliem',
    mapX: 84,
    mapY: 73,
    dioramaBg: 'dioramas/maluku-papua/bg.png',
    dioramaFg: 'dioramas/maluku-papua/fg.png',
    accentColor: '#0f766e',
  },
];

export const HISTORICAL_SITES: HistoricalSite[] = [
  // SUMATRA
  {
    id: 'site_istano_pagaruyung',
    name: 'Istano Basa Pagaruyung',
    regionId: 'sumatra',
    era: 'kerajaan',
    type: 'Istana & Rumah Adat Kerajaan',
    approxPeriod: 'Abad ke-14 (Kerajaan Pagaruyung)',
    heroOrFigure: 'Adityawarman & Tokoh Adat Minangkabau',
    historicalClue:
      'Pusat pemerintahan Kerajaan Pagaruyung yang melambangkan sistem kekerabatan matrilineal dan musyawarah mufakat masyarakat Minangkabau.',
    locationLabel: 'Tanah Datar, Sumatera Barat',
    x: 13,
    y: 44,
    cutoutImage: 'cutouts/rumah-gadang.png',
  },
  {
    id: 'site_masjid_baiturrahman',
    name: 'Masjid Raya Baiturrahman',
    regionId: 'sumatra',
    era: 'kolonial',
    type: 'Bangunan Ibadah & Saksi Perjuangan',
    approxPeriod: '1612 M — Dibangun kembali 1879 M',
    heroOrFigure: 'Sultan Iskandar Muda & Pejuang Aceh',
    historicalClue:
      'Menjadi pusat ilmu agama sekaligus benteng semangat rakyat Aceh saat mempertahankan daerahnya dari penjajahan.',
    locationLabel: 'Banda Aceh, Aceh',
    x: 6,
    y: 26,
  },
  {
    id: 'site_nagari_pariangan',
    name: 'Nagari Tuo Pariangan',
    regionId: 'sumatra',
    era: 'tradisional',
    type: 'Permukiman Kampung Adat',
    approxPeriod: 'Tradisi Leluhur Minangkabau',
    heroOrFigure: 'Datuk Tantejo Gurhano',
    historicalClue:
      'Salah satu kampung tertua di lereng Gunung Marapi yang menjaga rumah adat bergonjong, surau, dan sawah bertingkat secara turun-temurun.',
    locationLabel: 'Lereng Gunung Marapi, Sumatera Barat',
    x: 20,
    y: 57,
    cutoutImage: 'cutouts/rumah-gadang.png',
  },

  // JAWA
  {
    id: 'site_candi_borobudur',
    name: 'Candi Borobudur',
    regionId: 'jawa',
    era: 'kerajaan',
    type: 'Peninggalan Candi Batu Andesit',
    approxPeriod: 'Abad ke-8 hingga ke-9 M (Dinasti Syailendra)',
    heroOrFigure: 'Raja Samaratungga & Arsitek Gunadharma',
    historicalClue:
      'Monumen Buddha terbesar di dunia yang relief batunya merekam kehidupan sehari-hari, kapal layar, alat musik, dan ajaran kebajikan leluhur.',
    locationLabel: 'Magelang, Jawa Tengah',
    x: 34,
    y: 72,
    cutoutImage: 'cutouts/gamelan.png',
  },
  {
    id: 'site_benteng_vredeburg',
    name: 'Benteng Vredeburg',
    regionId: 'jawa',
    era: 'kolonial',
    type: 'Benteng & Museum Perjuangan',
    approxPeriod: '1760 M — Saksi Serangan Umum 1 Maret 1949',
    heroOrFigure: 'Sri Sultan Hamengkubuwono IX & Jenderal Soedirman',
    historicalClue:
      'Dahulu benteng pengawas kolonial, kini menjadi museum sejarah yang menceritakan perjuangan rakyat mempertahankan kemerdekaan RI.',
    locationLabel: 'Kota Yogyakarta, DIY',
    x: 41,
    y: 74,
    cutoutImage: 'cutouts/rumah-joglo.png',
  },
  {
    id: 'site_kampung_batik_laweyan',
    name: 'Kampung Batik & Pasar Tradisional',
    regionId: 'jawa',
    era: 'tradisional',
    type: 'Kawasan Pengrajin & Pasar Rakyat',
    approxPeriod: 'Abad ke-16 hingga Kini',
    heroOrFigure: 'Ki Ageng Henis & Pengrajin Batik Rakyat',
    historicalClue:
      'Kawasan bersejarah tempat tradisi membatik tulis dengan canting dan pewarna alami diwariskan lintas generasi.',
    locationLabel: 'Surakarta, Jawa Tengah',
    x: 27,
    y: 68,
    cutoutImage: 'cutouts/batik-parang.png',
  },

  // KALIMANTAN
  {
    id: 'site_prasasti_yupa',
    name: 'Prasasti Yupa Kerajaan Kutai',
    regionId: 'kalimantan',
    era: 'kerajaan',
    type: 'Prasasti Batu Beraksara Pallawa',
    approxPeriod: 'Abad ke-4 M (Kerajaan Hindu Tertua di Nusantara)',
    heroOrFigure: 'Raja Mulawarman',
    historicalClue:
      'Tujuh tiang batu bertulis yang membuktikan adanya kerajaan tertua di Indonesia di tepian Sungai Mahakam dengan tradisi kedermawanan.',
    locationLabel: 'Muara Kaman, Kalimantan Timur',
    x: 49,
    y: 45,
  },
  {
    id: 'site_benteng_madang',
    name: 'Jejak Perjuangan Pangeran Antasari',
    regionId: 'kalimantan',
    era: 'kolonial',
    type: 'Situs Perjuangan & Monumen Pahlawan',
    approxPeriod: '1859–1862 M (Perang Banjar)',
    heroOrFigure: 'Pangeran Antasari',
    historicalClue:
      'Mengenang semboyan "Haram Manyarah Waja Sampai Kaputing" dalam perjuangan rakyat Kalimantan mempertahankan kedaulatan tanah air.',
    locationLabel: 'Banjar & Hulu Sungai, Kalimantan',
    x: 41,
    y: 51,
  },
  {
    id: 'site_rumah_lamin_pampang',
    name: 'Kampung Adat Lamin Pampang',
    regionId: 'kalimantan',
    era: 'tradisional',
    type: 'Rumah Panjang & Permukiman Sungai',
    approxPeriod: 'Tradisi Suku Dayak Kenyah',
    heroOrFigure: 'Tetua Adat Dayak Kenyah',
    historicalClue:
      'Rumah panjang panggung dari kayu ulin tahan air yang menaungi puluhan keluarga dalam semangat kebersamaan menjaga hutan dan sungai.',
    locationLabel: 'Samarinda, Kalimantan Timur',
    x: 47,
    y: 35,
  },

  // SULAWESI
  {
    id: 'site_benteng_somba_opu',
    name: 'Benteng Somba Opu & Fort Rotterdam',
    regionId: 'sulawesi',
    era: 'kolonial',
    type: 'Benteng Pertahanan Maritim',
    approxPeriod: 'Abad ke-16 hingga ke-17 M',
    heroOrFigure: 'Sultan Hasanuddin ("Ayam Jantan dari Timur")',
    historicalClue:
      'Pusat pertahanan Kerajaan Gowa-Tallo yang berani melawan monopoli perdagangan rempah VOC di perairan Indonesia timur.',
    locationLabel: 'Makassar & Gowa, Sulawesi Selatan',
    x: 55,
    y: 61,
    cutoutImage: 'cutouts/perahu-pinisi.png',
  },
  {
    id: 'site_pelabuhan_paotere',
    name: 'Pelabuhan Tradisional Pinisi',
    regionId: 'sulawesi',
    era: 'kerajaan',
    type: 'Pelabuhan Dagang & Galangan Perahu',
    approxPeriod: 'Abad ke-14 hingga Kini',
    heroOrFigure: 'Pelaut Bugis–Makassar & Konjo',
    historicalClue:
      'Saksi kejayaan maritim Nusantara tempat perahu layar Pinisi berlabuh menghubungkan perdagangan antar-pulau hingga mancanegara.',
    locationLabel: 'Bulukumba & Makassar, Sulawesi Selatan',
    x: 61,
    y: 54,
    cutoutImage: 'cutouts/perahu-pinisi.png',
  },
  {
    id: 'site_kete_kesu',
    name: 'Kampung Adat Kete Kesu (Tongkonan)',
    regionId: 'sulawesi',
    era: 'tradisional',
    type: 'Kampung Adat & Lumbung Padi Alang',
    approxPeriod: 'Diwariskan lebih dari 400 tahun',
    heroOrFigure: 'Leluhur Masyarakat Toraja',
    historicalClue:
      'Deretan rumah adat Tongkonan beratap melengkung dan lumbung padi Alang yang melambangkan gotong royong serta penghormatan kepada leluhur.',
    locationLabel: 'Toraja Utara, Sulawesi Selatan',
    x: 57,
    y: 46,
  },

  // BALI & NUSA TENGGARA
  {
    id: 'site_pura_besakih',
    name: 'Kompleks Pura Besakih',
    regionId: 'bali-nusra',
    era: 'kerajaan',
    type: 'Cagar Budaya & Pura Bersejarah',
    approxPeriod: 'Abad ke-8 hingga ke-14 M',
    heroOrFigure: 'Rsi Markandeya & Kerajaan Gelgel',
    historicalClue:
      'Pura terbesar di lereng Gunung Agung yang mencerminkan harmoni manusia, alam, dan Sang Pencipta (Tri Hita Karana).',
    locationLabel: 'Karangasem, Bali',
    x: 47,
    y: 75,
  },
  {
    id: 'site_puputan_margarana',
    name: 'Taman Pujaan Bangsa Margarana',
    regionId: 'bali-nusra',
    era: 'kolonial',
    type: 'Monumen Perjuangan Daerah',
    approxPeriod: '20 November 1946',
    heroOrFigure: 'I Gusti Ngurah Rai',
    historicalClue:
      'Mengenang keberanian pasukan Ciung Wanara mempertahankan kemerdekaan di Bali dengan semangat pantang menyerah.',
    locationLabel: 'Tabanan, Bali',
    x: 54,
    y: 77,
  },
  {
    id: 'site_subak_jatiluwih',
    name: 'Sistem Pengairan Subak & Kampung Sasak',
    regionId: 'bali-nusra',
    era: 'tradisional',
    type: 'Kearifan Pengairan & Lumbung Tradisional',
    approxPeriod: 'Abad ke-9 hingga Kini (Warisan Dunia UNESCO)',
    heroOrFigure: 'Petani Subak & Masyarakat Adat Nusra',
    historicalClue:
      'Sistem pembagian air sawah terasering yang adil dan demokratis berdasarkan musyawarah petani sejak ratusan tahun lalu.',
    locationLabel: 'Bali & Lombok–NTT',
    x: 62,
    y: 77,
    cutoutImage: 'cutouts/sasando.png',
  },

  // MALUKU & PAPUA
  {
    id: 'site_kesultanan_ternate',
    name: 'Kedaton Kesultanan Ternate & Tidore',
    regionId: 'maluku-papua',
    era: 'kerajaan',
    type: 'Istana Kerajaan Rempah Nusantara',
    approxPeriod: 'Abad ke-13 hingga ke-16 M',
    heroOrFigure: 'Sultan Baabullah & Sultan Nuku',
    historicalClue:
      'Pusat perdagangan cengkih dan pala dunia yang membuat Kepulauan Maluku dikenal hingga Eropa dan Asia.',
    locationLabel: 'Ternate & Tidore, Maluku Utara',
    x: 72,
    y: 43,
  },
  {
    id: 'site_benteng_belgica',
    name: 'Benteng Belgica & Situs Pattimura',
    regionId: 'maluku-papua',
    era: 'kolonial',
    type: 'Benteng Bersejarah & Perjuangan Rakyat',
    approxPeriod: '1611 M — Perlawanan 1817',
    heroOrFigure: 'Kapitan Pattimura & Martha Christina Tiahahu',
    historicalClue:
      'Saksi perjuangan rakyat Maluku melawan monopoli rempah dan penjajahan demi menjaga martabat daerahnya.',
    locationLabel: 'Banda Neira & Saparua, Maluku',
    x: 75,
    y: 56,
  },
  {
    id: 'site_lembah_baliem',
    name: 'Kampung Honai Lembah Baliem',
    regionId: 'maluku-papua',
    era: 'tradisional',
    type: 'Permukiman Adat & Tradisi Bakar Batu',
    approxPeriod: 'Kearifan Leluhur Pegunungan Tengah Papua',
    heroOrFigure: 'Masyarakat Adat Dani, Lani & Yali',
    historicalClue:
      'Rumah kayu bundar beratap jerami yang menjaga kehangatan di pegunungan tinggi serta tradisi Bakar Batu sebagai simbol persaudaraan.',
    locationLabel: 'Jayawijaya, Papua Pegunungan',
    x: 91,
    y: 62,
    cutoutImage: 'cutouts/honai-tifa.png',
  },
];

export const CULTURAL_ITEMS: CulturalItem[] = [
  // ==================== WARISAN BUDAYA BENDA (TANGIBLE — 12 ITEM) ====================
  // SUMATRA
  {
    id: 'cult_rumah_gadang',
    name: 'Rumah Gadang',
    regionId: 'sumatra',
    regionLabel: 'Sumatera Barat',
    category: 'benda',
    compareGroup: 'rumah',
    image: 'cutouts/rumah-gadang.png',
    shortDesc: 'Rumah adat Minangkabau beratap melengkung runcing (gonjong) bagai tanduk kerbau.',
    lensAsalBahan:
      'Dibangun dari kayu juha/surian yang kuat, tiang penyangga di atas batu sandi (tanpa paku besi), serta atap ijuk alami yang awet puluhan tahun.',
    lensMaknaKearifan:
      'Struktur panggung di atas batu sandi membuatnya lentur dan tahan guncangan gempa! Atap melengkung ke atas melambangkan semangat mencapai cita-cita luhur.',
    lensAkulturasi:
      'Motif ukiran flora di dinding kayunya memadukan filosofi alam Minangkabau ("Alam Takambang Jadi Guru") dengan sentuhan seni kaligrafi Islam.',
    presentDayImpact:
      'Menjadi ikon arsitektur gedung publik di Sumatera Barat sekaligus inspirasi desain bangunan ramah gempa.',
  },
  {
    id: 'cult_songket_palembang',
    name: 'Kain Songket Palembang',
    regionId: 'sumatra',
    regionLabel: 'Sumatera Selatan',
    category: 'benda',
    compareGroup: 'kain',
    image: 'cutouts/songket-palembang.png',
    shortDesc: 'Kain tenun mewah khas Palembang dengan benang emas dan motif geometris warisan Sriwijaya.',
    lensAsalBahan:
      'Ditenun manual menggunakan benang sutra halus berpadu benang emas atau perak di atas alat tenun tradisional (gedogan) selama berminggu-minggu.',
    lensMaknaKearifan:
      'Motif bunga tanjung, pucuk rebung, dan bintang berantai melambangkan keramahan, harapan tumbuh tinggi, dan penghormatan kepada tamu.',
    lensAkulturasi:
      'Lahir dari jalur perdagangan maritim Kerajaan Sriwijaya yang mempertemukan penenun Melayu dengan sutra Tiongkok serta benang emas India.',
    presentDayImpact:
      'Menjadi busana kebanggaan upacara adat, penggerak ekonomi perajin tenun Palembang, dan inspirasi fesyen modern Indonesia.',
  },

  // JAWA
  {
    id: 'cult_rumah_joglo',
    name: 'Rumah Joglo',
    regionId: 'jawa',
    regionLabel: 'Jawa Tengah & DIY',
    category: 'benda',
    compareGroup: 'rumah',
    image: 'cutouts/rumah-joglo.png',
    shortDesc: 'Rumah tradisional Jawa dengan atap menjulang di tengah ditopang empat tiang utama (Soko Guru).',
    lensAsalBahan:
      'Menggunakan kayu jati tua yang kokoh, genteng tanah liat bakar untuk meredam panas tropis, dan sistem sambungan pasak kayu tanpa paku.',
    lensMaknaKearifan:
      'Bagian Pendopo di depan sengaja dibuat terbuka luas tanpa dinding sebagai simbol keramahan, musyawarah warga, dan tempat berkesenian bersama.',
    lensAkulturasi:
      'Bentuk atap tajug/limasnya mewarisi arsitektur candi dan masjid kuno Nusantara, lalu berkembang bersama seni ukir keraton dan unsur kolonial pada jendela.',
    presentDayImpact:
      'Masih digunakan sebagai balai pertemuan desa, sanggar seni, sekolah, dan ruang keluarga yang sejuk alami.',
  },
  {
    id: 'cult_angklung',
    name: 'Angklung Sunda',
    regionId: 'jawa',
    regionLabel: 'Jawa Barat',
    category: 'benda',
    compareGroup: 'musik',
    image: 'cutouts/angklung.png',
    shortDesc: 'Alat musik bambu khas Sunda yang dimainkan dengan digoyangkan secara berkelompok.',
    lensAsalBahan:
      'Terbuat dari bambu hitam (awi wulung) atau bambu putih pilihan yang dipanen pada waktu tertentu lalu dikeringkan agar nadanya jernih.',
    lensMaknaKearifan:
      'Satu angklung hanya berbunyi satu nada! Agar tercipta lagu yang indah, semua pemain harus bekerja sama, saling mendengarkan, dan kompak.',
    lensAkulturasi:
      'Dahulu bernada pentatonis untuk upacara panen padi, lalu dikembangkan Daeng Soetigna menjadi nada diatonis sehingga dapat memainkan lagu dari seluruh dunia.',
    presentDayImpact:
      'Diakui UNESCO sebagai Warisan Budaya Takbenda Dunia dan menjadi ekstrakurikuler favorit anak SD untuk melatih kerja sama tim.',
    audioInstrument: 'angklung',
  },
  {
    id: 'cult_batik',
    name: 'Kain Batik Nusantara',
    regionId: 'jawa',
    regionLabel: 'Jawa & Pesisir Nusantara',
    category: 'benda',
    compareGroup: 'kain',
    image: 'cutouts/batik-parang.png',
    shortDesc: 'Kain bermotif indah yang dilukis dengan malam (lilin panas) menggunakan canting.',
    lensAsalBahan:
      'Kain katun/sutra, lilin lebah (malam), dan pewarna alami seperti kulit kayu soga (cokelat), daun indigofera (biru), serta kunyit (kuning).',
    lensMaknaKearifan:
      'Motif Parang melambangkan ombak samudra yang tak pernah berhenti—mengajarkan ketekunan, kesabaran, dan pantang menyerah.',
    lensAkulturasi:
      'Batik Pesisir (Pekalongan, Cirebon, Lasem) memadukan motif lokal Nusantara dengan warna cerah dan corak burung/bunga dari budaya Tionghoa, Arab, dan Eropa.',
    presentDayImpact:
      'Dipakai siswa setiap hari Batik di sekolah, menggerakkan UMKM pengrajin lokal, dan menjadi identitas bangsa Indonesia.',
  },
  {
    id: 'cult_gamelan',
    name: 'Seperangkat Gamelan',
    regionId: 'jawa',
    regionLabel: 'Jawa & Bali',
    category: 'benda',
    compareGroup: 'musik',
    image: 'cutouts/gamelan.png',
    shortDesc: 'Ansambel musik perunggu (saron, bonang, gong, kendang) yang mengalun harmonis.',
    lensAsalBahan:
      'Ditempa dari perpaduan logam tembaga dan timah (perunggu) serta rangka kayu berukir tangan.',
    lensMaknaKearifan:
      'Setiap instrumen punya peran berbeda—tidak ada yang saling menonjolkan diri, melatih rasa saling menghormati dan harmoni sosial.',
    lensAkulturasi:
      'Berkembang sejak era relief Candi Borobudur hingga menjadi media dakwah lembut Wali Songo pada era Islam di Jawa.',
    presentDayImpact:
      'Menjadi pengiring pertunjukan wayang, tari daerah, serta dipelajari hingga perguruan tinggi di berbagai negara.',
    audioInstrument: 'gamelan',
  },

  // KALIMANTAN
  {
    id: 'cult_rumah_lamin',
    name: 'Rumah Lamin Dayak',
    regionId: 'kalimantan',
    regionLabel: 'Kalimantan Timur',
    category: 'benda',
    compareGroup: 'rumah',
    image: 'cutouts/rumah-lamin.png',
    shortDesc: 'Rumah panjang panggung dari kayu ulin yang dapat menampung puluhan keluarga bersama-sama.',
    lensAsalBahan:
      'Dibangun dari kayu ulin (kayu besi Kalimantan) yang makin keras jika terkena air sungai, dihiasi ukiran burung enggang dan naga.',
    lensMaknaKearifan:
      'Hidup bersama di satu rumah panjang mengajarkan rasa senasib sepenanggungan, saling melindungi, dan menjaga kelestarian hutan Kalimantan.',
    lensAkulturasi:
      'Ornamen warna merah, kuning, hitam, dan putih di dinding Lamin mencerminkan keselarasan budaya Dayak dengan alam sungai dan perdagangan lokal.',
    presentDayImpact:
      'Menjadi balai adat tempat festival budaya Kalimantan Timur sekaligus simbol kebersamaan masyarakat Dayak.',
  },
  {
    id: 'cult_talawang_mandau',
    name: 'Perisai Talawang & Mandau',
    regionId: 'kalimantan',
    regionLabel: 'Kalimantan Tengah & Timur',
    category: 'benda',
    compareGroup: 'kain',
    image: 'cutouts/talawang-mandau.png',
    shortDesc: 'Perisai kayu berukir motif kamang-enggang dan kriya pusaka kebanggaan masyarakat Dayak.',
    lensAsalBahan:
      'Talawang diukir dari kayu pelantan yang ringan namun liat, dicat warna alami; sarung Mandau dihiasi anyaman rotan dan manik-manik.',
    lensMaknaKearifan:
      'Motif ukiran burung enggang dan sulur melambangkan perlindungan, keberanian membela kebenaran, serta penghormatan kepada leluhur.',
    lensAkulturasi:
      'Keterampilan menempa logam dan mengukir kayu berkembang lewat pertukaran keahlian antar-sub suku sepanjang sungai-sungai besar Borneo.',
    presentDayImpact:
      'Kini dilestarikan sebagai properti tari tradisional, karya seni kriya museum, dan cenderamata budaya khas Kalimantan.',
  },

  // SULAWESI
  {
    id: 'cult_pinisi',
    name: 'Perahu Pinisi',
    regionId: 'sulawesi',
    regionLabel: 'Sulawesi Selatan',
    category: 'benda',
    compareGroup: 'maritim',
    image: 'cutouts/perahu-pinisi.png',
    shortDesc: 'Kapal layar kayu dua tiang tujuh layar kebanggaan pelaut Bugis–Makassar.',
    lensAsalBahan:
      'Kayu besi (bitti) dan jati yang dirakit menggunakan teknik pasak kayu presisi oleh para panrita lopi (ahli pembuat kapal tradisional).',
    lensMaknaKearifan:
      'Tujuh helai layarnya melambangkan ketangguhan nenek moyang mengarungi tujuh samudra dan semangat gotong royong saat mendorong perahu ke laut.',
    lensAkulturasi:
      'Menggabungkan lambung perahu tradisional Nusantara dengan sistem layar sekunar hasil interaksi pelayaran lintas samudra.',
    presentDayImpact:
      'Seni pembuatan perahu Pinisi diakui UNESCO dan menjadi simbol kejayaan maritim serta wisata bahari Indonesia.',
  },
  {
    id: 'cult_tongkonan',
    name: 'Rumah Adat Tongkonan',
    regionId: 'sulawesi',
    regionLabel: 'Toraja, Sulawesi Selatan',
    category: 'benda',
    compareGroup: 'rumah',
    image: 'cutouts/tongkonan.png',
    shortDesc: 'Rumah adat Toraja beratap melengkung megah seperti perahu dan dihiasi ukiran Passura.',
    lensAsalBahan:
      'Disusun dari kayu uru lokal dan atap susunan bilah bambu tebal yang diikat rapi tanpa paku besi, dilengkapi lumbung padi (Alang) di depannya.',
    lensMaknaKearifan:
      'Kata "tongkon" berarti duduk bermusyawarah—Tongkonan adalah pusat berkumpul keluarga besar untuk mempererat ikatan persaudaraan.',
    lensAkulturasi:
      'Bentuk atapnya mengingatkan pada perahu leluhur pelaut Austronesia yang menetap dan beradaptasi di dataran tinggi Toraja.',
    presentDayImpact:
      'Menjadi ikon warisan arsitektur dunia di Sulawesi Selatan serta daya tarik utama wisata budaya Toraja.',
  },

  // BALI & NUSA TENGGARA
  {
    id: 'cult_sasando',
    name: 'Sasando Pulau Rote',
    regionId: 'bali-nusra',
    regionLabel: 'Pulau Rote, NTT',
    category: 'benda',
    compareGroup: 'musik',
    image: 'cutouts/sasando.png',
    shortDesc: 'Alat musik petik berdawai dengan resonator berbentuk kipas dari daun lontar khas Pulau Rote.',
    lensAsalBahan:
      'Tabung tengah dari bambu lokal, dawai halus, dan wadah gema (haik) dari anyaman daun pohon lontar yang melimpah di Nusa Tenggara Timur.',
    lensMaknaKearifan:
      'Pemanfaatan pohon lontar menunjukkan kecerdasan masyarakat Rote mengolah sumber daya alam sekitar tanpa merusak lingkungan.',
    lensAkulturasi:
      'Konsep alat musik petik tradisional bertemu dengan penyempurnaan tangga nada modern sehingga kini juga hadir dalam versi akustik dan elektrik.',
    presentDayImpact:
      'Menjadi kebanggaan pariwisata budaya NTT dan dimainkan musisi muda Indonesia di panggung internasional.',
    audioInstrument: 'sasando',
  },

  // MALUKU & PAPUA
  {
    id: 'cult_honai_tifa',
    name: 'Rumah Honai & Tifa',
    regionId: 'maluku-papua',
    regionLabel: 'Papua & Maluku',
    category: 'benda',
    compareGroup: 'rumah',
    image: 'cutouts/honai-tifa.png',
    shortDesc: 'Rumah bundar beratap jerami hangat dari Lembah Baliem bersama alat musik perkusi Tifa.',
    lensAsalBahan:
      'Honai menggunakan kayu lokal dan atap ilalang tebal; Tifa diukir dari batang kayu lenggua berlubang dengan membran kulit alami.',
    lensMaknaKearifan:
      'Bentuk bundar tanpa jendela lebar menjaga suhu dalam Honai tetap hangat saat malam dingin di pegunungan Papua.',
    lensAkulturasi:
      'Irama Tifa menyatukan berbagai komunitas di Maluku dan Papua dalam upacara adat, penyambutan tamu, hingga pentas seni nasional.',
    presentDayImpact:
      'Menginspirasi arsitektur ramah iklim pegunungan dan menjadi simbol persaudaraan masyarakat timur Indonesia.',
    audioInstrument: 'tifa',
  },

  // ==================== WARISAN BUDAYA TAK BENDA (INTANGIBLE — 12 ITEM) ====================
  // SUMATRA
  {
    id: 'cult_tari_saman',
    name: 'Tari Saman Aceh',
    regionId: 'sumatra',
    regionLabel: 'Gayo Lues, Aceh',
    category: 'tak_benda',
    compareGroup: 'tari',
    image: 'cutouts/tari-saman.png',
    shortDesc: 'Tarian "Seribu Tangan" tanpa alat musik yang mengandalkan kekompakan tepukan dan syair.',
    lensAsalBahan:
      'Tidak memakai instrumen musik eksternal—seluruh irama lahir dari tepukan tangan, tepukan dada, petikan jari, dan lantunan syair bahasa Gayo.',
    lensMaknaKearifan:
      'Gerakan serempak dengan tempo makin cepat melatih konsentrasi, persatuan, sopan santun, dan saling percaya dalam satu barisan.',
    lensAkulturasi:
      'Dikembangkan Syekh Saman dengan memadukan seni gerak masyarakat Gayo dan syair nasihat kebaikan dalam tradisi Islam.',
    presentDayImpact:
      'Diakui UNESCO sebagai Warisan Budaya Takbenda Dunia dan menjadi pentas seni favorit pelajar dari SD hingga perguruan tinggi.',
    audioInstrument: 'tifa',
  },
  {
    id: 'cult_rendang_bajamba',
    name: 'Rendang & Makan Bajamba',
    regionId: 'sumatra',
    regionLabel: 'Sumatera Barat',
    category: 'tak_benda',
    compareGroup: 'kuliner',
    image: 'cutouts/rendang-bajamba.png',
    shortDesc: 'Keahlian memasak rempah berjam-jam dan tradisi makan bersama dalam satu nampan besar.',
    lensAsalBahan:
      'Menggunakan santan kelapa segar, lengkuas, serai, kunyit, jahe, dan cabai lokal yang dimasak sabar hingga meresap dan tahan lama.',
    lensMaknaKearifan:
      'Memasak Rendang mengajarkan kesabaran dan ketekunan; tradisi Makan Bajamba mengajarkan kesetaraan dan kebersamaan tanpa membeda-bedakan.',
    lensAkulturasi:
      'Teknik memasak rempah Minangkabau berpadu dengan rempah-rempah jalur perdagangan Samudra Hindia sehingga cita rasanya mendunia.',
    presentDayImpact:
      'Dikenal sebagai salah satu kuliner terenak di dunia, menggerakkan ribuan UMKM rumah makan Padang, dan mempererat acara keluarga.',
  },

  // JAWA
  {
    id: 'cult_wayang_kulit',
    name: 'Wayang Kulit & Seni Pedalangan',
    regionId: 'jawa',
    regionLabel: 'Jawa Tengah, DIY & Jawa Timur',
    category: 'tak_benda',
    compareGroup: 'tari',
    image: 'cutouts/wayang-kulit.png',
    shortDesc: 'Pertunjukan tutur bayangan oleh seorang Dalang diiringi gamelan berisi kisah budi pekerti.',
    lensAsalBahan:
      'Memadukan seni pahat kulit, nyanyian sinden, alunan gamelan, cahaya lampu blencong, serta kecakapan bercerita sang Dalang.',
    lensMaknaKearifan:
      'Lakon wayang mengajarkan nilai kejujuran, keberanian, kebijaksanaan, dan kasih sayang melalui tokoh ksatria dan punakawan yang jenaka.',
    lensAkulturasi:
      'Mengadaptasi epos Ramayana dan Mahabharata dari India dengan tokoh asli Nusantara (Semar, Gareng, Petruk, Bagong) serta pesan moral Wali Songo.',
    presentDayImpact:
      'Diakui UNESCO dan kini hadir juga dalam format wayang cilik, komik anak, serta animasi edukatif sekolah.',
    audioInstrument: 'gamelan',
  },
  {
    id: 'cult_kuliner_tumpeng',
    name: 'Tradisi Tumpeng & Kenduri',
    regionId: 'jawa',
    regionLabel: 'Jawa & Nusantara',
    category: 'tak_benda',
    compareGroup: 'kuliner',
    image: 'cutouts/kuliner-nusantara.png',
    shortDesc: 'Keahlian mengolah nasi kuning berbentuk kerucut gunung beserta lauk untuk syukuran bersama.',
    lensAsalBahan:
      'Beras lokal, kunyit alami, santan, daun pandan, sayuran urap, serta tampah anyaman bambu beralas daun pisang ramah lingkungan.',
    lensMaknaKearifan:
      'Puncak kerucut Tumpeng melambangkan rasa syukur kepada Tuhan, sedangkan ragam lauk di sekelilingnya melambangkan kerukunan warga.',
    lensAkulturasi:
      'Tradisi pemuliaan gunung sebagai sumber kesuburan leluhur berpadu indah dengan doa syukur bersama masyarakat masa kini.',
    presentDayImpact:
      'Hadir di perayaan ulang tahun sekolah, Hari Kemerdekaan 17 Agustus, dan syukuran warga di seluruh Indonesia.',
  },

  // KALIMANTAN
  {
    id: 'cult_tari_hudoq',
    name: 'Tari Hudoq & Upacara Panen',
    regionId: 'kalimantan',
    regionLabel: 'Kalimantan Timur',
    category: 'tak_benda',
    compareGroup: 'tari',
    image: 'cutouts/tari-hudoq.png',
    shortDesc: 'Tarian syukur panen padi masyarakat Dayak Bahau dan Modang dengan topeng ukir dan jubah daun pisang.',
    lensAsalBahan:
      'Kostum memanfaatkan daun pisang segar yang disuwir rapi dan topeng kayu ukiran tangan, diiringi tabuhan gong serta gendang.',
    lensMaknaKearifan:
      'Mencerminkan rasa syukur petani atas kesuburan tanah serta harapan agar tanaman padi terjaga dari hama dan membawa kesejahteraan desa.',
    lensAkulturasi:
      'Kini dipentaskan dalam Festival Hudoq Cross Border yang menyatukan beragam sub-suku Kalimantan dan tamu dari berbagai daerah.',
    presentDayImpact:
      'Memperkuat pelestarian pertanian ramah alam dan menjadi agenda wisata budaya tahunan kebanggaan Kalimantan Timur.',
    audioInstrument: 'tifa',
  },
  {
    id: 'cult_pasar_terapung',
    name: 'Tradisi Pasar Terapung Banjar',
    regionId: 'kalimantan',
    regionLabel: 'Banjarmasin, Kalimantan Selatan',
    category: 'tak_benda',
    compareGroup: 'kuliner',
    image: 'cutouts/pasar-terapung.png',
    shortDesc: 'Budaya jual-beli pagi hari di atas perahu Jukung lengkap dengan topi lebar Tanggui dan bahasa Banjar.',
    lensAsalBahan:
      'Menggunakan perahu kayu Jukung, hasil kebun lokal (jeruk, pisang, kue wadai), dan topi daun nipah (Tanggui) peneduh terik matahari.',
    lensMaknaKearifan:
      'Mengajarkan kejujuran dalam berdagang ("Bapanduk" / tukar-menukar hasil panen) serta kepedulian menjaga sungai tetap bersih dan mengalir.',
    lensAkulturasi:
      'Tumbuh sejak masa Kesultanan Banjar abad ke-16 ketika sungai menjadi jalur transportasi dan pertemuan warga pedalaman dengan pesisir.',
    presentDayImpact:
      'Menjadi ikon unik "Kota Seribu Sungai" Banjarmasin, menggerakkan ekonomi ibu-ibu perajin, dan wisata edukasi sungai.',
  },

  // SULAWESI
  {
    id: 'cult_tari_pakarena',
    name: 'Tari Kipas Pakarena',
    regionId: 'sulawesi',
    regionLabel: 'Gowa & Makassar, Sulawesi Selatan',
    category: 'tak_benda',
    compareGroup: 'tari',
    image: 'cutouts/tari-tradisional.png',
    shortDesc: 'Tarian lembut dengan ayunan kipas yang melambangkan kesantunan dan keteguhan hati masyarakat Gowa.',
    lensAsalBahan:
      'Penari mengenakan baju Bodo warna cerah dan sarung sutra lipa sabbe, mengayunkan kipas dengan iringan tabuhan Gandrang (gendang) dinamis.',
    lensMaknaKearifan:
      'Gerak yang lembut namun berirama cepat pada musiknya mengajarkan bahwa manusia harus tetap tenang, santun, dan sabar menghadapi tantangan.',
    lensAkulturasi:
      'Berawal dari kisah rakyat Tumanurung di Kerajaan Gowa lalu berkembang menjadi tarian penyambutan tamu kehormatan lintas budaya.',
    presentDayImpact:
      'Diajarkan di sanggar tari anak di Sulawesi Selatan dan sering mewakili budaya Indonesia di pentas internasional.',
    audioInstrument: 'gamelan',
  },
  {
    id: 'cult_gotong_royong',
    name: 'Tradisi Mapalus & Gotong Royong',
    regionId: 'sulawesi',
    regionLabel: 'Minahasa & Seluruh Nusantara',
    category: 'tak_benda',
    compareGroup: 'tari',
    image: 'cutouts/gotong-royong.png',
    shortDesc: 'Kebiasaan tolong-menolong bersama (Mapalus, Huyula, Sambatan, Ngayah) tanpa pamrih.',
    lensAsalBahan:
      'Tidak berwujud benda fisik, melainkan hidup dalam musyawarah warga, sapaan sopan bahasa daerah, dan kerja bakti bersama tetangga.',
    lensMaknaKearifan:
      'Pekerjaan berat seperti memanen ladang, memindahkan rumah, atau membersihkan lingkungan menjadi ringan saat dikerjakan bersama.',
    lensAkulturasi:
      'Nilai gotong royong menyatukan masyarakat dari berbagai suku dan agama yang tinggal berdampingan di desa maupun kota di Indonesia.',
    presentDayImpact:
      'Terlihat nyata saat piket kelas, kerja bakti lingkungan RT, dan saling membantu teman tanpa membedakan latar belakang.',
    audioInstrument: 'angklung',
  },

  // BALI & NUSA TENGGARA
  {
    id: 'cult_subak_kecak',
    name: 'Sistem Subak & Tari Kecak Bali',
    regionId: 'bali-nusra',
    regionLabel: 'Bali',
    category: 'tak_benda',
    compareGroup: 'tari',
    image: 'cutouts/tari-kecak.png',
    shortDesc: 'Kearifan pembagian air sawah terasering (Subak) dan paduan suara "Cak" serempak penuh energi.',
    lensAsalBahan:
      'Subak memadukan saluran irigasi alami dan musyawarah petani; Tari Kecak menggunakan harmoni suara puluhan penari duduk melingkar.',
    lensMaknaKearifan:
      'Berlandaskan filosofi Tri Hita Karana: menjaga keseimbangan hubungan manusia dengan Tuhan, sesama manusia, dan alam sekitar.',
    lensAkulturasi:
      'Tari Kecak memadukan ritual suara tradisional Sanghyang Bali dengan kisah Ramayana yang memikat penonton dari seluruh dunia.',
    presentDayImpact:
      'Subak diakui sebagai Warisan Dunia UNESCO dan menjadi teladan pengelolaan air pertanian yang adil dan berkelanjutan.',
    audioInstrument: 'gamelan',
  },
  {
    id: 'cult_tenun_ikat_ntt',
    name: 'Seni Tenun Ikat & Tutur Nusa Tenggara',
    regionId: 'bali-nusra',
    regionLabel: 'Sumba, Flores & Lombok (NTT/NTB)',
    category: 'tak_benda',
    compareGroup: 'kain',
    image: 'cutouts/tenun-ikat.png',
    shortDesc: 'Pengetahuan mengikat benang, meracik pewarna akar alami, dan menuturkan cerita lewat motif tenun.',
    lensAsalBahan:
      'Kapas dipintal tangan lalu dicelup pewarna akar mengkudu (merah bata), daun nila (biru tua), dan kunyit dalam proses yang ramah lingkungan.',
    lensMaknaKearifan:
      'Setiap motif kuda, ayam, atau pohon kehidupan menyimpan doa keselamatan, keberanian, dan catatan sejarah keluarga penenun.',
    lensAkulturasi:
      'Motif pesisir Nusa Tenggara turut merekam interaksi pelayaran Nusantara sambil tetap mempertahankan ciri khas setiap pulau.',
    presentDayImpact:
      'Menjadi sumber penghidupan penting bagi kelompok ibu-ibu penenun desa serta kebanggaan wastra Indonesia di dunia.',
    audioInstrument: 'sasando',
  },

  // MALUKU & PAPUA
  {
    id: 'cult_pela_gandong',
    name: 'Tradisi Pela Gandong & Lagu Daerah',
    regionId: 'maluku-papua',
    regionLabel: 'Maluku & Maluku Utara',
    category: 'tak_benda',
    compareGroup: 'musik',
    image: 'cutouts/pela-gandong.png',
    shortDesc: 'Ikatan persaudaraan adat lintas kampung & agama di Maluku bersama nyanyian rakyat Rasa Sayange.',
    lensAsalBahan:
      'Diwariskan lewat janji persaudaraan lisan antar-negeri (desa), jamuan hasil rempah cengkih-pala, serta lagu dan pantun gembira.',
    lensMaknaKearifan:
      'Mengajarkan bahwa semua warga adalah saudara sekandung ("Gandong") yang wajib saling membantu membangun rumah ibadah dan sekolah bersama.',
    lensAkulturasi:
      'Menjadi contoh nyata bagaimana sejarah panjang Kepulauan Rempah melahirkan budaya toleransi dan persatuan yang sangat kuat.',
    presentDayImpact:
      'Menjaga kerukunan masyarakat Maluku hingga kini dan lagu "Rasa Sayange" dinyanyikan anak-anak SD di seluruh Indonesia.',
    audioInstrument: 'tifa',
  },
  {
    id: 'cult_noken_bakar_batu',
    name: 'Anyaman Noken & Tradisi Bakar Batu',
    regionId: 'maluku-papua',
    regionLabel: 'Papua',
    category: 'tak_benda',
    compareGroup: 'kuliner',
    image: 'cutouts/noken-papua.png',
    shortDesc: 'Keahlian merajut tas serat kulit kayu Noken yang disandang di kepala serta pesta persaudaraan Bakar Batu.',
    lensAsalBahan:
      'Noken dirajut dari serat kulit kayu pohon genemo/anggrek hutan; Bakar Batu memasak ubi, keladi, dan sayuran menggunakan panas batu sungai alami.',
    lensMaknaKearifan:
      'Noken melambangkan kemandirian dan kehidupan yang subur; Bakar Batu adalah simbol syukur, perdamaian, dan berbagi makanan bagi seluruh warga.',
    lensAkulturasi:
      'Kini motif Noken ikut memadukan warna-warna ceria modern sambil tetap mempertahankan teknik rajutan tradisional warisan mama-mama Papua.',
    presentDayImpact:
      'Noken diakui UNESCO sebagai Warisan Budaya Takbenda Dunia dan menjadi tas ramah lingkungan kebanggaan masyarakat Papua.',
    audioInstrument: 'tifa',
  },
];

export const TIMELINE_SCENARIOS: TimelineScenario[] = [
  {
    id: 'arsitektur',
    title: 'Arsitektur & Bangunan Sekitar',
    shortTitle: '1. Arsitektur',
    subtitle: 'Dari keraton & masjid kuno → cagar budaya, museum hidup, dan inspirasi gedung modern.',
    duluImage: 'timeline/arsitektur-dulu.png',
    kiniImage: 'timeline/arsitektur-kini.png',
    duluBadge: 'Masa Lalu (Abad ke-19)',
    kiniBadge: 'Masa Kini (Cagar Budaya Hidup)',
    hotspots: [
      {
        id: 'hs_ars_1',
        label: 'Gerbang Keraton & Masjid Tua',
        x: 34,
        y: 44,
        pastCause: 'Dahulu dibangun sebagai pusat pemerintahan kerajaan, tempat ibadah, dan ruang berkumpul rakyat.',
        presentEffect: 'Kini dilestarikan sebagai cagar budaya, museum edukasi pelajar, dan inspirasi ornamen gedung pemerintahan daerah.',
      },
      {
        id: 'hs_ars_2',
        label: 'Alun-Alun & Beringin Kembar',
        x: 68,
        y: 58,
        pastCause: 'Dahulu menjadi ruang terbuka rakyat bertemu pemimpin serta pasar musiman.',
        presentEffect: 'Kini menjadi taman kota hijau yang teduh, tempat olahraga keluarga, dan pusat festival budaya daerah.',
      },
    ],
  },
  {
    id: 'toponimi',
    title: 'Nama Tempat (Toponimi), Bahasa & Identitas',
    shortTitle: '2. Nama Tempat',
    subtitle: 'Bagaimana peristiwa sejarah & pahlawan daerah diabadikan menjadi nama jalan dan kota.',
    duluImage: 'timeline/toponimi-dulu.png',
    kiniImage: 'timeline/toponimi-kini.png',
    duluBadge: 'Masa Lalu (Era Perjuangan 1940-an)',
    kiniBadge: 'Masa Kini (Identitas Kota)',
    hotspots: [
      {
        id: 'hs_top_1',
        label: 'Stasiun & Gapura Lama',
        x: 30,
        y: 42,
        pastCause: 'Dahulu menjadi saksi pergerakan pejuang daerah dan pusat pertemuan warga antar-kota.',
        presentEffect: 'Kini diabadikan sebagai nama jalan pahlawan, nama kecamatan, dan monumen kebanggaan warga setempat.',
      },
      {
        id: 'hs_top_2',
        label: 'Papan Jalan & Kosakata Lokal',
        x: 69,
        y: 62,
        pastCause: 'Nama pohon khas, sungai, atau tokoh leluhur dipakai warga untuk menandai wilayah.',
        presentEffect: 'Hingga hari ini anak-anak memakai nama jalan dan sapaan bahasa daerah tersebut setiap berangkat sekolah.',
      },
    ],
  },
  {
    id: 'ekonomi',
    title: 'Mata Pencaharian, Kuliner & Kerajinan',
    shortTitle: '3. Kuliner & UMKM',
    subtitle: 'Dari jalur rempah & perajin tradisional → sentra kuliner khas, UMKM kreatif, dan wisata budaya.',
    duluImage: 'timeline/ekonomi-dulu.png',
    kiniImage: 'timeline/ekonomi-kini.png',
    duluBadge: 'Masa Lalu (Pasar Rempah & Perajin)',
    kiniBadge: 'Masa Kini (Sentra UMKM & Wisata)',
    hotspots: [
      {
        id: 'hs_eko_1',
        label: 'Bengkel Batik & Tenun Leluhur',
        x: 28,
        y: 56,
        pastCause: 'Dahulu warga menenun kain dan membatik di beranda rumah tepi sungai untuk kebutuhan adat.',
        presentEffect: 'Kini berkembang menjadi galeri UMKM kreatif yang menyerap tenaga kerja lokal dan menarik wisatawan.',
      },
      {
        id: 'hs_eko_2',
        label: 'Jalur Perahu Rempah',
        x: 68,
        y: 50,
        pastCause: 'Perdagangan rempah mempertemukan bumbu lokal dengan bahan makanan dari berbagai pulau.',
        presentEffect: 'Melahirkan kuliner khas daerah yang terkenal hingga seluruh Indonesia dan menambah penghasilan warga.',
      },
    ],
  },
  {
    id: 'kebinekaan',
    title: 'Kebinekaan & Gotong Royong Masyarakat',
    shortTitle: '4. Kebinekaan',
    subtitle: 'Dari perjumpaan lintas suku di pelabuhan sejarah → budaya toleransi & gotong royong hari ini.',
    duluImage: 'timeline/kebinekaan-dulu.png',
    kiniImage: 'timeline/kebinekaan-kini.png',
    duluBadge: 'Masa Lalu (Pelabuhan Lintas Budaya)',
    kiniBadge: 'Masa Kini (Toleransi & Gotong Royong)',
    hotspots: [
      {
        id: 'hs_keb_1',
        label: 'Rumah Ibadah Berdampingan',
        x: 38,
        y: 42,
        pastCause: 'Pelabuhan dagang Nusantara menerima pendatang dari berbagai suku dan agama dengan terbuka.',
        presentEffect: 'Kini menjadi teladan hidup rukun, saling menghormati hari besar, dan menjaga keamanan bersama.',
      },
      {
        id: 'hs_keb_2',
        label: 'Kerja Bakti Warga & Pelajar',
        x: 67,
        y: 66,
        pastCause: 'Semangat bersatu saat perjuangan kemerdekaan membiasakan warga saling menolong.',
        presentEffect: 'Terus hidup sebagai gotong royong membersihkan lingkungan RT, menanam pohon, dan piket sekolah.',
      },
    ],
  },
];

export const PRESERVATION_SCENES: PreservationScene[] = [
  {
    id: 'candi',
    title: 'Candi & Bangunan Tua',
    subtitle: 'Warisan Budaya Benda (Situs Bersejarah)',
    awalImage: 'preservation/candi-awal.png',
    terawatImage: 'preservation/candi-terawat.png',
    lestari30Image: 'preservation/candi-lestari30.png',
    rentan10Image: 'preservation/candi-rentan10.png',
    lapukImage: 'preservation/candi-lapuk.png',
    depthImage: 'preservation/candi-depth.png',
    keptActions: [
      'Tidak mencoret atau memanjat batu candi saat berkunjung.',
      'Ikut menjaga kebersihan taman situs dan membuang sampah pada tempatnya.',
      'Mengunjungi museum/cagar budaya bersama sekolah dan keluarga.',
    ],
    neglectRisks: [
      'Coretan vandalisme dan lumut tebal merusak ukiran relief bersejarah.',
      'Batu retak, ditumbuhi semak liar, dan situs tidak lagi dikenal generasi muda.',
    ],
  },
  {
    id: 'sanggar',
    title: 'Tari & Musik Daerah',
    subtitle: 'Warisan Budaya Tak Benda (Seni Pertunjukan)',
    awalImage: 'preservation/sanggar-awal.png',
    terawatImage: 'preservation/sanggar-terawat.png',
    lestari30Image: 'preservation/sanggar-lestari30.png',
    rentan10Image: 'preservation/sanggar-rentan10.png',
    lapukImage: 'preservation/sanggar-lapuk.png',
    depthImage: 'preservation/sanggar-depth.png',
    keptActions: [
      'Mengikuti ekstrakurikuler tari, angklung, atau gamelan di sekolah.',
      'Menonton dan mengapresiasi pentas seni tradisional daerah.',
      'Mendokumentasikan pertunjukan budaya lewat cerita dan foto positif.',
    ],
    neglectRisks: [
      'Sanggar seni sepi karena tidak ada generasi muda yang mau belajar.',
      'Alat musik tradisional terbengkalai dan gerak tari perlahan dilupakan.',
    ],
  },
  {
    id: 'kampung',
    title: 'Bahasa & Kuliner Daerah',
    subtitle: 'Warisan Budaya Tak Benda (Identitas Sehari-hari)',
    awalImage: 'preservation/kampung-awal.png',
    terawatImage: 'preservation/kampung-terawat.png',
    lestari30Image: 'preservation/kampung-lestari30.png',
    rentan10Image: 'preservation/kampung-rentan10.png',
    lapukImage: 'preservation/kampung-lapuk.png',
    depthImage: 'preservation/kampung-depth.png',
    keptActions: [
      'Menggunakan sapaan bahasa daerah dengan sopan di rumah dan lingkungan.',
      'Bangga menikmati jajanan & kuliner khas daerah serta mengenalkannya ke teman.',
      'Menuliskan cerita rakyat dan resep tradisi keluarga agar tetap lestari.',
    ],
    neglectRisks: [
      'Kosakata bahasa daerah jarang dituturkan anak-anak hingga terancam punah.',
      'Kedai kuliner tradisional dan kerajinan keluarga tutup karena sepi peminat.',
    ],
  },
];

export const STORY_STICKERS: StorySticker[] = [
  { id: 'st_student', label: 'Penjelajah SD', image: 'cutouts/anak-sd-penjelajah.png' },
  { id: 'st_gotong', label: 'Gotong Royong', image: 'cutouts/gotong-royong.png' },
  { id: 'st_gadang', label: 'Rumah Gadang', image: 'cutouts/rumah-gadang.png' },
  { id: 'st_joglo', label: 'Rumah Joglo', image: 'cutouts/rumah-joglo.png' },
  { id: 'st_lamin', label: 'Rumah Lamin', image: 'cutouts/rumah-lamin.png' },
  { id: 'st_tongkonan', label: 'Tongkonan', image: 'cutouts/tongkonan.png' },
  { id: 'st_angklung', label: 'Angklung', image: 'cutouts/angklung.png' },
  { id: 'st_sasando', label: 'Sasando', image: 'cutouts/sasando.png' },
  { id: 'st_batik', label: 'Kain Batik', image: 'cutouts/batik-parang.png' },
  { id: 'st_songket', label: 'Songket', image: 'cutouts/songket-palembang.png' },
  { id: 'st_tenun', label: 'Tenun Ikat', image: 'cutouts/tenun-ikat.png' },
  { id: 'st_pinisi', label: 'Perahu Pinisi', image: 'cutouts/perahu-pinisi.png' },
  { id: 'st_wayang', label: 'Wayang Kulit', image: 'cutouts/wayang-kulit.png' },
  { id: 'st_saman', label: 'Tari Saman', image: 'cutouts/tari-saman.png' },
  { id: 'st_kecak', label: 'Tari Kecak', image: 'cutouts/tari-kecak.png' },
  { id: 'st_hudoq', label: 'Tari Hudoq', image: 'cutouts/tari-hudoq.png' },
  { id: 'st_tari', label: 'Tari Pakarena', image: 'cutouts/tari-tradisional.png' },
  { id: 'st_gamelan', label: 'Gamelan', image: 'cutouts/gamelan.png' },
  { id: 'st_kuliner', label: 'Tumpeng', image: 'cutouts/kuliner-nusantara.png' },
  { id: 'st_rendang', label: 'Rendang', image: 'cutouts/rendang-bajamba.png' },
  { id: 'st_jukung', label: 'Pasar Terapung', image: 'cutouts/pasar-terapung.png' },
  { id: 'st_noken', label: 'Noken Papua', image: 'cutouts/noken-papua.png' },
  { id: 'st_honai', label: 'Honai & Tifa', image: 'cutouts/honai-tifa.png' },
];

export const STORY_BACKDROPS = [
  { id: 'bd_jawa', label: 'Lanskap Candi & Sawah', image: 'dioramas/jawa/bg.png' },
  { id: 'bd_sumatra', label: 'Lanskap Bukit Barisan', image: 'dioramas/sumatra/bg.png' },
  { id: 'bd_sulawesi', label: 'Pelabuhan Pinisi', image: 'dioramas/sulawesi/bg.png' },
  { id: 'bd_bali', label: 'Sawah Subak & Pura', image: 'dioramas/bali-nusra/bg.png' },
  { id: 'bd_terawat', label: 'Situs Candi Terawat', image: 'preservation/candi-terawat.png' },
  { id: 'bd_lapuk', label: 'Situs Jika Diabaikan', image: 'preservation/candi-lapuk.png' },
  { id: 'bd_sanggar', label: 'Pendopo Sanggar Seni', image: 'preservation/sanggar-terawat.png' },
  { id: 'bd_kebinekaan', label: 'Taman Kebinekaan Kini', image: 'timeline/kebinekaan-kini.png' },
];

export const QUICK_BUBBLE_PROMPTS = [
  'Ayo kita jaga warisan daerah ini!',
  'Wah, indah sekali budaya Nusantara!',
  'Jangan dicoret-coret atau dirusak ya!',
  'Aku bangga belajar seni & tradisi daerah!',
];

export const DEFAULT_STORYBOARD: StoryboardDocument = {
  module_id: 'IPAS-SD5-SEJARAH-DAERAHKU-2D',
  studentName: '',
  regionName: 'Daerahku, Indonesia',
  title: 'Cara Aku Menjaga Warisan Budaya Daerahku',
  panels: [
    {
      panelNo: 1,
      stage: 'Kenalan',
      promptHint: 'Warisan budaya/sejarah apa yang ada di daerahku?',
      backdrop: 'dioramas/jawa/bg.png',
      caption: 'Di daerahku ada bangunan bersejarah, kain batik, dan seni musik tradisional yang sangat indah.',
      stickers: [
        { uid: 'init_1a', stickerId: 'st_student', x: 24, y: 68, scale: 1.0 },
        { uid: 'init_1b', stickerId: 'st_joglo', x: 72, y: 62, scale: 1.05 },
      ],
      bubbles: [
        { uid: 'bub_1a', text: 'Yuk kenali peninggalan sejarah di daerahku!', x: 38, y: 24, variant: 'speech' },
      ],
    },
    {
      panelNo: 2,
      stage: 'Keistimewaan',
      promptHint: 'Mengapa warisan ini penting dan berpengaruh bagi kehidupan kami sekarang?',
      backdrop: 'preservation/sanggar-terawat.png',
      caption: 'Warisan budaya mengajarkan nilai gotong royong, menjadi identitas daerah, dan menggerakkan ekonomi warga.',
      stickers: [
        { uid: 'init_2a', stickerId: 'st_tari', x: 34, y: 64, scale: 1.0 },
        { uid: 'init_2b', stickerId: 'st_angklung', x: 72, y: 66, scale: 0.95 },
      ],
      bubbles: [
        { uid: 'bub_2a', text: 'Angklung & tari melatih kekompakan!', x: 52, y: 22, variant: 'speech' },
      ],
    },
    {
      panelNo: 3,
      stage: 'Tantangan',
      promptHint: 'Apa yang bisa membuat warisan ini rusak atau terlupakan?',
      backdrop: 'preservation/candi-lapuk.png',
      caption: 'Jika tidak dirawat, dicoret-coret, atau tidak ada anak muda yang mau belajar, warisan daerah bisa memudar.',
      stickers: [{ uid: 'init_3a', stickerId: 'st_student', x: 28, y: 68, scale: 0.95 }],
      bubbles: [
        { uid: 'bub_3a', text: 'Wah, sayang sekali kalau dibiarkan lapuk!', x: 54, y: 26, variant: 'thought' },
      ],
    },
    {
      panelNo: 4,
      stage: 'Aksiku',
      promptHint: 'Bagaimana cara nyata aku, teman, dan keluargaku menjaganya?',
      backdrop: 'timeline/kebinekaan-kini.png',
      caption: 'Aku ikut belajar seni daerah, memakai batik dengan bangga, menjaga kebersihan situs, dan menceritakannya ke teman!',
      stickers: [
        { uid: 'init_4a', stickerId: 'st_gotong', x: 58, y: 68, scale: 1.1 },
        { uid: 'init_4b', stickerId: 'st_batik', x: 22, y: 68, scale: 0.85 },
      ],
      bubbles: [
        { uid: 'bub_4a', text: 'Ayo kita rawat bersama agar tetap lestari!', x: 52, y: 22, variant: 'speech' },
      ],
    },
  ],
};

export interface StoryTemplatePreset {
  id: string;
  label: string;
  title: string;
  panels: StoryboardDocument['panels'];
}

export const STORY_TEMPLATES: StoryTemplatePreset[] = [
  {
    id: 'tpl_candi',
    label: 'Penjaga Candi Tua',
    title: 'Menjaga Candi & Warisan Daerahku',
    panels: DEFAULT_STORYBOARD.panels,
  },
  {
    id: 'tpl_musik',
    label: 'Harmoni Musik Nusantara',
    title: 'Cerita Angklung, Sasando & Gamelan',
    panels: [
      {
        panelNo: 1,
        stage: 'Kenalan',
        promptHint: 'Warisan budaya/sejarah apa yang ada di daerahku?',
        backdrop: 'preservation/sanggar-terawat.png',
        caption: 'Indonesia kaya alat musik tradisional seperti Angklung dari Jawa Barat, Sasando dari NTT, dan Gamelan.',
        stickers: [
          { uid: 'm1a', stickerId: 'st_angklung', x: 26, y: 66, scale: 1.0 },
          { uid: 'm1b', stickerId: 'st_gamelan', x: 68, y: 68, scale: 1.0 },
        ],
        bubbles: [{ uid: 'mb1', text: 'Setiap daerah punya irama khasnya!', x: 48, y: 22, variant: 'speech' }],
      },
      {
        panelNo: 2,
        stage: 'Keistimewaan',
        promptHint: 'Mengapa warisan ini penting dan berpengaruh bagi kehidupan kami sekarang?',
        backdrop: 'dioramas/bali-nusra/bg.png',
        caption: 'Musik tradisional dimainkan bersama-sama, mengajarkan kerja sama dan membuat acara sekolah semakin meriah.',
        stickers: [
          { uid: 'm2a', stickerId: 'st_sasando', x: 35, y: 64, scale: 1.0 },
          { uid: 'm2b', stickerId: 'st_student', x: 70, y: 66, scale: 0.95, flipX: true },
        ],
        bubbles: [{ uid: 'mb2', text: 'Satu angklung hanya satu nada, harus kompak!', x: 48, y: 22, variant: 'speech' }],
      },
      {
        panelNo: 3,
        stage: 'Tantangan',
        promptHint: 'Apa yang bisa membuat warisan ini rusak atau terlupakan?',
        backdrop: 'preservation/candi-lapuk.png',
        caption: 'Kalau anak-anak tidak pernah mencoba memainkannya, alat musik daerah bisa berdebu dan terlupakan.',
        stickers: [{ uid: 'm3a', stickerId: 'st_student', x: 30, y: 68, scale: 0.95 }],
        bubbles: [{ uid: 'mb3', text: 'Jangan sampai alat musik ini sepi!', x: 52, y: 25, variant: 'thought' }],
      },
      {
        panelNo: 4,
        stage: 'Aksiku',
        promptHint: 'Bagaimana cara nyata aku, teman, dan keluargaku menjaganya?',
        backdrop: 'preservation/sanggar-terawat.png',
        caption: 'Aku ikut latihan musik daerah di sekolah dan mengajak teman-teman tampil di pentas budaya!',
        stickers: [
          { uid: 'm4a', stickerId: 'st_gotong', x: 54, y: 68, scale: 1.08 },
          { uid: 'm4b', stickerId: 'st_saman', x: 24, y: 68, scale: 0.9 },
        ],
        bubbles: [{ uid: 'mb4', text: 'Ayo main musik daerah bersama!', x: 50, y: 20, variant: 'speech' }],
      },
    ],
  },
  {
    id: 'tpl_maritim',
    label: 'Pelaut Pinisi & Kebinekaan',
    title: 'Jejak Maritim & Kerukunan Nusantara',
    panels: [
      {
        panelNo: 1,
        stage: 'Kenalan',
        promptHint: 'Warisan budaya/sejarah apa yang ada di daerahku?',
        backdrop: 'dioramas/sulawesi/bg.png',
        caption: 'Nenek moyang kita pelaut ulung pembuat Perahu Pinisi dan membangun rumah adat Tongkonan serta Rumah Gadang.',
        stickers: [
          { uid: 'p1a', stickerId: 'st_pinisi', x: 32, y: 64, scale: 1.05 },
          { uid: 'p1b', stickerId: 'st_tongkonan', x: 74, y: 64, scale: 0.95 },
        ],
        bubbles: [{ uid: 'pb1', text: 'Hebatnya pelaut Nusantara!', x: 46, y: 20, variant: 'speech' }],
      },
      {
        panelNo: 2,
        stage: 'Keistimewaan',
        promptHint: 'Mengapa warisan ini penting dan berpengaruh bagi kehidupan kami sekarang?',
        backdrop: 'dioramas/sumatra/bg.png',
        caption: 'Pertemuan antar-pulau melahirkan kerukunan, kuliner lezat seperti Rendang & Tumpeng, serta semangat gotong royong.',
        stickers: [
          { uid: 'p2a', stickerId: 'st_gadang', x: 28, y: 64, scale: 0.95 },
          { uid: 'p2b', stickerId: 'st_rendang', x: 68, y: 68, scale: 0.95 },
        ],
        bubbles: [{ uid: 'pb2', text: 'Berbeda daerah, tetap satu keluarga!', x: 52, y: 22, variant: 'speech' }],
      },
      {
        panelNo: 3,
        stage: 'Tantangan',
        promptHint: 'Apa yang bisa membuat warisan ini rusak atau terlupakan?',
        backdrop: 'preservation/candi-lapuk.png',
        caption: 'Jika warga tidak saling menghargai atau mengabaikan warisan leluhur, persatuan dan budaya bisa memudar.',
        stickers: [{ uid: 'p3a', stickerId: 'st_student', x: 30, y: 68, scale: 0.95 }],
        bubbles: [{ uid: 'pb3', text: 'Bagaimana ya cara menjaganya?', x: 52, y: 25, variant: 'thought' }],
      },
      {
        panelNo: 4,
        stage: 'Aksiku',
        promptHint: 'Bagaimana cara nyata aku, teman, dan keluargaku menjaganya?',
        backdrop: 'timeline/kebinekaan-kini.png',
        caption: 'Aku bersikap rukun dengan teman dari mana saja, bangga memakai tenun/batik, dan ikut kerja bakti di sekolah.',
        stickers: [
          { uid: 'p4a', stickerId: 'st_gotong', x: 52, y: 68, scale: 1.15 },
          { uid: 'p4b', stickerId: 'st_tenun', x: 20, y: 68, scale: 0.9 },
        ],
        bubbles: [{ uid: 'pb4', text: 'Bersama kita jaga Nusantara!', x: 52, y: 20, variant: 'speech' }],
      },
    ],
  },
  {
    id: 'tpl_alam',
    label: 'Kampung Adat & Sungai',
    title: 'Menjaga Sungai, Kampung Adat & Kuliner',
    panels: [
      {
        panelNo: 1,
        stage: 'Kenalan',
        promptHint: 'Warisan budaya/sejarah apa yang ada di daerahku?',
        backdrop: 'dioramas/kalimantan/bg.png',
        caption: 'Di daerah sungai Nusantara berdiri Rumah Lamin dan Pasar Terapung yang menjadi pusat kehidupan warga sejak lama.',
        stickers: [],
        bubbles: [{ uid: 'al1', text: 'Sungai adalah urat nadi kampung adat kita!', x: 48, y: 22, variant: 'speech' }],
      },
      {
        panelNo: 2,
        stage: 'Keistimewaan',
        promptHint: 'Mengapa warisan ini penting dan berpengaruh bagi kehidupan kami sekarang?',
        backdrop: 'dioramas/bali-nusra/bg.png',
        caption: 'Sistem pengairan Subak dan gotong royong warga menjaga sawah tetap subur serta melestarikan kuliner lokal.',
        stickers: [],
        bubbles: [{ uid: 'al2', text: 'Harmoni alam dan budaya membawa berkah!', x: 52, y: 22, variant: 'speech' }],
      },
      {
        panelNo: 3,
        stage: 'Tantangan',
        promptHint: 'Apa yang bisa membuat warisan ini rusak atau terlupakan?',
        backdrop: 'preservation/kampung-lapuk.png',
        caption: 'Jika sungai tercemar sampah dan generasi muda tidak mengenal tradisi lokal, kampung budaya bisa menjadi sepi.',
        stickers: [],
        bubbles: [{ uid: 'al3', text: 'Jangan biarkan tradisi kampung kita memudar!', x: 50, y: 24, variant: 'thought' }],
      },
      {
        panelNo: 4,
        stage: 'Aksiku',
        promptHint: 'Bagaimana cara nyata aku, teman, dan keluargaku menjaganya?',
        backdrop: 'preservation/kampung-terawat.png',
        caption: 'Aku menjaga kebersihan lingkungan, bangga menikmati kuliner khas daerah, dan menceritakan sejarahnya kepada teman!',
        stickers: [],
        bubbles: [{ uid: 'al4', text: 'Mari jaga alam dan budaya bersama!', x: 50, y: 22, variant: 'speech' }],
      },
    ],
  },
];
