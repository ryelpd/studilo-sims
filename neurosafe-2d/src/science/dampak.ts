/* ============================================================================
 * Modul 3 — Simulator Dampak Fisiologis, Psikologis & Sosial (TP 3 & TP 5).
 *
 * Model sederhana (edukatif, bukan klinis): untuk tiap profil zat
 * (nikotin, alkohol, inhalansia, psikotropika & narkotika) setiap dampak punya
 * tiga titik kunci — Jangka Pendek (t = 0), Menengah (t = 0,5), Panjang
 * (t = 1) — dan nilai di antaranya diinterpolasi halus. Nilai 0…1 = tingkat
 * kerusakan / keparahan relatif; fungsi organ = 1 − kerusakan.
 *
 * Komparator Dosis & Risiko: kurva dosis, toleransi dan risiko ketergantungan
 * per minggu untuk Penggunaan Terkontrol Medis vs Penyalahgunaan Tanpa
 * Pengawasan.
 * ========================================================================== */

import { SUBSTANCE_BY_ID, type Category } from './substances';

export type ProfileId = 'nikotin' | 'alkohol' | 'inhalansia' | 'narkotika';
export type GroupId = 'harian' | 'narkotika';
export type OrganId = 'otak' | 'pembuluh' | 'paru' | 'hati' | 'ginjal';
export type PsychId = 'emosi' | 'agresif' | 'paranoid' | 'depresi' | 'motivasi' | 'psikosis';
export type SocialId = 'keluarga' | 'menarik' | 'prestasi' | 'hukum';
export type StageId = 'pendek' | 'menengah' | 'panjang';
type Keys = readonly [number, number, number];

export const HARIAN: ProfileId[] = ['nikotin', 'alkohol', 'inhalansia'];

export const PROFILE: Record<ProfileId, { label: string; short: string; group: GroupId; color: string; category: Category; catalog: string[]; note: string }> = {
  nikotin: {
    label: 'Nikotin (rokok & vape)',
    short: 'Nikotin',
    group: 'harian',
    color: '#d97706',
    category: 'lainnya',
    catalog: ['nikotin'],
    note: 'Stimulan. Asap rokok membawa tar & karbon monoksida; uap vape membawa nikotin & partikel halus.',
  },
  alkohol: {
    label: 'Alkohol (etanol)',
    short: 'Alkohol',
    group: 'harian',
    color: '#0891b2',
    category: 'lainnya',
    catalog: ['alkohol'],
    note: 'Depresan. Dipecah di hati; beban terbesar ada pada hati dan otak.',
  },
  inhalansia: {
    label: 'Inhalansia (uap lem, tiner)',
    short: 'Inhalansia',
    group: 'harian',
    color: '#65a30d',
    category: 'lainnya',
    catalog: ['inhalansia'],
    note: 'Depresan & halusinogen. Uap pelarut beracun langsung merusak sel saraf, jantung, hati dan ginjal.',
  },
  narkotika: {
    label: 'Psikotropika & Narkotika',
    short: 'Narkotika',
    group: 'narkotika',
    color: '#7c3aed',
    category: 'narkotika',
    catalog: ['opium', 'metamfetamin', 'ganja', 'ekstasi'],
    note: 'Gambaran gabungan opioid (heroin), stimulan sintetis (sabu, ekstasi) dan ganja. Toleransi tumbuh cepat sehingga dosis terus naik.',
  },
};

export const GROUP: Record<GroupId, { label: string; desc: string }> = {
  harian: { label: 'Zat Adiktif Harian', desc: 'Nikotin, alkohol, inhalansia — mudah dijumpai di sekitar kita.' },
  narkotika: { label: 'Psikotropika & Narkotika', desc: 'Zat yang peredarannya dilarang/diawasi undang-undang.' },
};

export const STAGES: Array<{ id: StageId; label: string; t: number; desc: string }> = [
  { id: 'pendek', label: 'Jangka Pendek', t: 0, desc: 'Pemakaian awal: hitungan jam hingga beberapa minggu.' },
  { id: 'menengah', label: 'Jangka Menengah', t: 0.5, desc: 'Pemakaian rutin: beberapa bulan, toleransi mulai tumbuh.' },
  { id: 'panjang', label: 'Jangka Panjang', t: 1, desc: 'Pemakaian bertahun-tahun: kerusakan menumpuk, sebagian menetap.' },
];

