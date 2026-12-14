/* ============================================================================
 * Modul 4 — Lab Pemisahan Campuran & Analisis Dampak (TP 5 & TP 6).
 *
 * Mixture cases follow the PRD JSON schema (section 5): components with
 * boiling points and states, plus `separation_compatibility` per method with
 * `effective`, `reason` and `target_recovered`. A `partial` flag marks the
 * "Sebagian" verdict (the method separates something, but not the target).
 * ========================================================================== */

export type MethodId = 'filtrasi' | 'evaporasi' | 'destilasi' | 'kromatografi' | 'magnetik';
export type CaseId = 'air_keruh' | 'air_laut_asin' | 'air_alkohol' | 'tinta_spidol' | 'besi_pasir';

export type ComponentState = 'liquid' | 'solid' | 'solid_dissolved' | 'solid_suspended' | 'pigment_dissolved';

export interface MixtureComponent {
  formula: string;
  name: string;
  /** °C; null when it decomposes / is not meaningful (pigments, clay) */
  boiling_point_c: number | null;
  state: ComponentState;
  /** attracted by a bar magnet (ferromagnetic) */
  magnetic?: boolean;
  /** visible colour of a pigment / grain (hex) */
  color?: string;
  /** chromatography retention factor on filter paper with water (pigments only) */
  rf?: number;
  /** approximate particle size in µm (for the micro-view explanation) */
  size_um?: number;
}

export interface Compatibility {
  effective: boolean;
  /** "Sebagian": something separates, but not what the case needs */
  partial?: boolean;
  reason: string;
  target_recovered?: string;
}

export interface MixtureCase {
  module_id: 'IPA-SMP-MATERI-2D';
  mixture_id: CaseId;
  label: string;
  short: string;
  classification: 'homogen' | 'heterogen';
  /** what the separation should achieve */
  goal: string;
  /** liquid colour in the apparatus (rgba) */
  liquid: string | null;
  /** sample layer in pisah-sampel */
  art: string;
  components: MixtureComponent[];
  separation_compatibility: Record<MethodId, Compatibility>;
  /** the method(s) a lab would actually choose */
  recommended: MethodId[];
}

export interface MethodInfo {
  id: MethodId;
  label: string;
  short: string;
  tools: string;
  principle: string;
  /** based on which property */
  basis: string;
  heat: boolean;
  color: string;
}

export const METHODS: MethodInfo[] = [
  {
    id: 'filtrasi',
    label: 'Filtrasi (Penyaringan)',
    short: 'Filtrasi',
    tools: 'Corong, kertas saring, labu Erlenmeyer, statif',
    principle: 'Zat padat yang ukurannya lebih besar daripada pori kertas saring tertahan sebagai residu; cairan dan zat terlarut lolos sebagai filtrat.',
    basis: 'Perbedaan ukuran partikel',
    heat: false,
    color: '#0284c7',
  },
  {
    id: 'evaporasi',
    label: 'Evaporasi / Kristalisasi',
    short: 'Evaporasi',
    tools: 'Cawan penguap, kaki tiga + kasa, pembakar spiritus',
    principle: 'Larutan dipanaskan sampai pelarutnya menguap; zat terlarut yang tidak mudah menguap tertinggal sebagai kristal.',
    basis: 'Perbedaan kemudahan menguap',
    heat: true,
    color: '#ea580c',
  },
  {
    id: 'destilasi',
    label: 'Destilasi Sederhana (Penyulingan)',
    short: 'Destilasi',
    tools: 'Labu didih, termometer, kondensor Liebig, labu penampung, pembakar',
    principle: 'Komponen dengan titik didih lebih rendah menguap lebih dulu, uapnya didinginkan di kondensor menjadi cair (distilat) dan ditampung.',
    basis: 'Perbedaan titik didih',
    heat: true,
    color: '#7c3aed',
  },
  {
    id: 'kromatografi',
    label: 'Kromatografi Kertas',
    short: 'Kromatografi',
    tools: 'Kertas saring, gelas kimia, pelarut (air), pensil',
    principle: 'Pelarut merambat naik di kertas membawa zat warna; zat yang lebih mudah larut dan kurang terserap kertas bergerak lebih jauh.',
    basis: 'Perbedaan kecepatan rambat (daya larut & daya serap)',
    heat: false,
    color: '#db2777',
  },
  {
    id: 'magnetik',
    label: 'Pemisahan Magnetik',
    short: 'Magnetik',
    tools: 'Magnet batang, cawan petri',
    principle: 'Magnet menarik komponen feromagnetik (besi, nikel, kobalt); komponen lain tertinggal.',
    basis: 'Perbedaan sifat kemagnetan',
    heat: false,
    color: '#dc2626',
  },
];

