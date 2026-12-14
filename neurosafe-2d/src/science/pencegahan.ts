/* ============================================================================
 * Modul 4 — Studio Ketahanan Diri & Simulasi Pencegahan (TP 6).
 *
 * Sub-Lab 4A "Peta Perisai Diri": 6 pilar ketahanan diri (0…1) membentuk
 * perisai; faktor risiko yang aktif menekan perisai dan ditangkis atau lolos
 * sesuai kekuatan pilar yang paling relevan.
 * Sub-Lab 4B "Simulator Skenario Situasi Sosial": 4 skenario × 3 jenis respons
 * → alur konsekuensi jangka pendek & panjang, plus Bank Kalimat Penolakan.
 *
 * Semua di sini adalah model refleksi diri, BUKAN penilaian: tidak ada skor.
 * ========================================================================== */

/* ------------------------------------------------------------- pilar ---- */

export type PillarId = 'literasi' | 'teman' | 'aktivitas' | 'komunikasi' | 'aturan' | 'menolak';

export interface Pillar {
  id: PillarId;
  no: number;
  name: string;
  short: string;
  color: string;
  /** item id in the generated `m4-ikon` sheet */
  icon: string;
  desc: string;
  /** contoh langkah nyata */
  examples: string[];
  /** pertanyaan pemantik untuk catatan rencana */
  prompt: string;
}

export const PILLARS: Pillar[] = [
  {
    id: 'literasi',
    no: 1,
    name: 'Pemahaman & Literasi Kritis',
    short: 'Literasi Kritis',
    color: '#2563eb',
    icon: 'literasi',
    desc: 'Mengenali bahaya produk berkedok kemasan menarik, rasa buah, atau ajakan "coba sekali saja". Paham bahwa zat adiktif mengubah kerja otak sejak pemakaian awal.',
    examples: ['Membaca komposisi & label kemasan', 'Mengecek kebenaran info sebelum percaya', 'Tahu bahwa vape dan rokok sama-sama mengandung nikotin'],
    prompt: 'Info apa yang ingin aku cari tahu lebih dalam? Dari sumber tepercaya mana?',
  },
  {
    id: 'teman',
    no: 2,
    name: 'Selektivitas Lingkungan Pertemanan',
    short: 'Lingkar Pertemanan',
    color: '#0d9488',
    icon: 'teman',
    desc: 'Memilih komunitas sebaya yang mendukung hobi dan prestasi positif. Teman yang baik menghargai keputusan kita.',
    examples: ['Bergabung dengan klub hobi', 'Punya minimal satu teman yang sepemikiran', 'Berani menjauh dari tongkrongan yang menekan'],
    prompt: 'Siapa teman yang membuatku merasa aman dan didukung?',
  },
  {
    id: 'aktivitas',
    no: 3,
    name: 'Manajemen Stres & Aktivitas Positif',
    short: 'Kelola Stres',
    color: '#16a34a',
    icon: 'aktivitas',
    desc: 'Mengelola tekanan akademik dan emosi lewat olahraga, seni, musik, organisasi sekolah (OSIS/Pramuka/PMR), dan ibadah, bukan lewat zat.',
    examples: ['Olahraga rutin 3× seminggu', 'Ikut OSIS, Pramuka, atau PMR', 'Tidur cukup & jeda saat belajar', 'Ibadah dan menenangkan diri'],
    prompt: 'Kalau sedang stres, kegiatan apa yang paling membantuku tenang?',
  },
  {
    id: 'komunikasi',
    no: 4,
    name: 'Komunikasi Terbuka dengan Keluarga & Guru',
    short: 'Komunikasi Terbuka',
    color: '#9333ea',
    icon: 'komunikasi',
    desc: 'Membangun kebiasaan bercerita kepada orang tua/wali, wali kelas, atau guru BK saat menghadapi masalah, sebelum masalah membesar.',
    examples: ['Ngobrol santai dengan orang tua tiap hari', 'Tahu ruang & jadwal guru BK', 'Menyimpan nomor orang dewasa tepercaya'],
    prompt: 'Kepada siapa aku bisa bercerita saat ada masalah? Kapan aku akan mulai?',
  },
  {
    id: 'aturan',
    no: 5,
    name: 'Kepatuhan Aturan & Konsumsi Obat',
    short: 'Obat Sesuai Resep',
    color: '#ea580c',
    icon: 'aturan',
    desc: 'Tidak pernah mengonsumsi obat keras/psikotropika tanpa resep dokter, dan memeriksa komposisi makanan/minuman sebelum dikonsumsi.',
    examples: ['Obat hanya dari dokter/apotek dengan resep', 'Menolak minuman tanpa label', 'Tidak meminjam atau meminjamkan obat'],
    prompt: 'Aturan apa yang akan selalu aku pegang soal obat, makanan, dan minuman?',
  },
  {
    id: 'menolak',
    no: 6,
    name: 'Keterampilan Menolak & Percaya Diri',
    short: 'Berani Menolak',
    color: '#db2777',
    icon: 'menolak',
    desc: 'Berani berkata "tidak" dengan tegas dan sopan, memberi alasan singkat, menawarkan kegiatan lain, lalu pergi bila perlu. Percaya diri bahwa keputusan sehat adalah hakmu.',
    examples: ['Latihan kalimat penolakan', 'Kontak mata & suara tenang', 'Punya alasan pribadi yang jelas'],
    prompt: 'Kalimat penolakan andalanku adalah…',
  },
];