export const clamp01 = (v: number) => Math.min(1, Math.max(0, v));

/** Tahap terdekat untuk posisi slider t (0…1). */
export function stageAt(t: number): StageId {
  const x = clamp01(t);
  return x < 0.25 ? 'pendek' : x < 0.75 ? 'menengah' : 'panjang';
}

/** Interpolasi halus (smoothstep per segmen) antar tiga titik kunci. */
export function keyAt(k: Keys, t: number): number {
  const x = clamp01(t);
  const [a, b, u] = x <= 0.5 ? [k[0], k[1], x / 0.5] : [k[1], k[2], (x - 0.5) / 0.5];
  const s = u * u * (3 - 2 * u);
  return a + (b - a) * s;
}

/* ------------------------------------------------------------- organs ---- */

export const ORGANS: Array<{ id: OrganId; label: string; system: 'saraf' | 'kardio' | 'hatiginjal'; fn: string; color: string }> = [
  { id: 'otak', label: 'Otak & Saraf', system: 'saraf', fn: 'Pusat kendali: berpikir, mengingat, mengatur emosi dan gerak.', color: '#db2777' },
  { id: 'pembuluh', label: 'Jantung & Pembuluh Darah', system: 'kardio', fn: 'Memompa dan mengalirkan darah berisi oksigen ke seluruh tubuh.', color: '#dc2626' },
  { id: 'paru', label: 'Paru-paru', system: 'kardio', fn: 'Menukar oksigen dan karbon dioksida di alveolus.', color: '#0ea5e9' },
  { id: 'hati', label: 'Hati', system: 'hatiginjal', fn: 'Menetralkan racun (detoksifikasi) dan mengolah zat makanan.', color: '#b45309' },
  { id: 'ginjal', label: 'Ginjal', system: 'hatiginjal', fn: 'Menyaring darah dan membuang sisa racun lewat urine.', color: '#7c3aed' },
];
export const ORGAN_BY_ID = Object.fromEntries(ORGANS.map((o) => [o.id, o])) as Record<OrganId, (typeof ORGANS)[number]>;

/** Kerusakan organ [pendek, menengah, panjang] per profil. */
const ORGAN_KEYS: Record<ProfileId, Record<OrganId, Keys>> = {
  nikotin: { otak: [0.08, 0.22, 0.4], pembuluh: [0.2, 0.45, 0.75], paru: [0.18, 0.55, 0.9], hati: [0.02, 0.08, 0.15], ginjal: [0.03, 0.1, 0.25] },
  alkohol: { otak: [0.25, 0.45, 0.7], pembuluh: [0.1, 0.3, 0.55], paru: [0.02, 0.05, 0.1], hati: [0.15, 0.55, 0.92], ginjal: [0.05, 0.2, 0.4] },
  inhalansia: { otak: [0.35, 0.65, 0.92], pembuluh: [0.3, 0.45, 0.65], paru: [0.2, 0.4, 0.6], hati: [0.1, 0.4, 0.7], ginjal: [0.1, 0.4, 0.72] },
  narkotika: { otak: [0.3, 0.65, 0.95], pembuluh: [0.3, 0.6, 0.85], paru: [0.2, 0.45, 0.7], hati: [0.1, 0.45, 0.8], ginjal: [0.1, 0.4, 0.7] },
};

/** Tingkat kerusakan organ 0…1. */
export const organDamage = (p: ProfileId, organ: OrganId, t: number) => keyAt(ORGAN_KEYS[p][organ], t);
/** Fungsi organ 0…1 (= 1 − kerusakan). */
export const organFunction = (p: ProfileId, organ: OrganId, t: number) => 1 - organDamage(p, organ, t);

export function allDamage(p: ProfileId, t: number): Record<OrganId, number> {
  return Object.fromEntries(ORGANS.map((o) => [o.id, organDamage(p, o.id, t)])) as Record<OrganId, number>;
}

/** Indeks kesehatan fisik 0…1 (rata-rata fungsi organ). */
export const healthIndex = (p: ProfileId, t: number) => ORGANS.reduce((s, o) => s + organFunction(p, o.id, t), 0) / ORGANS.length;