export const methodInfo = (id: MethodId) => METHODS.find((m) => m.id === id)!;

const H2O: MixtureComponent = { formula: 'H₂O', name: 'Air', boiling_point_c: 100, state: 'liquid', size_um: 0.0003 };
const SAND: MixtureComponent = { formula: 'SiO₂', name: 'Pasir', boiling_point_c: 2230, state: 'solid_suspended', color: '#c8a46a', size_um: 200 };

export const CASES: MixtureCase[] = [
  {
    module_id: 'IPA-SMP-MATERI-2D',
    mixture_id: 'air_keruh',
    label: 'Air Keruh Berpasir',
    short: 'Air Keruh',
    classification: 'heterogen',
    goal: 'Memperoleh air jernih dan memisahkan pasir/lumpur.',
    liquid: 'rgba(146, 104, 56, 0.72)',
    art: 'air_keruh',
    components: [
      H2O,
      SAND,
      { formula: 'Lumpur', name: 'Lumpur (tanah liat)', boiling_point_c: null, state: 'solid_suspended', color: '#8a5a2b', size_um: 20 },
    ],
    separation_compatibility: {
      filtrasi: {
        effective: true,
        reason: 'Butir pasir dan lumpur jauh lebih besar daripada pori kertas saring, jadi tertahan; molekul air lolos.',
        target_recovered: 'Air jernih (filtrat) + pasir & lumpur (residu)',
      },
      evaporasi: {
        effective: false,
        partial: true,
        reason: 'Air menguap habis sehingga pasir dan lumpur kering tertinggal, tetapi air bersihnya hilang ke udara.',
        target_recovered: 'Hanya pasir & lumpur kering',
      },
      destilasi: {
        effective: true,
        reason: 'Air mendidih pada 100 °C, uapnya diembunkan menjadi air murni; pasir tertinggal di labu. Berhasil, tetapi boros energi dibanding filtrasi.',
        target_recovered: 'Air murni (distilat) + pasir & lumpur di labu',
      },
      kromatografi: {
        effective: false,
        reason: 'Pasir dan lumpur tidak larut dan tidak berwarna larut, jadi tidak ikut merambat; hanya air yang naik di kertas.',
      },
      magnetik: {
        effective: false,
        reason: 'Pasir (SiO₂) dan lumpur tidak bersifat magnet, jadi tidak ada yang tertarik.',
      },
    },
    recommended: ['filtrasi'],
  },
  {
    module_id: 'IPA-SMP-MATERI-2D',
    mixture_id: 'air_laut_asin',
    label: 'Air Laut (Air + Garam)',
    short: 'Air Laut',
    classification: 'homogen',
    goal: 'Memperoleh garam dan/atau air tawar dari air laut.',
    liquid: 'rgba(110, 190, 212, 0.62)',
    art: 'air_laut',
    components: [H2O, { formula: 'NaCl', name: 'Natrium Klorida (garam)', boiling_point_c: 1413, state: 'solid_dissolved', color: '#f8fafc', size_um: 0.0002 }],
    separation_compatibility: {
      filtrasi: {
        effective: false,
        reason: 'Partikel garam terlarut (ion Na⁺ dan Cl⁻) jauh lebih kecil daripada pori kertas saring, jadi ikut lolos. Filtrat tetap asin.',
      },
      evaporasi: {
        effective: true,
        reason: 'Air menguap, garam (titik didih 1.413 °C) tidak ikut menguap dan mengkristal di cawan.',
        target_recovered: 'NaCl (Kristal Garam)',
      },
      destilasi: {
        effective: true,
        reason: 'Air mendidih pada 100 °C dan diembunkan menjadi air murni; garam tertinggal di labu didih.',
        target_recovered: 'H₂O (Air Murni) dan NaCl',
      },
      kromatografi: {
        effective: false,
        reason: 'Garam tidak berwarna dan larut sempurna; ia ikut merambat bersama air tanpa membentuk pita warna yang bisa dipisahkan.',
      },
      magnetik: {
        effective: false,
        reason: 'Ion natrium dan klorida tidak tertarik magnet.',
      },
    },
    recommended: ['evaporasi', 'destilasi'],
  },
  {
    module_id: 'IPA-SMP-MATERI-2D',
    mixture_id: 'air_alkohol',
    label: 'Campuran Air & Alkohol',
    short: 'Air + Alkohol',
    classification: 'homogen',
    goal: 'Memisahkan alkohol (etanol) dari air.',
    liquid: 'rgba(168, 212, 236, 0.62)',
    art: 'air_alkohol',
    components: [H2O, { formula: 'C₂H₅OH', name: 'Etanol (alkohol)', boiling_point_c: 78, state: 'liquid', size_um: 0.0004 }],
    separation_compatibility: {
      filtrasi: {
        effective: false,
        reason: 'Air dan etanol sama-sama cair dan molekulnya sangat kecil, jadi keduanya lolos pori kertas saring bersama-sama.',
      },
      evaporasi: {
        effective: false,
        reason: 'Air dan etanol keduanya mudah menguap; cawan akhirnya kosong dan tidak ada yang tertampung.',
      },
      destilasi: {
        effective: true,
        reason: 'Etanol mendidih pada 78 °C, lebih rendah dari air (100 °C), jadi menguap dan tertampung lebih dulu. Destilasi sederhana menghasilkan etanol berkadar tinggi (belum 100%).',
        target_recovered: 'Etanol (distilat pertama) + air tertinggal di labu',
      },
      kromatografi: {
        effective: false,
        reason: 'Air dan etanol tidak berwarna; keduanya merambat sebagai pelarut tanpa membentuk pita.',
      },
      magnetik: {
        effective: false,
        reason: 'Air dan etanol tidak bersifat magnet.',
      },
    },
    recommended: ['destilasi'],
  },
  {
    module_id: 'IPA-SMP-MATERI-2D',
    mixture_id: 'tinta_spidol',
    label: 'Tinta Spidol Warna',
    short: 'Tinta Spidol',
    classification: 'homogen',
    goal: 'Mengetahui (memisahkan) zat warna penyusun tinta.',
    liquid: 'rgba(30, 30, 46, 0.85)',
    art: 'tinta',
    components: [
      H2O,
      { formula: 'Pigmen kuning', name: 'Zat warna kuning', boiling_point_c: null, state: 'pigment_dissolved', color: '#eab308', rf: 0.86, size_um: 0.001 },
      { formula: 'Pigmen merah', name: 'Zat warna merah muda', boiling_point_c: null, state: 'pigment_dissolved', color: '#e11d48', rf: 0.62, size_um: 0.001 },
      { formula: 'Pigmen biru', name: 'Zat warna biru', boiling_point_c: null, state: 'pigment_dissolved', color: '#2563eb', rf: 0.34, size_um: 0.001 },
    ],
    separation_compatibility: {
      filtrasi: {
        effective: false,
        reason: 'Molekul zat warna terlarut lebih kecil daripada pori kertas saring; filtrat tetap berwarna sama.',
      },
      evaporasi: {
        effective: false,
        partial: true,
        reason: 'Pelarut menguap dan zat warna tertinggal sebagai kerak, tetapi semua warna masih tercampur jadi satu.',
        target_recovered: 'Kerak tinta (warna belum terpisah)',
      },
      destilasi: {
        effective: false,
        partial: true,
        reason: 'Pelarut (air) tersuling bening, zat warna tertinggal di labu; namun warna-warnanya tidak terpisah satu sama lain.',
        target_recovered: 'Air (distilat); zat warna tetap bercampur',
      },
      kromatografi: {
        effective: true,
        reason: 'Tiap zat warna merambat dengan kecepatan berbeda sehingga terpisah menjadi pita-pita warna (nilai Rf berbeda).',
        target_recovered: 'Pita kuning, merah muda dan biru',
      },
      magnetik: {
        effective: false,
        reason: 'Zat warna dan pelarut tidak bersifat magnet.',
      },
    },
    recommended: ['kromatografi'],
  },
  {
    module_id: 'IPA-SMP-MATERI-2D',
    mixture_id: 'besi_pasir',
    label: 'Serbuk Besi & Pasir',
    short: 'Besi + Pasir',
    classification: 'heterogen',
    goal: 'Memisahkan serbuk besi dari pasir.',
    liquid: null,
    art: 'besi_pasir',
    components: [
      { formula: 'Fe', name: 'Serbuk besi', boiling_point_c: 2862, state: 'solid', magnetic: true, color: '#475569', size_um: 150 },
      { ...SAND, state: 'solid' },
    ],
    separation_compatibility: {
      filtrasi: {
        effective: false,
        reason: 'Tidak ada cairan; besi dan pasir sama-sama butiran besar sehingga keduanya tertahan di kertas saring.',
      },
      evaporasi: {
        effective: false,
        reason: 'Tidak ada pelarut yang menguap; besi (2.862 °C) dan pasir (2.230 °C) tetap padat saat dipanaskan.',
      },
      destilasi: {
        effective: false,
        reason: 'Titik didih besi dan pasir ribuan derajat; pembakar spiritus tidak dapat menguapkannya, jadi tidak ada distilat.',
      },
      kromatografi: {
        effective: false,
        reason: 'Besi dan pasir tidak larut dalam pelarut, jadi tidak merambat di kertas.',
      },
      magnetik: {
        effective: true,
        reason: 'Besi bersifat feromagnetik sehingga tertarik magnet; pasir tidak tertarik dan tertinggal di cawan.',
        target_recovered: 'Serbuk besi (di magnet) + pasir (di cawan)',
      },
    },
    recommended: ['magnetik'],
  },
];