export const PILLAR_IDS = PILLARS.map((p) => p.id);
export const pillarById = (id: PillarId) => PILLARS.find((p) => p.id === id)!;

export type PillarLevels = Record<PillarId, number>;

export const DEFAULT_LEVELS: PillarLevels = { literasi: 0.5, teman: 0.5, aktivitas: 0.5, komunikasi: 0.5, aturan: 0.5, menolak: 0.5 };

export const clamp01 = (v: number) => (Number.isFinite(v) ? Math.min(1, Math.max(0, v)) : 0);

/* ------------------------------------------------------- faktor risiko ---- */

export type RiskId = 'tekanan' | 'iklan' | 'stres' | 'penasaran' | 'akses' | 'sendiri';

export interface Risk {
  id: RiskId;
  name: string;
  /** item id in the generated `m4-ikon` sheet */
  icon: string;
  desc: string;
  /** which pillars guard against it; weights sum to 1 */
  guards: Partial<Record<PillarId, number>>;
}

export const RISKS: Risk[] = [
  { id: 'tekanan', name: 'Tekanan teman sebaya', icon: 'r_tekanan', desc: 'Ajakan berulang dari teman, takut dianggap "cupu" atau dikucilkan.', guards: { teman: 0.5, menolak: 0.5 } },
  { id: 'iklan', name: 'Iklan & ajakan "coba sekali saja"', icon: 'r_iklan', desc: 'Kemasan lucu, rasa buah, konten media sosial yang membuat zat tampak keren dan aman.', guards: { literasi: 0.7, menolak: 0.3 } },
  { id: 'stres', name: 'Stres ujian & tugas', icon: 'r_stres', desc: 'Tekanan nilai membuat tawaran "pil penambah fokus" atau "penenang" terdengar menarik.', guards: { aktivitas: 0.6, komunikasi: 0.4 } },
  { id: 'penasaran', name: 'Rasa ingin tahu', icon: 'r_penasaran', desc: 'Penasaran rasanya seperti apa, terutama jika informasinya setengah-setengah.', guards: { literasi: 0.5, komunikasi: 0.5 } },
  { id: 'akses', name: 'Akses mudah', icon: 'r_akses', desc: 'Zat atau obat keras mudah didapat dari kenalan, warung, atau daring tanpa resep.', guards: { aturan: 0.6, teman: 0.4 } },
  { id: 'sendiri', name: 'Merasa sendirian dengan masalah', icon: 'r_sendiri', desc: 'Masalah keluarga atau kesepian yang dipendam sendiri membuat remaja mencari "pelarian".', guards: { komunikasi: 0.6, aktivitas: 0.4 } },
];

export const RISK_IDS = RISKS.map((r) => r.id);
export const riskById = (id: RiskId) => RISKS.find((r) => r.id === id)!;

/** Total guard weight each pillar carries over all risks (for normalising exposure). */
export function pillarGuardLoad(risks: readonly Risk[] = RISKS): PillarLevels {
  const out = Object.fromEntries(PILLAR_IDS.map((p) => [p, 0])) as PillarLevels;
  for (const r of risks) for (const [p, w] of Object.entries(r.guards)) out[p as PillarId] += w ?? 0;
  return out;
}

/**
 * Kekuatan perisai 0…1: rata-rata pilar, ditarik ke bawah oleh pilar terlemah
 * (perisai sekuat titik tertipisnya). Semua pilar penuh → 1, semua nol → 0.
 */