/**
 * Opasitas dua plate kerusakan (Menengah, Panjang) di atas gambar sehat untuk
 * kerusakan d: 0 → sehat, 0,5 → plate menengah penuh, 1 → plate panjang penuh.
 */
export function damagePlates(d: number): { menengah: number; panjang: number } {
  const x = clamp01(d);
  return { menengah: clamp01(x / 0.5), panjang: clamp01((x - 0.5) / 0.5) };
}

export function severity(v: number): { label: string; tone: 'good' | 'warn' | 'bad' } {
  if (v < 0.2) return { label: 'Ringan', tone: 'good' };
  if (v < 0.5) return { label: 'Sedang', tone: 'warn' };
  if (v < 0.75) return { label: 'Berat', tone: 'bad' };
  return { label: 'Sangat berat', tone: 'bad' };
}

/** Uraian per organ × profil × tahap [pendek, menengah, panjang]. */
export const ORGAN_NOTES: Record<ProfileId, Record<OrganId, [string, string, string]>> = {
  nikotin: {
    otak: ['Dopamin melonjak sesaat lalu turun; muncul dorongan merokok lagi.', 'Reseptor nikotinik bertambah (toleransi); sulit fokus bila tidak merokok.', 'Risiko stroke naik karena pembuluh darah otak menyempit.'],
    pembuluh: ['Pembuluh darah menyempit, denyut jantung & tekanan darah naik.', 'Dinding pembuluh menebal; tekanan darah tinggi lebih sering.', 'Plak menyumbat arteri: risiko serangan jantung & stroke.'],
    paru: ['Saluran napas teriritasi, batuk; karbon monoksida mengurangi oksigen darah.', 'Tar menumpuk, rambut getar (silia) rusak, mudah sesak & infeksi.', 'Paru-paru menghitam dan kaku (PPOK); risiko kanker paru tinggi.'],
    hati: ['Hati bekerja menguraikan nikotin.', 'Beban detoksifikasi bertambah.', 'Kerusakan hati ringan; risiko meningkat bila disertai alkohol.'],
    ginjal: ['Pembuluh darah ginjal menyempit sesaat.', 'Aliran darah ke ginjal berkurang.', 'Fungsi saring ginjal menurun perlahan.'],
  },
  alkohol: {
    otak: ['Refleks, koordinasi, dan penilaian melambat; bicara cadel.', 'Gangguan memori & konsentrasi belajar; toleransi tumbuh.', 'Sel saraf rusak, jaringan otak menyusut; gangguan memori menetap.'],
    pembuluh: ['Pembuluh darah melebar lalu tekanan darah naik.', 'Tekanan darah tinggi, irama jantung bisa tidak teratur.', 'Otot jantung melemah (kardiomiopati).'],
    paru: ['Refleks batuk menurun.', 'Daya tahan paru terhadap infeksi berkurang.', 'Risiko radang paru meningkat.'],
    hati: ['Hati bekerja keras memecah etanol.', 'Lemak menumpuk di hati (perlemakan hati) lalu meradang (hepatitis alkoholik).', 'Sirosis: jaringan hati mengeras dan berbenjol, fungsi hilang.'],
    ginjal: ['Lebih sering buang air kecil, tubuh kekurangan cairan.', 'Keseimbangan cairan & garam terganggu.', 'Fungsi ginjal menurun; risiko gagal ginjal.'],
  },
  inhalansia: {
    otak: ['Pusing, bingung, halusinasi; kesadaran menurun.', 'Gangguan memori & konsentrasi; sel saraf mulai rusak.', 'Kerusakan permanen sel saraf: sulit berpikir, berjalan, berbicara.'],
    pembuluh: ['Jantung peka terhadap adrenalin: irama tak teratur mendadak (bisa fatal).', 'Gangguan irama jantung makin sering.', 'Otot jantung rusak.'],
    paru: ['Uap pelarut mengiritasi saluran napas; oksigen berkurang.', 'Paru-paru meradang, sesak napas.', 'Jaringan paru rusak.'],
    hati: ['Hati menguraikan pelarut beracun.', 'Peradangan hati (hepatitis toksik).', 'Kerusakan hati berat.'],
    ginjal: ['Ginjal menyaring racun pelarut.', 'Sel-sel ginjal mulai rusak.', 'Gagal ginjal akibat beban racun.'],
  },
  narkotika: {
    otak: ['Opioid menekan pusat napas; stimulan memicu lonjakan dopamin berlebihan.', 'Gangguan memori & konsentrasi; toleransi dan ketergantungan berat.', 'Kerusakan permanen sel saraf; risiko kejang & stroke.'],
    pembuluh: ['Stimulan: jantung berdebar, tekanan darah melonjak.', 'Gangguan irama jantung; pembuluh darah menyempit.', 'Serangan jantung, stroke; jarum suntik bergantian bisa menginfeksi katup jantung.'],
    paru: ['Opioid memperlambat napas — overdosis dapat menghentikan napas.', 'Asap/uap merusak saluran napas.', 'Paru-paru rusak dan mudah terinfeksi.'],
    hati: ['Hati menguraikan zat sintetis.', 'Peradangan hati; risiko hepatitis B/C dari jarum suntik bergantian.', 'Sirosis atau kanker hati, terutama bila terinfeksi hepatitis.'],
    ginjal: ['Dehidrasi & suhu tubuh naik (stimulan sintetis).', 'Otot rusak melepaskan protein yang membebani ginjal.', 'Gagal ginjal.'],
  },
};