export const caseById = (id: CaseId) => CASES.find((c) => c.mixture_id === id)!;

/* ---------------------------------------------------------------------------
 * Studi Kasus Lingkungan & Industri (TP 6)
 * ------------------------------------------------------------------------- */

export type TopicId = 'air_bersih' | 'aloi' | 'oralit' | 'pupuk' | 'polusi_udara' | 'sungai';

export interface Topic {
  id: TopicId;
  label: string;
  side: 'manfaat' | 'dampak';
  title: string;
  mixture: string;
  classification: string;
  summary: string;
  /** cause → effect chain shown on the canvas */
  chain: string[];
  separation: string;
}

export const TOPICS: Topic[] = [
  {
    id: 'air_bersih',
    label: 'Penjernihan Air',
    side: 'manfaat',
    title: 'Penjernihan Air dengan Filtrasi Berlapis',
    mixture: 'Air keruh = air + lumpur + pasir + zat warna/bau',
    classification: 'Campuran heterogen (suspensi)',
    summary: 'Saringan berlapis menahan partikel dari yang besar ke yang halus; arang aktif menyerap warna dan bau.',
    chain: ['Air sungai keruh', 'Kerikil menahan kotoran besar', 'Pasir menahan partikel halus', 'Arang menyerap warna & bau', 'Air lebih jernih'],
    separation: 'Filtrasi + adsorpsi. Air hasil saringan masih perlu direbus agar kuman mati.',
  },
  {
    id: 'aloi',
    label: 'Paduan Logam',
    side: 'manfaat',
    title: 'Aloi: Baja & Perunggu',
    mixture: 'Baja = besi + sedikit karbon · Perunggu = tembaga + timah',
    classification: 'Campuran homogen padat (larutan padat)',
    summary: 'Atom asing di antara atom logam membuat lapisan atom sulit bergeser, sehingga paduan lebih keras dan kuat daripada logam murninya.',
    chain: ['Logam murni lunak', 'Ditambah atom lain', 'Lapisan atom sulit bergeser', 'Aloi lebih keras & kuat', 'Jembatan, alat, medali'],
    separation: 'Aloi dibuat dengan mencampur logam cair lalu didinginkan; komponennya tetap memiliki sifat masing-masing.',
  },
  {
    id: 'oralit',
    label: 'Oralit',
    side: 'manfaat',
    title: 'Larutan Oralit untuk Diare',
    mixture: 'Oralit = air + garam (NaCl) + gula (glukosa)',
    classification: 'Campuran homogen (larutan)',
    summary: 'Diare membuat tubuh kehilangan air dan ion. Oralit dengan takaran yang tepat menggantikan cairan dan elektrolit.',
    chain: ['Diare', 'Tubuh kehilangan air & ion', 'Minum larutan oralit', 'Glukosa membantu penyerapan Na⁺', 'Cairan tubuh pulih'],
    separation: 'Takaran harus pas: 1 bungkus untuk 200 mL air. Terlalu pekat atau terlalu encer tidak efektif.',
  },
  {
    id: 'pupuk',
    label: 'Pupuk Cair',
    side: 'manfaat',
    title: 'Pupuk Cair untuk Tanaman',
    mixture: 'Pupuk cair = air + garam nitrat, fosfat, kalium terlarut',
    classification: 'Campuran homogen (larutan)',
    summary: 'Unsur hara terlarut mudah diserap akar. Dosis berlebih merusak tanaman dan sisanya mencemari air.',
    chain: ['Pupuk dilarutkan', 'Hara terlarut merata', 'Diserap akar', 'Tanaman tumbuh subur', 'Kelebihan → eutrofikasi sungai'],
    separation: 'Ikuti dosis; kelebihan pupuk yang larut tidak dapat disaring biasa dari air sungai.',
  },
  {
    id: 'polusi_udara',
    label: 'Polusi Udara',
    side: 'dampak',
    title: 'Kabut Asap (Smog): Campuran Gas & Partikulat',
    mixture: 'Udara tercemar = N₂ + O₂ + CO₂ + CO + SO₂ + partikel jelaga/debu',
    classification: 'Campuran heterogen (aerosol)',
    summary: 'Asap kendaraan dan pabrik menambah gas beracun dan partikel halus ke udara; jarak pandang turun dan pernapasan terganggu.',
    chain: ['Pembakaran bahan bakar', 'Gas + partikel jelaga', 'Kabut asap (aerosol)', 'Jarak pandang turun', 'ISPA & asma meningkat'],
    separation: 'Mitigasi: filter/siklon & pengendap elektrostatis menyaring partikel dari asap pabrik; katalis & uji emisi kendaraan.',
  },
  {
    id: 'sungai',
    label: 'Sungai Tercemar',
    side: 'dampak',
    title: 'Limbah Deterjen & Minyak di Sungai',
    mixture: 'Air sungai + deterjen (busa) + lapisan minyak',
    classification: 'Campuran heterogen (emulsi & busa)',
    summary: 'Lapisan minyak dan busa deterjen menghalangi cahaya dan oksigen masuk ke air, sehingga tumbuhan air dan ikan terganggu.',
    chain: ['Limbah dibuang ke sungai', 'Busa & minyak menutup permukaan', 'Cahaya & O₂ sulit masuk', 'Fotosintesis turun', 'Ikan & tumbuhan mati'],
    separation: 'Mitigasi: minyak dipisahkan dengan oil boom & skimmer (beda massa jenis), limbah diolah di IPAL (pengendapan + filtrasi) sebelum dibuang.',
  },
];

export const topicById = (id: TopicId) => TOPICS.find((t) => t.id === id)!;