export function shieldStrength(levels: PillarLevels): number {
  const v = PILLAR_IDS.map((p) => clamp01(levels[p]));
  const mean = v.reduce((s, x) => s + x, 0) / v.length;
  const min = Math.min(...v);
  return clamp01(0.7 * mean + 0.3 * min);
}

export const MIN_DEFLECT = 0.05;
export const MAX_DEFLECT = 0.95;

/**
 * Peluang sebuah faktor risiko ditangkis perisai (0.05…0.95): sebagian besar
 * dari pilar yang relevan, sisanya dari kekuatan perisai secara umum. Tidak
 * pernah 0 atau 1: tidak ada yang kebal, dan tidak ada yang tanpa harapan.
 */
export function deflectChance(risk: RiskId | Risk, levels: PillarLevels): number {
  const r = typeof risk === 'string' ? riskById(risk) : risk;
  let specific = 0;
  let total = 0;
  for (const [p, w] of Object.entries(r.guards)) {
    specific += (w ?? 0) * clamp01(levels[p as PillarId]);
    total += w ?? 0;
  }
  specific = total > 0 ? specific / total : 0;
  const raw = 0.75 * specific + 0.25 * shieldStrength(levels);
  return MIN_DEFLECT + (MAX_DEFLECT - MIN_DEFLECT) * raw;
}

/**
 * Paparan risiko per sumbu pilar (0…1) untuk radar: tekanan dari faktor risiko
 * aktif yang dijaga pilar itu, dikali celah pilar (1 − kekuatan).
 */
export function exposureByPillar(levels: PillarLevels, active: readonly RiskId[] = RISK_IDS): PillarLevels {
  const load = pillarGuardLoad();
  const out = Object.fromEntries(PILLAR_IDS.map((p) => [p, 0])) as PillarLevels;
  for (const r of RISKS) {
    if (!active.includes(r.id)) continue;
    for (const [p, w] of Object.entries(r.guards)) out[p as PillarId] += w ?? 0;
  }
  for (const p of PILLAR_IDS) out[p] = load[p] > 0 ? clamp01((out[p] / load[p]) * (1 - clamp01(levels[p]))) : 0;
  return out;
}

/** Pillars sorted weakest first (ties keep PRD order). */
export function weakestPillars(levels: PillarLevels, n = 2): PillarId[] {
  return [...PILLAR_IDS].sort((a, b) => clamp01(levels[a]) - clamp01(levels[b]) || PILLAR_IDS.indexOf(a) - PILLAR_IDS.indexOf(b)).slice(0, n);
}

/** Descriptive (non-grading) words for a pillar level. */
export function levelWord(v: number): string {
  const x = clamp01(v);
  if (x < 0.25) return 'masih tipis';
  if (x < 0.5) return 'mulai tumbuh';
  if (x < 0.75) return 'cukup terbangun';
  return 'terbangun kuat';
}

/** One-line reflection on the whole shield, never a grade. */
export function shieldReflection(levels: PillarLevels): string {
  const s = shieldStrength(levels);
  const [w] = weakestPillars(levels, 1);
  const name = pillarById(w).short;
  if (s < 0.3) return `Perisai masih tipis di banyak sisi. Mulai dari satu langkah kecil, misalnya di pilar "${name}".`;
  if (s < 0.6) return `Perisai mulai terbentuk. Celah paling lebar ada di pilar "${name}": apa satu langkah yang bisa kamu coba minggu ini?`;
  if (s < 0.85) return `Perisai sudah cukup kokoh. Rawat kebiasaan baikmu dan perkuat pilar "${name}".`;
  return 'Perisai kokoh di semua sisi. Tetap waspada: situasi baru bisa muncul, dan meminta bantuan selalu boleh.';
}

/**
 * Deterministic pseudo-random (mulberry32) so the shield animation can be
 * replayed and tested.
 */
export function rng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/* ------------------------------------------------------------ skenario ---- */

export type ScenarioId = 'rokok' | 'pil' | 'lem' | 'minuman';
export type ResponseId = 'pasif' | 'agresif' | 'asertif';
export type Tone = 'risiko' | 'konflik' | 'aman';

/** Item ids of the generated `m4-akibat` sheet. */
export const CONSEQUENCE_ICONS = ['paru', 'otak', 'jantung', 'candu', 'hukum', 'konflik', 'renggang', 'tenang', 'jempol', 'prestasi', 'telepon', 'puskesmas'] as const;
export type ConsequenceIcon = (typeof CONSEQUENCE_ICONS)[number];

export interface ConsequenceStep {
  icon: ConsequenceIcon;
  title: string;
  text: string;
}