/* ----------------------------------------------------- fisiologis (PRD) ---- */

export const SYSTEMS: Array<{ id: 'saraf' | 'kardio' | 'hatiginjal' | 'infeksi'; label: string; organs: OrganId[]; points: string }> = [
  { id: 'saraf', label: 'Sistem Saraf & Otak', organs: ['otak'], points: 'Kerusakan sel saraf, gangguan memori & konsentrasi belajar, kejang, hingga risiko stroke.' },
  { id: 'kardio', label: 'Kardiovaskular & Pernapasan', organs: ['pembuluh', 'paru'], points: 'Penyempitan pembuluh darah, hipertensi, gangguan irama jantung, kerusakan paru-paru.' },
  { id: 'hatiginjal', label: 'Hati & Ginjal', organs: ['hati', 'ginjal'], points: 'Peradangan hati (hepatitis toksik/sirosis) dan gagal ginjal akibat beban detoksifikasi zat racun.' },
  { id: 'infeksi', label: 'Infeksi Menular', organs: [], points: 'Risiko penularan HIV/AIDS dan Hepatitis B/C akibat penggunaan jarum suntik bergantian.' },
];

/** Tingkat sistem = rata-rata kerusakan organ penyusunnya. */
export function systemLevel(p: ProfileId, id: (typeof SYSTEMS)[number]['id'], t: number): number {
  if (id === 'infeksi') return infectionRisk(p, t);
  const s = SYSTEMS.find((x) => x.id === id)!;
  return s.organs.reduce((a, o) => a + organDamage(p, o, t), 0) / s.organs.length;
}

/** Risiko infeksi menular lewat jarum suntik bergantian — hanya jalur narkotika. */
export function infectionRisk(p: ProfileId, t: number): number {
  return p === 'narkotika' ? keyAt([0.15, 0.4, 0.6], t) : 0;
}
export const hasInfectionPath = (p: ProfileId) => p === 'narkotika';

/* --------------------------------------------------------- psikologis ---- */

export const PSYCH: Array<{ id: PsychId; label: string; desc: string }> = [
  { id: 'emosi', label: 'Emosi labil', desc: 'Suasana hati naik-turun cepat, mudah tersinggung.' },
  { id: 'agresif', label: 'Mudah marah (agresif)', desc: 'Sulit menahan marah, terutama saat putus zat.' },
  { id: 'paranoid', label: 'Cemas berlebihan (paranoid)', desc: 'Curiga dan takut tanpa alasan yang jelas.' },
  { id: 'depresi', label: 'Depresi', desc: 'Sedih berkepanjangan, merasa tidak berharga.' },
  { id: 'motivasi', label: 'Hilang motivasi belajar', desc: 'Kehilangan minat pada sekolah, hobi, dan cita-cita.' },
  { id: 'psikosis', label: 'Gangguan jiwa berat (psikosis)', desc: 'Halusinasi dan waham; kehilangan kontak dengan kenyataan.' },
];

