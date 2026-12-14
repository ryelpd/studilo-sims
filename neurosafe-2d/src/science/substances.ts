/* ============================================================================
 * Katalog zat adiktif (PRD §5 "substance_catalog"). Klasifikasi mengikuti
 * buku IPA SMP Kelas VIII (Narkotika, Psikotropika, Zat Psiko-Aktif Lainnya)
 * dengan catatan regulasi Indonesia (UU 35/2009 Narkotika, UU 5/1997
 * Psikotropika). Bahasa: netral, ilmiah, tanpa glorifikasi.
 * ========================================================================== */

export type Category = 'narkotika' | 'psikotropika' | 'lainnya';
export type NervousEffect = 'stimulan' | 'depresan' | 'halusinogen';

export const CATEGORY: Record<Category, { label: string; short: string; color: string; desc: string }> = {
  narkotika: {
    label: 'Narkotika',
    short: 'Narkotika',
    color: '#b91c1c',
    desc: 'Zat dari tanaman atau sintetis yang dapat menurunkan/mengubah kesadaran, menghilangkan rasa nyeri, dan menimbulkan ketergantungan (UU No. 35 Tahun 2009). Dibagi Golongan I, II, III.',
  },
  psikotropika: {
    label: 'Psikotropika',
    short: 'Psikotropika',
    color: '#7c3aed',
    desc: 'Zat/obat bukan narkotika yang berkhasiat psikoaktif: memengaruhi susunan saraf pusat sehingga mengubah aktivitas mental dan perilaku (UU No. 5 Tahun 1997). Dibagi Golongan I–IV.',
  },
  lainnya: {
    label: 'Zat Psiko-Aktif Lainnya',
    short: 'Zat Lainnya',
    color: '#0f766e',
    desc: 'Zat adiktif di luar narkotika dan psikotropika yang mudah dijumpai dalam produk sehari-hari: kafein, nikotin, alkohol, dan inhalansia.',
  },
};

export const EFFECT: Record<NervousEffect, { label: string; alias: string; color: string; desc: string; gauge: number }> = {
  stimulan: {
    label: 'Stimulan',
    alias: 'Perangsang',
    color: '#dc2626',
    desc: 'Mempercepat kerja saraf pusat: detak jantung naik, tekanan darah naik, rasa waspada semu.',
    gauge: 0.85,
  },
  depresan: {
    label: 'Depresan',
    alias: 'Penenang',
    color: '#2563eb',
    desc: 'Memperlambat kerja saraf pusat: kesadaran dan laju pernapasan menurun, reaksi melambat.',
    gauge: 0.15,
  },
  halusinogen: {
    label: 'Halusinogen',
    alias: 'Pengacau persepsi',
    color: '#c026d3',
    desc: 'Mengacaukan persepsi indra sehingga memicu halusinasi penglihatan/pendengaran dan salah menilai jarak/waktu.',
    gauge: 0.5,
  },
};

export interface Impacts {
  physiological: string[];
  psychological: string[];
  social: string[];
}

export interface Substance {
  id: string;
  name: string;
  category: Category;
  /** golongan menurut undang-undang (narkotika I–III, psikotropika I–IV) */
  golongan?: string;
  /** efek utama; `also` = efek tambahan pada dosis tinggi */
  effect: NervousEffect;
  also?: NervousEffect[];
  sources: string[];
  /** asal: tanaman / sintetis / fermentasi / produk industri */
  origin: string;
  mechanism: string;
  impacts: Impacts;
  /** status hukum / regulasi ringkas */
  legal: string;
  /** pemanfaatan medis terbatas (di bawah pengawasan dokter), jika ada */
  medical?: string;
  /** id gambar di sheet Nano Banana (src/data/layers/zat-*.json) */
  art: string;
}