export interface ResponseOutcome {
  /** kalimat/sikap tokoh pada respons ini */
  line: string;
  /** bahasa tubuh singkat */
  body: string;
  tone: Tone;
  short: ConsequenceStep[];
  long: ConsequenceStep[];
}

export interface Scenario {
  id: ScenarioId;
  no: number;
  title: string;
  short: string;
  /** layer set of the generated scene */
  set: string;
  protagonist: 'Raka' | 'Sari';
  place: string;
  /** ajakan dari teman */
  offer: string;
  /** fakta netral: mengapa situasi ini berisiko */
  fact: string;
  outcomes: Record<ResponseId, ResponseOutcome>;
}

export const RESPONSES: Array<{ id: ResponseId; label: string; sub: string; color: string; desc: string }> = [
  { id: 'pasif', label: 'Pasif / Mengikuti', sub: 'ragu, tidak berani menolak', color: '#d97706', desc: 'Menuruti ajakan atau diam karena sungkan. Keinginan diri sendiri tidak tersampaikan.' },
  { id: 'agresif', label: 'Agresif', sub: 'menolak sambil marah', color: '#dc2626', desc: 'Menolak dengan membentak, menghina, atau menyerang. Zatnya tertolak, tetapi suasana memanas.' },
  { id: 'asertif', label: 'Asertif', sub: 'tegas, sopan & mengalihkan', color: '#16a34a', desc: 'Menolak dengan jelas dan tenang, memberi alasan, menawarkan kegiatan lain, lalu pergi bila perlu.' },
];
export const responseById = (id: ResponseId) => RESPONSES.find((r) => r.id === id)!;

const AGRESIF_SOCIAL = {
  short2: { icon: 'konflik', title: 'Suasana memanas', text: 'Teman merasa dipermalukan dan bisa balas menantang atau mengejek.' },
  long1: { icon: 'renggang', title: 'Hubungan renggang', text: 'Pertemanan bisa rusak, padahal tujuannya hanya menolak zat, bukan orangnya.' },
} as const;