const PSYCH_KEYS: Record<ProfileId, Record<PsychId, Keys>> = {
  nikotin: { emosi: [0.15, 0.3, 0.4], agresif: [0.08, 0.2, 0.3], paranoid: [0.02, 0.06, 0.1], depresi: [0.05, 0.18, 0.3], motivasi: [0.05, 0.18, 0.3], psikosis: [0, 0.01, 0.03] },
  alkohol: { emosi: [0.35, 0.55, 0.7], agresif: [0.35, 0.55, 0.7], paranoid: [0.05, 0.18, 0.3], depresi: [0.15, 0.45, 0.72], motivasi: [0.15, 0.45, 0.68], psikosis: [0.02, 0.1, 0.25] },
  inhalansia: { emosi: [0.3, 0.5, 0.7], agresif: [0.2, 0.4, 0.55], paranoid: [0.2, 0.4, 0.55], depresi: [0.15, 0.4, 0.62], motivasi: [0.2, 0.5, 0.78], psikosis: [0.18, 0.35, 0.55] },
  narkotika: { emosi: [0.4, 0.65, 0.85], agresif: [0.3, 0.6, 0.8], paranoid: [0.3, 0.6, 0.85], depresi: [0.3, 0.65, 0.9], motivasi: [0.3, 0.65, 0.9], psikosis: [0.15, 0.45, 0.75] },
};

export const psychLevel = (p: ProfileId, id: PsychId, t: number) => keyAt(PSYCH_KEYS[p][id], t);
export const psychIndex = (p: ProfileId, t: number) => PSYCH.reduce((s, x) => s + psychLevel(p, x.id, t), 0) / PSYCH.length;

/**
 * Bobot ekspresi wajah (tenang → cemas/mudah marah → murung/menarik diri)
 * dari indeks psikologis m (0…1). Jumlah bobot = 1.
 */
export function expressionWeights(m: number): { tenang: number; cemas: number; murung: number } {
  const x = clamp01(m);
  const murung = clamp01((x - 0.42) / 0.3);
  const cemasRaw = x < 0.38 ? clamp01((x - 0.1) / 0.28) : 1;
  const cemas = cemasRaw * (1 - murung);
  return { tenang: 1 - cemas - murung, cemas, murung };
}

/**
 * Opasitas plate yang ditumpuk di atas gambar dasar (tenang) agar hasil
 * campurannya sama dengan bobot: plate cemas α1, lalu plate murung α2.
 */
export function plateAlphas(w: { cemas: number; murung: number }): { cemas: number; murung: number } {
  const a1 = clamp01(w.cemas + w.murung);
  return { cemas: a1, murung: a1 > 0 ? clamp01(w.murung / a1) : 0 };
}

/* ------------------------------------------------------ sosial & masa depan */

export const SOCIAL: Array<{ id: SocialId; label: string; desc: string; art: string }> = [
  { id: 'keluarga', label: 'Konflik dengan keluarga', desc: 'Sering bertengkar, berbohong, kepercayaan orang tua hilang.', art: 'keluarga' },
  { id: 'menarik', label: 'Menarik diri dari pergaulan sehat', desc: 'Menjauhi teman, hobi, dan kegiatan positif.', art: 'sendiri' },
  { id: 'prestasi', label: 'Prestasi turun / putus sekolah', desc: 'Sering absen, nilai turun, hingga berhenti sekolah.', art: 'rapor' },
  { id: 'hukum', label: 'Konsekuensi hukum', desc: 'Sanksi sekolah hingga pidana (UU 35/2009 Narkotika).', art: 'hukum' },
];