export const SUBSTANCES: Substance[] = [
  // ---------------------------------------------------------- lainnya ----
  {
    id: 'kafein',
    name: 'Kafein',
    category: 'lainnya',
    effect: 'stimulan',
    sources: ['Kopi', 'Teh', 'Cokelat', 'Minuman berenergi'],
    origin: 'Tanaman (biji kopi, daun teh, biji kakao)',
    mechanism: 'Menghambat reseptor adenosin (sinyal "lelah") sehingga otak terasa lebih terjaga; pemakaian rutin memicu toleransi ringan.',
    impacts: {
      physiological: ['Jantung berdebar & tekanan darah naik bila berlebihan', 'Sulit tidur', 'Asam lambung naik'],
      psychological: ['Gelisah & cemas bila berlebihan', 'Sakit kepala & lesu saat berhenti mendadak'],
      social: ['Ketergantungan kebiasaan "harus ngopi" agar bisa fokus'],
    },
    legal: 'Legal; batasi asupan remaja (± ≤ 100 mg/hari ≈ 1 cangkir kopi).',
    art: 'kopi',
  },
  {
    id: 'nikotin',
    name: 'Nikotin & Tar',
    category: 'lainnya',
    effect: 'stimulan',
    sources: ['Rokok tembakau', 'Rokok elektrik (vape)'],
    origin: 'Tanaman tembakau',
    mechanism: 'Memicu pelepasan dopamin cepat dan menurunkan sensitivitas reseptor asetilkolin-nikotinik; dalam beberapa menit kadar turun sehingga muncul dorongan merokok lagi.',
    impacts: {
      physiological: ['Penyempitan pembuluh darah', 'Peningkatan denyut jantung & tekanan darah', 'Iritasi saluran napas, tar menempel di paru-paru'],
      psychological: ['Gelisah dan sulit fokus saat tidak merokok (putus zat)', 'Ketergantungan perilaku'],
      social: ['Paparan asap rokok pasif bagi keluarga/teman', 'Pemborosan pengeluaran'],
    },
    legal: 'Dilarang dijual kepada anak di bawah 21 tahun (PP 28/2024); dilarang di lingkungan sekolah.',
    art: 'rokok',
  },
  {
    id: 'alkohol',
    name: 'Alkohol (Etanol)',
    category: 'lainnya',
    effect: 'depresan',
    sources: ['Minuman keras / beralkohol hasil fermentasi'],
    origin: 'Fermentasi gula oleh ragi',
    mechanism: 'Memperkuat kerja GABA (sinyal "rem" otak) dan melepas dopamin; refleks, koordinasi, dan penilaian melambat.',
    impacts: {
      physiological: ['Perlemakan hati → hepatitis → sirosis', 'Kerusakan sel saraf & gangguan memori', 'Gangguan lambung & jantung'],
      psychological: ['Emosi labil & agresif', 'Depresi', 'Hilang kendali diri'],
      social: ['Kecelakaan lalu lintas', 'Perkelahian & konflik keluarga'],
    },
    legal: 'Terlarang dijual kepada anak di bawah 21 tahun; peredaran diawasi ketat.',
    art: 'alkohol',
  },
  {
    id: 'inhalansia',
    name: 'Inhalansia',
    category: 'lainnya',
    effect: 'depresan',
    also: ['halusinogen'],
    sources: ['Lem', 'Tiner', 'Bensin', 'Cat semprot'],
    origin: 'Produk industri (pelarut mudah menguap)',
    mechanism: 'Uap pelarut cepat masuk ke otak lewat paru-paru, menekan kerja saraf dan memicu halusinasi; sangat beracun bagi sel saraf.',
    impacts: {
      physiological: ['Kerusakan permanen sel saraf otak', 'Gangguan irama jantung mendadak (bisa fatal)', 'Kerusakan hati, ginjal & paru-paru'],
      psychological: ['Halusinasi & kebingungan', 'Gangguan memori dan konsentrasi'],
      social: ['Prestasi sekolah turun', 'Bahaya kecelakaan & kebakaran'],
    },
    legal: 'Produk legal untuk keperluan rumah tangga/industri — menghirupnya disalahgunakan dan berbahaya.',
    art: 'lem',
  },
  // --------------------------------------------------------- narkotika ----
  {
    id: 'opium',
    name: 'Opium / Morfin / Heroin',
    category: 'narkotika',
    golongan: 'Opium & heroin: Golongan I · Morfin: Golongan II',
    effect: 'depresan',
    sources: ['Getah buah tanaman Papaver somniferum (opium)', 'Morfin: olahan opium', 'Heroin: turunan sintetis morfin'],
    origin: 'Tanaman (opium) → semi-sintetis (morfin, heroin)',
    mechanism: 'Menempel pada reseptor opioid: rasa nyeri hilang dan dopamin melonjak; toleransi tumbuh sangat cepat sehingga dosis terus naik.',
    impacts: {
      physiological: ['Pernapasan melambat — overdosis dapat menghentikan napas', 'Sembelit & penurunan kekebalan', 'Infeksi HIV/hepatitis bila memakai jarum suntik bergantian'],
      psychological: ['Ketergantungan berat', 'Sakau berat: nyeri, menggigil, cemas'],
      social: ['Tindak pidana', 'Putus sekolah & keluarga hancur'],
    },
    legal: 'Narkotika Golongan I (opium, heroin) dilarang untuk layanan kesehatan.',
    medical: 'Morfin (Golongan II) dipakai terbatas di rumah sakit sebagai pereda nyeri berat, hanya dengan resep & pengawasan ketat dokter.',
    art: 'opium',
  },
  {
    id: 'ganja',
    name: 'Ganja (Kanabis)',
    category: 'narkotika',
    golongan: 'Golongan I',
    effect: 'halusinogen',
    also: ['depresan'],
    sources: ['Daun, bunga & biji tanaman Cannabis sativa'],
    origin: 'Tanaman',
    mechanism: 'Zat THC menempel pada reseptor kanabinoid di otak, mengacaukan persepsi waktu, ruang & memori; dosis tinggi memicu halusinasi.',
    impacts: {
      physiological: ['Gangguan memori jangka pendek', 'Denyut jantung naik', 'Iritasi saluran napas'],
      psychological: ['Hilang motivasi belajar', 'Cemas, paranoid, risiko psikosis pada remaja'],
      social: ['Prestasi turun', 'Konsekuensi hukum berat'],
    },
    legal: 'Narkotika Golongan I: dilarang ditanam, diedarkan, maupun dipakai.',
    art: 'ganja',
  },
  {
    id: 'kokain',
    name: 'Kokain',
    category: 'narkotika',
    golongan: 'Golongan I',
    effect: 'stimulan',
    sources: ['Daun tanaman koka (Erythroxylum coca)'],
    origin: 'Tanaman → diolah menjadi serbuk putih',
    mechanism: 'Menghalangi transporter (pompa daur ulang) dopamin sehingga dopamin menumpuk di celah sinapsis.',
    impacts: {
      physiological: ['Gangguan irama jantung, serangan jantung & stroke', 'Kerusakan sekat hidung', 'Kejang'],
      psychological: ['Paranoid & agresif', 'Depresi berat setelah efek hilang'],
      social: ['Tindak pidana berat', 'Utang & konflik'],
    },
    legal: 'Narkotika Golongan I.',
    medical: 'Dahulu dipakai sebagai obat bius lokal; kini praktis digantikan obat lain yang aman.',
    art: 'koka',
  },
  // ------------------------------------------------------- psikotropika ---
  {
    id: 'ekstasi',
    name: 'Ekstasi (MDMA)',
    category: 'psikotropika',
    golongan: 'Golongan I*',
    effect: 'stimulan',
    also: ['halusinogen'],
    sources: ['Pil sintetis ilegal berwarna-warni'],
    origin: 'Sintetis',
    mechanism: 'Memaksa sel saraf melepas serotonin & dopamin dalam jumlah besar, lalu cadangannya habis.',
    impacts: {
      physiological: ['Suhu tubuh melonjak (hipertermia) & dehidrasi', 'Kerusakan sel saraf serotonin', 'Gangguan jantung & ginjal'],
      psychological: ['Depresi & cemas setelah pemakaian', 'Gangguan memori'],
      social: ['Tindak pidana', 'Isolasi dari pergaulan sehat'],
    },
    legal: 'Dilarang. *Sejak UU 35/2009 psikotropika Golongan I & II dipindahkan menjadi Narkotika Golongan I.',
    art: 'ekstasi',
  },
  {
    id: 'metamfetamin',
    name: 'Metamfetamin (Sabu-sabu)',
    category: 'psikotropika',
    golongan: 'Golongan II*',
    effect: 'stimulan',
    sources: ['Kristal sintetis ilegal'],
    origin: 'Sintetis',
    mechanism: 'Membalik kerja transporter sehingga dopamin dipompa keluar terus-menerus — jauh di atas batas normal — dan merusak ujung saraf.',
    impacts: {
      physiological: ['Kerusakan permanen sel saraf otak', 'Gangguan irama jantung berat', 'Penurunan berat badan ekstrem & kerusakan gigi'],
      psychological: ['Paranoid berat', 'Halusinasi', 'Perilaku agresif & depresi pasca-pakai'],
      social: ['Tindak pidana berat', 'Putus sekolah & isolasi sosial'],
    },
    legal: 'Dilarang. *Kini termasuk Narkotika Golongan I (UU 35/2009).',
    art: 'sabu',
  },
  {
    id: 'amfetamin',
    name: 'Amfetamin',
    category: 'psikotropika',
    golongan: 'Golongan II*',
    effect: 'stimulan',
    sources: ['Pil/serbuk sintetis — sering diedarkan sebagai "pil penambah fokus"'],
    origin: 'Sintetis',
    mechanism: 'Meningkatkan pelepasan dopamin & noradrenalin sehingga tubuh terasa "on" terus, lalu kelelahan berat.',
    impacts: {
      physiological: ['Jantung berdebar, tekanan darah tinggi', 'Sulit tidur & nafsu makan hilang'],
      psychological: ['Cemas, mudah marah', 'Ketergantungan'],
      social: ['Prestasi justru turun', 'Konsekuensi hukum'],
    },
    legal: 'Dilarang tanpa izin; peredaran ilegal dipidana.',
    art: 'amfetamin',
  },
  {
    id: 'diazepam',
    name: 'Diazepam / Obat Penenang',
    category: 'psikotropika',
    golongan: 'Golongan IV',
    effect: 'depresan',
    sources: ['Tablet obat penenang (golongan benzodiazepin)'],
    origin: 'Sintetis (obat)',
    mechanism: 'Memperkuat kerja GABA (rem otak) sehingga cemas berkurang dan mengantuk; pemakaian lama tanpa pengawasan menimbulkan toleransi & ketergantungan.',
    impacts: {
      physiological: ['Mengantuk berat, koordinasi buruk', 'Pernapasan melambat bila dicampur alkohol'],
      psychological: ['Ketergantungan', 'Kejang & cemas berat bila dihentikan mendadak'],
      social: ['Kecelakaan', 'Penyalahgunaan resep'],
    },
    legal: 'Obat keras — hanya dengan resep dokter.',
    medical: 'Dipakai dokter untuk gangguan cemas, kejang, dan sebelum operasi, dengan dosis & lama pemakaian yang diawasi.',
    art: 'diazepam',
  },
  {
    id: 'lsd',
    name: 'LSD',
    category: 'psikotropika',
    golongan: 'Golongan I*',
    effect: 'halusinogen',
    sources: ['Kertas kecil bergambar (blotter) atau cairan — sintetis'],
    origin: 'Sintetis',
    mechanism: 'Meniru serotonin di reseptor otak sehingga sinyal penglihatan & pendengaran kacau.',
    impacts: {
      physiological: ['Pupil melebar, suhu & denyut jantung naik'],
      psychological: ['Halusinasi menakutkan (bad trip)', 'Kilas balik (flashback) berminggu-minggu kemudian'],
      social: ['Kecelakaan karena salah persepsi', 'Konsekuensi hukum'],
    },
    legal: 'Dilarang. *Kini termasuk Narkotika Golongan I.',
    art: 'lsd',
  },
  {
    id: 'psilosibin',
    name: 'Jamur Psilosibin',
    category: 'psikotropika',
    golongan: 'Golongan I*',
    effect: 'halusinogen',
    sources: ['Jamur tertentu (sering disebut "jamur tahi sapi")'],
    origin: 'Jamur',
    mechanism: 'Psilosibin diubah tubuh menjadi psilosin yang meniru serotonin dan mengacaukan persepsi.',
    impacts: {
      physiological: ['Mual & muntah', 'Keracunan — jamur beracun mirip sulit dibedakan'],
      psychological: ['Halusinasi & panik', 'Kebingungan'],
      social: ['Kecelakaan', 'Konsekuensi hukum'],
    },
    legal: 'Dilarang. *Kini termasuk Narkotika Golongan I.',
    art: 'jamur',
  },
];

export const SUBSTANCE_BY_ID: Record<string, Substance> = Object.fromEntries(SUBSTANCES.map((s) => [s.id, s]));

/** Does the substance act as `e` (main or additional effect)? */
export const hasEffect = (s: Substance, e: NervousEffect) => s.effect === e || !!s.also?.includes(e);