export const SCENARIOS: Scenario[] = [
  {
    id: 'rokok',
    no: 1,
    title: 'Ditawari rokok/vape di tongkrongan',
    short: 'Rokok/vape',
    set: 'm4-rokok',
    protagonist: 'Raka',
    place: 'Tongkrongan dekat warung, sore hari',
    offer: '"Ayo, Ka, coba sekali aja. Rasa mangga, nggak bikin batuk kok."',
    fact: 'Rokok dan cairan vape umumnya mengandung nikotin, zat adiktif yang cepat memicu ketergantungan pada otak remaja. Rasa buah tidak membuatnya aman.',
    outcomes: {
      pasif: {
        line: '"Eh… ya udah deh, sekali aja…"',
        body: 'Bahu turun, menghindari kontak mata, ikut karena sungkan.',
        tone: 'risiko',
        short: [
          { icon: 'paru', title: 'Saluran napas teriritasi', text: 'Batuk, tenggorokan perih, dan napas lebih pendek saat berolahraga.' },
          { icon: 'otak', title: 'Otak mendapat nikotin', text: 'Nikotin memicu lonjakan dopamin singkat sehingga muncul keinginan mengulang.' },
        ],
        long: [
          { icon: 'candu', title: 'Risiko ketergantungan', text: 'Ajakan berikutnya lebih sulit ditolak; kebiasaan bisa berlanjut sampai dewasa.' },
          { icon: 'jantung', title: 'Beban jantung & paru', text: 'Paparan berulang meningkatkan risiko gangguan paru dan pembuluh darah.' },
        ],
      },
      agresif: {
        line: '"Gila lo! Bego banget sih ngerokok, jauh-jauh sana!"',
        body: 'Membentak, menunjuk, tangan mengepal.',
        tone: 'konflik',
        short: [
          { icon: 'tenang', title: 'Tidak terpapar nikotin', text: 'Tubuh tetap aman dari zat yang ditawarkan.' },
          AGRESIF_SOCIAL.short2,
        ],
        long: [
          AGRESIF_SOCIAL.long1,
          { icon: 'konflik', title: 'Bisa jadi sasaran tantangan', text: 'Teman yang tersinggung mungkin terus menantang di lain waktu.' },
        ],
      },
      asertif: {
        line: '"Nggak, makasih. Aku mau jaga napas buat latihan bola. Main bola aja yuk!"',
        body: 'Berdiri tegak, tersenyum, telapak tangan terbuka, menawarkan main bola.',
        tone: 'aman',
        short: [
          { icon: 'tenang', title: 'Tetap aman & tenang', text: 'Tidak terpapar nikotin dan suasana tetap bersahabat.' },
          { icon: 'jempol', title: 'Keputusan dihargai', text: 'Penolakan yang jelas dan sopan biasanya membuat ajakan berhenti.' },
        ],
        long: [
          { icon: 'prestasi', title: 'Hobi & stamina terjaga', text: 'Napas sehat mendukung olahraga dan prestasi.' },
          { icon: 'jempol', title: 'Percaya diri bertambah', text: 'Makin sering berlatih menolak, makin mudah di situasi berikutnya.' },
        ],
      },
    },
  },
  {
    id: 'pil',
    no: 2,
    title: 'Ditawari "pil penambah fokus" menjelang ujian',
    short: 'Pil "fokus"',
    set: 'm4-pil',
    protagonist: 'Sari',
    place: 'Depan tempat bimbel, sore menjelang ujian',
    offer: '"Sar, mau nilai bagus? Minum ini, dijamin kuat begadang dan fokus."',
    fact: 'Pil tanpa label atau tanpa resep bisa berisi obat keras atau psikotropika. Dosis dan isinya tidak jelas; efeknya pada jantung dan otak tidak bisa diperkirakan.',
    outcomes: {
      pasif: {
        line: '"Hmm… boleh deh, aku lagi panik banget soal ujian…"',
        body: 'Ragu, menunduk, tangan memegang tengkuk.',
        tone: 'risiko',
        short: [
          { icon: 'jantung', title: 'Jantung berdebar', text: 'Zat stimulan bisa membuat jantung berdebar, gelisah, dan sulit tidur.' },
          { icon: 'otak', title: 'Fokus justru terganggu', text: 'Kurang tidur dan cemas membuat konsentrasi saat ujian menurun.' },
        ],
        long: [
          { icon: 'candu', title: 'Bergantung pada pil', text: 'Muncul anggapan "tanpa pil tidak bisa belajar", awal dari ketergantungan.' },
          { icon: 'hukum', title: 'Masalah hukum', text: 'Memiliki atau memakai psikotropika tanpa resep melanggar UU di Indonesia.' },
        ],
      },
      agresif: {
        line: '"Kamu mau ngeracunin aku ya?! Pergi sana!"',
        body: 'Berteriak dan menuduh.',
        tone: 'konflik',
        short: [
          { icon: 'tenang', title: 'Tidak menelan pil', text: 'Tubuh aman dari zat yang tidak jelas isinya.' },
          AGRESIF_SOCIAL.short2,
        ],
        long: [
          AGRESIF_SOCIAL.long1,
          { icon: 'otak', title: 'Stres ujian belum tertangani', text: 'Penolakan sudah berhasil, tetapi sumber stres belum dicarikan jalan keluar.' },
        ],
      },
      asertif: {
        line: '"Makasih, tapi aku nggak minum obat tanpa resep. Belajar bareng aja yuk, aku punya rangkuman."',
        body: 'Tenang, tersenyum, mengangkat buku dan mengajak belajar bersama.',
        tone: 'aman',
        short: [
          { icon: 'tenang', title: 'Tetap aman', text: 'Tidak menelan zat yang tidak jelas isinya.' },
          { icon: 'prestasi', title: 'Belajar bersama', text: 'Mengalihkan ke cara sehat: belajar bareng, istirahat cukup.' },
        ],
        long: [
          { icon: 'prestasi', title: 'Kebiasaan belajar sehat', text: 'Tidur cukup dan jadwal belajar teratur lebih efektif dari pil apa pun.' },
          { icon: 'telepon', title: 'Tahu kapan minta bantuan', text: 'Bisa bercerita soal stres ujian ke orang tua atau guru BK.' },
        ],
      },
    },
  },
  {
    id: 'lem',
    no: 3,
    title: 'Diajak mencium uap lem/inhalansia',
    short: 'Uap lem',
    set: 'm4-lem',
    protagonist: 'Raka',
    place: 'Gang sepi di belakang rumah',
    offer: '"Sini, Ka, cobain. Bikin melayang, murah lagi."',
    fact: 'Uap pelarut (lem, tiner) adalah inhalansia yang menekan sistem saraf pusat. Bahkan sekali hirup bisa mengganggu irama jantung dan merusak sel saraf.',
    outcomes: {
      pasif: {
        line: '"Aduh… aku nggak enak nolak sih…"',
        body: 'Ragu, menunduk, tidak berani menatap.',
        tone: 'risiko',
        short: [
          { icon: 'otak', title: 'Pusing & linglung', text: 'Pelarut menekan kerja otak: pusing, mual, sulit berpikir jernih.' },
          { icon: 'jantung', title: 'Irama jantung terganggu', text: 'Inhalansia dapat memicu gangguan irama jantung yang berbahaya.' },
        ],
        long: [
          { icon: 'otak', title: 'Kerusakan saraf', text: 'Paparan berulang dapat merusak sel saraf, ingatan, dan koordinasi.' },
          { icon: 'candu', title: 'Kebiasaan berulang', text: 'Karena murah dan mudah didapat, ajakan cenderung berulang.' },
        ],
      },
      agresif: {
        line: '"Dasar aneh! Gue laporin lo semua!"',
        body: 'Membentak dan mengancam.',
        tone: 'konflik',
        short: [
          { icon: 'tenang', title: 'Tidak menghirup', text: 'Saraf dan jantung aman dari uap pelarut.' },
          AGRESIF_SOCIAL.short2,
        ],
        long: [
          AGRESIF_SOCIAL.long1,
          { icon: 'konflik', title: 'Rasa tidak aman', text: 'Ancaman bisa membuat suasana di lingkungan rumah jadi tegang.' },
        ],
      },
      asertif: {
        line: '"Nggak ah, itu bahaya buat otak. Aku mau ke lapangan badminton, ikut yuk!"',
        body: 'Tegak, tersenyum, menunjuk ke lapangan, lalu beranjak pergi.',
        tone: 'aman',
        short: [
          { icon: 'tenang', title: 'Tetap aman', text: 'Tidak menghirup uap pelarut dan pergi ke tempat terbuka.' },
          { icon: 'jempol', title: 'Memberi contoh', text: 'Ajakan ke kegiatan lain bisa membuat teman ikut berpikir ulang.' },
        ],
        long: [
          { icon: 'prestasi', title: 'Otak berkembang optimal', text: 'Sistem saraf remaja yang masih tumbuh tetap terlindungi.' },
          { icon: 'telepon', title: 'Bisa melapor dengan aman', text: 'Ceritakan ke orang tua atau guru BK agar teman itu juga bisa dibantu.' },
        ],
      },
    },
  },
  {
    id: 'minuman',
    no: 4,
    title: 'Menerima minuman tanpa label di acara',
    short: 'Minuman tanpa label',
    set: 'm4-minuman',
    protagonist: 'Sari',
    place: 'Pesta di halaman tetangga, malam hari',
    offer: '"Sar, cobain minuman spesial ini. Seger banget, rahasia racikannya!"',
    fact: 'Minuman tanpa label tidak bisa diketahui isinya: bisa mengandung alkohol, obat penenang, atau zat lain. Memeriksa label dan sumber minuman adalah bentuk perlindungan diri.',
    outcomes: {
      pasif: {
        line: '"Oh… iya deh, makasih…" (menerima karena sungkan)',
        body: 'Ragu-ragu, tersenyum canggung, tidak bertanya isinya.',
        tone: 'risiko',
        short: [
          { icon: 'otak', title: 'Isi tidak diketahui', text: 'Bila berisi alkohol atau penenang: pusing, mengantuk, kesadaran menurun.' },
          { icon: 'jantung', title: 'Sulit menjaga diri', text: 'Kesadaran yang turun membuat sulit mengambil keputusan aman di keramaian.' },
        ],
        long: [
          { icon: 'candu', title: 'Kebiasaan tidak memeriksa', text: 'Terbiasa menerima minuman apa saja meningkatkan risiko di acara berikutnya.' },
          { icon: 'puskesmas', title: 'Butuh pertolongan medis', text: 'Jika tubuh bereaksi buruk, perlu segera dibawa ke puskesmas/IGD.' },
        ],
      },
      agresif: {
        line: '"Ih, jijik! Kamu pasti campur sesuatu ya!" (membuang minuman)',
        body: 'Marah, menuduh di depan orang banyak.',
        tone: 'konflik',
        short: [
          { icon: 'tenang', title: 'Tidak meminum', text: 'Tubuh aman dari isi minuman yang tidak jelas.' },
          AGRESIF_SOCIAL.short2,
        ],
        long: [
          AGRESIF_SOCIAL.long1,
          { icon: 'konflik', title: 'Acara jadi tegang', text: 'Tuduhan di depan umum bisa memicu keributan.' },
        ],
      },
      asertif: {
        line: '"Makasih, aku udah bawa air minum sendiri. Aku cuma minum yang kemasannya jelas."',
        body: 'Tersenyum tenang, mengangkat botol air mineral miliknya.',
        tone: 'aman',
        short: [
          { icon: 'tenang', title: 'Tetap aman', text: 'Hanya minum dari kemasan tersegel yang jelas labelnya.' },
          { icon: 'jempol', title: 'Acara tetap seru', text: 'Penolakan halus tidak merusak suasana.' },
        ],
        long: [
          { icon: 'jempol', title: 'Kebiasaan protektif', text: 'Membawa minum sendiri dan memeriksa label menjadi kebiasaan otomatis.' },
          { icon: 'prestasi', title: 'Dipercaya orang tua', text: 'Orang tua lebih tenang memberi izin ke acara karena kamu bisa menjaga diri.' },
        ],
      },
    },
  },
];