const SOCIAL_KEYS: Record<ProfileId, Record<SocialId, Keys>> = {
  nikotin: { keluarga: [0.1, 0.22, 0.35], menarik: [0.04, 0.12, 0.2], prestasi: [0.05, 0.15, 0.25], hukum: [0.08, 0.12, 0.15] },
  alkohol: { keluarga: [0.25, 0.5, 0.72], menarik: [0.15, 0.35, 0.55], prestasi: [0.15, 0.45, 0.68], hukum: [0.15, 0.3, 0.45] },
  inhalansia: { keluarga: [0.2, 0.45, 0.65], menarik: [0.25, 0.5, 0.72], prestasi: [0.25, 0.55, 0.82], hukum: [0.08, 0.18, 0.3] },
  narkotika: { keluarga: [0.35, 0.7, 0.9], menarik: [0.35, 0.68, 0.9], prestasi: [0.35, 0.7, 0.95], hukum: [0.6, 0.85, 0.95] },
};

export const socialLevel = (p: ProfileId, id: SocialId, t: number) => keyAt(SOCIAL_KEYS[p][id], t);

/** Catatan hukum/sosial singkat per profil. */
export const LEGAL_NOTE: Record<ProfileId, string> = {
  nikotin: 'Rokok dilarang dijual kepada anak di bawah 21 tahun (PP 28/2024) dan dilarang di lingkungan sekolah — pelanggaran berujung sanksi sekolah.',
  alkohol: 'Minuman beralkohol terlarang dijual kepada anak di bawah 21 tahun; mabuk dapat berujung kecelakaan, perkelahian, dan urusan hukum.',
  inhalansia: 'Lem & tiner legal untuk rumah tangga, tetapi menghirupnya adalah penyalahgunaan yang membahayakan nyawa.',
  narkotika: 'Memiliki, memakai, atau mengedarkan narkotika tanpa hak adalah tindak pidana (UU No. 35 Tahun 2009). Pecandu berhak dan wajib menjalani rehabilitasi.',
};

/** Dampak dari katalog (substances.ts) untuk profil ini. */
export function catalogImpacts(p: ProfileId) {
  return PROFILE[p].catalog.map((id) => SUBSTANCE_BY_ID[id]).filter(Boolean);
}

/** Ringkasan satu kondisi (dipakai panel & ekspor). */
export function snapshot(p: ProfileId, t: number) {
  return {
    organs: allDamage(p, t),
    health: healthIndex(p, t),
    psych: Object.fromEntries(PSYCH.map((x) => [x.id, psychLevel(p, x.id, t)])) as Record<PsychId, number>,
    psychIndex: psychIndex(p, t),
    social: Object.fromEntries(SOCIAL.map((x) => [x.id, socialLevel(p, x.id, t)])) as Record<SocialId, number>,
    infection: infectionRisk(p, t),
  };
}

/** Baris tabel dampak (untuk CSV): aspek, dampak, nilai pendek/menengah/panjang. */
export function impactTable(p: ProfileId): Array<{ aspek: string; dampak: string; pendek: number; menengah: number; panjang: number; ket: string }> {
  const row = (aspek: string, dampak: string, f: (t: number) => number, ket: string) => ({ aspek, dampak, pendek: f(0), menengah: f(0.5), panjang: f(1), ket });
  const rows = [
    ...ORGANS.map((o) => row('Fisiologis', o.label, (t) => organDamage(p, o.id, t), ORGAN_NOTES[p][o.id].join(' → '))),
    ...(hasInfectionPath(p) ? [row('Fisiologis', 'Infeksi menular (HIV, Hepatitis B/C)', (t) => infectionRisk(p, t), SYSTEMS[3].points)] : []),
    ...PSYCH.map((x) => row('Psikologis', x.label, (t) => psychLevel(p, x.id, t), x.desc)),
    ...SOCIAL.map((x) => row('Sosial & Masa Depan', x.label, (t) => socialLevel(p, x.id, t), x.desc)),
  ];
  return rows;
}

/* ------------------------------------------- Komparator Dosis & Risiko ---- */

export type UseMode = 'medis' | 'tanpa';