export const SCENARIO_IDS = SCENARIOS.map((s) => s.id);
export const scenarioById = (id: ScenarioId) => SCENARIOS.find((s) => s.id === id)!;

export function outcomeOf(scenario: ScenarioId, response: ResponseId): ResponseOutcome {
  return scenarioById(scenario).outcomes[response];
}

/* --------------------------------------------- alur konsekuensi (graf) ---- */

export type FlowKind = 'situasi' | 'respons' | 'pendek' | 'panjang';

export interface FlowNode {
  id: string;
  kind: FlowKind;
  title: string;
  text: string;
  icon?: ConsequenceIcon;
  tone: Tone | 'netral';
  /** column 0…3 (situasi → respons → pendek → panjang) and row 0…n−1 within the column */
  col: number;
  row: number;
  rows: number;
}

export interface FlowEdge {
  from: string;
  to: string;
}

/**
 * Branching flow: situasi → respons yang dipilih → 2 akibat jangka pendek →
 * masing-masing ke akibat jangka panjang di barisnya. Pure data; the scene
 * lays it out.
 */
export function consequenceFlow(scenario: ScenarioId, response: ResponseId): { nodes: FlowNode[]; edges: FlowEdge[] } {
  const sc = scenarioById(scenario);
  const out = sc.outcomes[response];
  const r = responseById(response);
  const nodes: FlowNode[] = [
    { id: 'situasi', kind: 'situasi', title: 'Situasi', text: sc.title, tone: 'netral', col: 0, row: 0, rows: 1 },
    { id: 'respons', kind: 'respons', title: r.label, text: out.line, tone: out.tone, col: 1, row: 0, rows: 1 },
  ];
  const edges: FlowEdge[] = [{ from: 'situasi', to: 'respons' }];
  out.short.forEach((s, i) => {
    nodes.push({ id: `pendek-${i}`, kind: 'pendek', title: s.title, text: s.text, icon: s.icon, tone: out.tone, col: 2, row: i, rows: out.short.length });
    edges.push({ from: 'respons', to: `pendek-${i}` });
  });
  out.long.forEach((s, i) => {
    nodes.push({ id: `panjang-${i}`, kind: 'panjang', title: s.title, text: s.text, icon: s.icon, tone: out.tone, col: 3, row: i, rows: out.long.length });
    edges.push({ from: `pendek-${Math.min(i, out.short.length - 1)}`, to: `panjang-${i}` });
  });
  return { nodes, edges };
}

/* -------------------------------------------- teknik & bank kalimat ---- */

export type TechniqueId = 'tolak' | 'alasan' | 'alternatif' | 'pergi';

export const TECHNIQUE: Array<{ id: TechniqueId; no: number; label: string; desc: string }> = [
  { id: 'tolak', no: 1, label: 'Katakan "tidak" dengan tegas', desc: 'Jelas, tidak bertele-tele, suara tenang, tatap mata lawan bicara.' },
  { id: 'alasan', no: 2, label: 'Beri alasan singkat', desc: 'Alasan pribadi yang jujur; tidak perlu berdebat panjang.' },
  { id: 'alternatif', no: 3, label: 'Tawarkan kegiatan lain', desc: 'Alihkan topik ke kegiatan positif supaya suasana tetap baik.' },
  { id: 'pergi', no: 4, label: 'Tinggalkan situasi', desc: 'Jika terus dipaksa, pergi dengan sopan dan cari orang dewasa tepercaya.' },
];

export interface Refusal {
  id: string;
  scenario: ScenarioId;
  step: TechniqueId;
  text: string;
}

const R = (scenario: ScenarioId, step: TechniqueId, n: number, text: string): Refusal => ({ id: `${scenario}-${step}-${n}`, scenario, step, text });

export const REFUSALS: Refusal[] = [
  R('rokok', 'tolak', 1, 'Nggak, makasih. Aku nggak ngerokok, termasuk vape.'),
  R('rokok', 'alasan', 1, 'Aku lagi latihan bola, butuh napas yang kuat.'),
  R('rokok', 'alasan', 2, 'Rasa buah tetap ada nikotinnya, aku nggak mau ketagihan.'),
  R('rokok', 'alternatif', 1, 'Mending kita main bola atau mabar aja, yuk!'),
  R('rokok', 'pergi', 1, 'Aku duluan ya, udah ditunggu di rumah.'),
  R('pil', 'tolak', 1, 'Makasih, tapi aku nggak minum obat apa pun tanpa resep dokter.'),
  R('pil', 'alasan', 1, 'Aku nggak tahu isinya, nanti malah bikin jantung berdebar pas ujian.'),
  R('pil', 'alternatif', 1, 'Belajar bareng aja yuk, aku punya rangkuman bab ini.'),
  R('pil', 'alternatif', 2, 'Aku lebih fokus kalau tidurnya cukup. Istirahat dulu, yuk.'),
  R('pil', 'pergi', 1, 'Aku masuk kelas duluan ya. Semangat ujiannya!'),
  R('lem', 'tolak', 1, 'Nggak ah, aku nggak mau.'),
  R('lem', 'alasan', 1, 'Uap lem itu bisa merusak otak dan bikin jantung kacau.'),
  R('lem', 'alternatif', 1, 'Ke lapangan badminton aja, yuk. Seru!'),
  R('lem', 'pergi', 1, 'Aku pulang dulu ya, dipanggil ibu.'),
  R('lem', 'pergi', 2, 'Kalau kamu butuh teman cerita, kita bisa ngobrol ke guru BK bareng.'),
  R('minuman', 'tolak', 1, 'Makasih, aku nggak minum yang nggak ada labelnya.'),
  R('minuman', 'alasan', 1, 'Aku cuma minum dari kemasan tersegel, biar aman.'),
  R('minuman', 'alternatif', 1, 'Aku udah bawa air minum sendiri. Ayo foto bareng aja!'),
  R('minuman', 'pergi', 1, 'Aku ke tempat teman-temanku dulu ya.'),
  R('minuman', 'pergi', 2, 'Aku dijemput jam sembilan, pamit duluan ya.'),
];