export const COMPARE: Record<UseMode, { label: string; color: string; points: Array<{ title: string; short: string; desc: string }> }> = {
  medis: {
    label: 'Penggunaan Terkontrol Medis',
    color: '#0d9488',
    points: [
      { title: 'Resep dokter', short: 'Setelah diperiksa dokter', desc: 'Diberikan setelah diperiksa dokter, hanya untuk penyakit tertentu.' },
      { title: 'Dosis terukur', short: 'Jumlah & jadwal tertulis', desc: 'Jumlah dan jadwal minum ditentukan dan tertulis pada label apotek.' },
      { title: 'Pemantauan', short: 'Kontrol berkala ke dokter', desc: 'Dokter memeriksa efek samping dan respons tubuh secara berkala.' },
      { title: 'Berhenti bertahap', short: 'Dosis diturunkan pelan-pelan', desc: 'Dosis diturunkan pelan-pelan (tapering) agar tidak terjadi putus zat.' },
    ],
  },
  tanpa: {
    label: 'Penyalahgunaan Tanpa Pengawasan',
    color: '#dc2626',
    points: [
      { title: 'Tanpa kontrol dosis', short: 'Kandungan pil tidak pasti', desc: 'Jumlah tidak diketahui; kandungan pil tanpa label tidak pasti.' },
      { title: 'Eskalasi dosis', short: 'Dosis terus dinaikkan', desc: 'Toleransi membuat dosis terus dinaikkan untuk efek yang sama.' },
      { title: 'Mencampur zat', short: 'Efek berlipat, risiko overdosis', desc: 'Dicampur alkohol/obat lain — efek berlipat, risiko overdosis.' },
      { title: 'Sumber ilegal', short: 'Tanpa resep, melanggar hukum', desc: 'Dibeli tanpa resep dari pengedar; pelanggaran hukum.' },
    ],
  },
};

export const WEEKS = 12;
/** Batas dosis terapeutik (relatif terhadap dosis resep = 1). */
export const THERAPEUTIC = { lo: 0.75, hi: 1.25 };
/** Ambang dosis berbahaya (risiko overdosis), relatif. */
export const DANGER_DOSE = 3;
/** Minggu-minggu ketika penyalahguna mencampur zat (lonjakan). */
export const MIX_WEEKS = [5, 8, 10];

export interface ComparePoint {
  week: number;
  dose: number;
  tolerance: number;
  dependence: number;
}

/**
 * Dosis (relatif), toleransi (0…1) dan risiko ketergantungan (0…1) pada
 * minggu ke-w (0…12) untuk tiap cara pakai.
 *  - medis: dosis dinaikkan ke dosis resep pada minggu 1, tetap sampai
 *    minggu 8, lalu diturunkan bertahap ke 0 di minggu 11.
 *  - tanpa: dosis awal sama, naik ±22 %/minggu karena toleransi, dengan
 *    lonjakan saat mencampur zat.
 */
export function comparePoint(mode: UseMode, week: number): ComparePoint {
  const w = Math.min(WEEKS, Math.max(0, week));
  if (mode === 'medis') {
    const dose = w < 1 ? 0.5 + 0.5 * w : w <= 8 ? 1 : w >= 11 ? 0 : 1 - (w - 8) / 3;
    const exposure = Math.min(w, 8) / 8;
    const tolerance = 0.18 * exposure * (w > 8 ? Math.max(0, 1 - (w - 8) / 4) : 1);
    const dependence = 0.06 + 0.1 * exposure * (w > 8 ? Math.max(0.2, 1 - (w - 8) / 3) : 1);
    return { week: w, dose, tolerance, dependence };
  }
  let dose = Math.min(4.2, Math.pow(1.22, w));
  for (const m of MIX_WEEKS) dose += 1.1 * Math.exp(-((w - m) ** 2) / 0.08);
  const tolerance = 1 - Math.exp(-w / 4.5);
  const dependence = 1 / (1 + Math.exp(-(w - 5) / 1.6));
  return { week: w, dose, tolerance, dependence };
}

export function compareSeries(mode: UseMode, steps = 120): ComparePoint[] {
  return Array.from({ length: steps + 1 }, (_, i) => comparePoint(mode, (i / steps) * WEEKS));
}

export function doseZone(dose: number): { label: string; tone: 'good' | 'warn' | 'bad' } {
  if (dose <= THERAPEUTIC.hi + 1e-9) return { label: dose < 0.05 ? 'Selesai (berhenti aman)' : 'Dalam dosis terapi', tone: 'good' };
  if (dose < DANGER_DOSE) return { label: 'Di atas dosis terapi', tone: 'warn' };
  return { label: 'Zona risiko overdosis', tone: 'bad' };
}