export function refusalsFor(scenario: ScenarioId): Refusal[] {
  return REFUSALS.filter((r) => r.scenario === scenario).sort((a, b) => TECHNIQUE.findIndex((t) => t.id === a.step) - TECHNIQUE.findIndex((t) => t.id === b.step));
}

/* ------------------------------------------------------- kanal bantuan ---- */

export const HELP_CHANNELS: Array<{ id: string; name: string; how: string; icon: string; sheet: 'm4-ikon' | 'm4-akibat' }> = [
  { id: 'bk', name: 'Guru BK / wali kelas', how: 'Datangi ruang BK saat istirahat atau minta waktu bicara. Ceritamu dijaga kerahasiaannya.', icon: 'komunikasi', sheet: 'm4-ikon' },
  { id: 'ortu', name: 'Orang tua / wali', how: 'Pilih waktu santai untuk bercerita. Mulai dengan "Aku mau cerita sesuatu yang bikin aku bingung…"', icon: 'teman', sheet: 'm4-ikon' },
  { id: 'puskesmas', name: 'Puskesmas', how: 'Layanan kesehatan remaja (PKPR) bisa konsultasi dan memeriksa bila ada keluhan setelah terpapar zat.', icon: 'puskesmas', sheet: 'm4-akibat' },
  { id: 'bnn', name: 'Call Center BNN 184', how: 'Telepon 184 untuk informasi, konsultasi, dan rehabilitasi narkoba, gratis dan rahasia.', icon: 'telepon', sheet: 'm4-akibat' },
];

export const ASSERTIVE_GUIDE: string[] = [
  'Berdiri tegak, tatap mata, suara tenang tapi jelas.',
  'Gunakan kalimat "aku": "Aku nggak mau", bukan "Kamu bodoh".',
  'Tolak ajakannya, bukan orangnya. Tetap ramah.',
  'Tidak perlu minta maaf berlebihan atau berdebat panjang.',
  'Ulangi penolakan dengan kalimat yang sama bila terus dipaksa (teknik "kaset rusak").',
  'Pergi dan cari orang dewasa tepercaya jika merasa tidak aman.',
];
