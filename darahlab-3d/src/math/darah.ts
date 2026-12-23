/* ============================================================================
 * DarahLab core (PRD §1, §3): one heartbeat as a moment between 0 and 1, the way
 * of the blood through the heart in step with it, the two circuits, five
 * disorders and seven habits. No scores, no penalties. All rates, pressures and
 * percentages are examples for comparing, not medical values.
 * ========================================================================== */

const { exp, max, min } = Math;
export const lembut = (a: number, b: number, x: number) => { const u = max(0, min(1, (x - a) / (b - a))); return u * u * (3 - 2 * u); };
const sisa = (x: number, m: number) => ((x % m) + m) % m;

/* ------------------------------------------------- 1. the heartbeat */
/** Moments of one beat: the atria press first, then the ventricles, then all rest and fill. */
export const SAAT = { serambi: 0.16, tutupAV: 0.18, bukaSL: 0.19, tutupSL: 0.46, bukaAV: 0.56 } as const;
/** How hard the atria press, 0…1. */
export const tekanSerambi = (u: number) => lembut(0, 0.08, u) * (1 - lembut(0.12, 0.22, u));
/** How hard the ventricles press, 0…1. */
export const tekanBilik = (u: number) => lembut(0.17, 0.3, u) * (1 - lembut(0.44, 0.6, u));
/** Valves between atrium and ventricle: 1 = open. */
export const katupAV = (u: number) => (u < 0.4 ? 1 - lembut(0.13, 0.185, u) : lembut(0.52, 0.6, u));
/** Valves between ventricle and artery: 1 = open. */
export const katupSL = (u: number) => lembut(0.185, 0.24, u) * (1 - lembut(0.43, 0.48, u));
/** Simple electrocardiogram: small P, tall QRS, round T. */
export function ekg(u: number): number {
  const g = (c: number, w: number, t: number) => { const d = sisa(u - c + 0.5, 1) - 0.5; return t * exp(-((d / w) ** 2)); };
  return g(-0.02, 0.028, 0.14) + g(0.135, 0.009, -0.12) + g(0.16, 0.012, 1) + g(0.186, 0.011, -0.24) + g(0.4, 0.046, 0.26);
}
/** A cell needs this many beats from the vein to the end of the artery. */
export const UMUR = 3;
/** Places on the way through one side of the heart. */
export const DI_SERAMBI = 0.36;
export const DI_BILIK = 0.66;
/** Way (0…1) of a cell that has been under way for `w` beats; it was born at moment 0.5. */
export function jalanJantung(w: number): number {
  // the atrium fills slowly while its valve is shut
  if (w < 1.06) return DI_SERAMBI * (w / 1.06) * (1.35 - 0.35 * (w / 1.06));
  if (w < 1.69) return DI_SERAMBI + (DI_BILIK - DI_SERAMBI) * lembut(1.06, 1.68, w);
  if (w < 1.96) return DI_BILIK + 0.18 * lembut(1.69, 1.96, w);
  if (w < 2.69) return 0.84 + 0.05 * ((w - 1.96) / 0.73);
  return min(1, 0.89 + 0.11 * lembut(2.69, 2.98, w));
}
/** Blood in a vessel moves in pushes: distance after `n` beats, one unit per beat. */
export function alir(n: number, denyut = 0.65): number {
  const u = n - Math.floor(n);
  return Math.floor(n) + (1 - denyut) * u + denyut * lembut(0.17, 0.55, u);
}

/* ------------------------------------------------- 2. parts of the heart */
export type RuangId = 'serambiKanan' | 'bilikKanan' | 'serambiKiri' | 'bilikKiri';
export type BagianId = RuangId | 'katup' | 'aorta' | 'arteriParu' | 'venaKava' | 'venaParu';
export type Gas = 'o2' | 'co2' | 'keduanya';
export interface Bagian { nama: string; singkat: string; fungsi: string; ciri: string; gas: Gas; alur: string }
export const BAGIAN: Record<BagianId, Bagian> = {
  serambiKanan: { nama: 'Serambi Kanan', singkat: 'Ruang kanan atas', fungsi: 'Menerima darah kaya CO₂ dari seluruh tubuh.', ciri: 'Dindingnya tipis karena hanya mendorong darah ke bilik kanan.', gas: 'co2', alur: 'Vena kava → Serambi kanan → Bilik kanan' },
  bilikKanan: { nama: 'Bilik Kanan', singkat: 'Ruang kanan bawah', fungsi: 'Memompa darah kaya CO₂ ke paru-paru.', ciri: 'Dindingnya lebih tipis daripada bilik kiri karena paru-paru dekat.', gas: 'co2', alur: 'Serambi kanan → Bilik kanan → Paru-paru' },
  serambiKiri: { nama: 'Serambi Kiri', singkat: 'Ruang kiri atas', fungsi: 'Menerima darah kaya O₂ dari paru-paru.', ciri: 'Dindingnya tipis karena hanya mendorong darah ke bilik kiri.', gas: 'o2', alur: 'Vena pulmonalis → Serambi kiri → Bilik kiri' },
  bilikKiri: { nama: 'Bilik Kiri', singkat: 'Ruang kiri bawah', fungsi: 'Memompa darah kaya O₂ ke seluruh tubuh.', ciri: 'Dindingnya paling tebal karena harus memompa paling kuat.', gas: 'o2', alur: 'Serambi kiri → Bilik kiri → Seluruh tubuh' },
  katup: { nama: 'Katup Jantung', singkat: 'Pintu satu arah', fungsi: 'Menjaga darah mengalir ke satu arah saja.', ciri: 'Katup membuka dan menutup bergantian pada setiap detak.', gas: 'keduanya', alur: 'Serambi → Katup → Bilik → Katup → Arteri' },
  aorta: { nama: 'Aorta', singkat: 'Arteri terbesar', fungsi: 'Membawa darah kaya O₂ dari bilik kiri ke seluruh tubuh.', ciri: 'Dindingnya tebal dan elastis.', gas: 'o2', alur: 'Bilik kiri → Aorta → Seluruh tubuh' },
  arteriParu: { nama: 'Arteri Pulmonalis', singkat: 'Arteri paru-paru', fungsi: 'Membawa darah kaya CO₂ dari bilik kanan ke paru-paru.', ciri: 'Arteri ini istimewa: isinya darah kaya CO₂.', gas: 'co2', alur: 'Bilik kanan → Arteri pulmonalis → Paru-paru' },
  venaKava: { nama: 'Vena Kava', singkat: 'Vena terbesar', fungsi: 'Membawa darah kaya CO₂ dari tubuh ke serambi kanan.', ciri: 'Ada dua: dari tubuh bagian atas dan bagian bawah.', gas: 'co2', alur: 'Seluruh tubuh → Vena kava → Serambi kanan' },
  venaParu: { nama: 'Vena Pulmonalis', singkat: 'Vena paru-paru', fungsi: 'Membawa darah kaya O₂ dari paru-paru ke serambi kiri.', ciri: 'Vena ini istimewa: isinya darah kaya O₂.', gas: 'o2', alur: 'Paru-paru → Vena pulmonalis → Serambi kiri' },
};
export const SEMUA_RUANG: RuangId[] = ['serambiKanan', 'bilikKanan', 'serambiKiri', 'bilikKiri'];
export const SEMUA_BAGIAN: BagianId[] = [...SEMUA_RUANG, 'katup', 'aorta', 'arteriParu', 'venaKava', 'venaParu'];

export type PembuluhId = 'arteri' | 'vena' | 'kapiler';
export interface Pembuluh { nama: string; lain: string; dinding: string; aliran: string; khas: string; kalimat: string }
export const PEMBULUH: Record<PembuluhId, Pembuluh> = {
  arteri: { nama: 'Arteri', lain: 'Pembuluh nadi', dinding: 'Tebal dan elastis', aliran: 'Dari jantung', khas: 'Berdenyut mengikuti detak jantung', kalimat: 'Arteri: dinding tebal, darah mengalir dari jantung' },
  vena: { nama: 'Vena', lain: 'Pembuluh balik', dinding: 'Lebih tipis', aliran: 'Menuju jantung', khas: 'Punya katup agar darah tidak berbalik', kalimat: 'Vena: punya katup, darah mengalir menuju jantung' },
  kapiler: { nama: 'Kapiler', lain: 'Pembuluh rambut', dinding: 'Sangat tipis, satu lapis sel', aliran: 'Dari arteri kecil ke vena kecil', khas: 'Tempat pertukaran O₂, CO₂, dan zat makanan', kalimat: 'Kapiler: O₂ dan zat makanan keluar, CO₂ masuk' },
};
export const SEMUA_PEMBULUH: PembuluhId[] = ['arteri', 'vena', 'kapiler'];

/* ------------------------------------------------- 3. the two circuits */
export type JalurId = 'kecil' | 'besar' | 'keduanya';
export interface Singgah { nama: string; ket: string; gas: Gas }
export const JALUR: Record<JalurId, { nama: string; pendek: string; ringkas: string; kalimat: string }> = {
  kecil: { nama: 'Peredaran Darah Kecil', pendek: 'Kecil', ringkas: 'Jantung → Paru-paru → Jantung', kalimat: 'Peredaran kecil: bilik kanan → paru-paru → serambi kiri' },
  besar: { nama: 'Peredaran Darah Besar', pendek: 'Besar', ringkas: 'Jantung → Seluruh tubuh → Jantung', kalimat: 'Peredaran besar: bilik kiri → seluruh tubuh → serambi kanan' },
  keduanya: { nama: 'Peredaran Darah Ganda', pendek: 'Keduanya', ringkas: 'Kedua jalur berjalan bersamaan', kalimat: 'Dalam satu putaran penuh, darah melewati jantung dua kali' },
};
export const SEMUA_JALUR: JalurId[] = ['kecil', 'besar', 'keduanya'];
export const SINGGAH: Record<'kecil' | 'besar', Singgah[]> = {
  kecil: [
    { nama: 'Bilik kanan', ket: 'Memompa darah kaya CO₂', gas: 'co2' },
    { nama: 'Arteri pulmonalis', ket: 'Menuju paru-paru', gas: 'co2' },
    { nama: 'Kapiler paru-paru', ket: 'CO₂ dilepas, O₂ diambil', gas: 'keduanya' },
    { nama: 'Vena pulmonalis', ket: 'Kembali ke jantung', gas: 'o2' },
    { nama: 'Serambi kiri', ket: 'Menerima darah kaya O₂', gas: 'o2' },
  ],
  besar: [
    { nama: 'Bilik kiri', ket: 'Memompa darah kaya O₂', gas: 'o2' },
    { nama: 'Aorta dan arteri', ket: 'Menuju seluruh tubuh', gas: 'o2' },
    { nama: 'Kapiler tubuh', ket: 'O₂ diberikan, CO₂ diambil', gas: 'keduanya' },
    { nama: 'Vena kava', ket: 'Kembali ke jantung', gas: 'co2' },
    { nama: 'Serambi kanan', ket: 'Menerima darah kaya CO₂', gas: 'co2' },
  ],
};
/** Which stop a cell at `u` (0…1) of a circuit is at. */
export const BATAS = [0.1, 0.42, 0.58, 0.9] as const;
export const singgahDi = (u: number) => BATAS.filter((b) => u >= b).length;
export type AktivitasId = 'tidur' | 'duduk' | 'jalan' | 'lari';
export const AKTIVITAS: Record<AktivitasId, { nama: string; bpm: number; alasan: string }> = {
  tidur: { nama: 'Tidur', bpm: 65, alasan: 'Tubuh beristirahat, jadi jantung berdetak pelan.' },
  duduk: { nama: 'Duduk', bpm: 75, alasan: 'Tubuh tenang, jadi jantung cukup berdetak santai.' },
  jalan: { nama: 'Berjalan', bpm: 95, alasan: 'Otot mulai bekerja dan butuh lebih banyak O₂.' },
  lari: { nama: 'Berlari', bpm: 135, alasan: 'Otot butuh banyak O₂, jadi jantung memompa cepat.' },
};
export const SEMUA_AKTIVITAS: AktivitasId[] = ['tidur', 'duduk', 'jalan', 'lari'];

/* ------------------------------------------------- 4. clinic */
export type GangguanId = 'anemia' | 'hipertensi' | 'hipotensi' | 'aterosklerosis' | 'varises';
export type AlatId = 'tensi' | 'darah' | 'pembuluh';
export const ALAT: Record<AlatId, { nama: string; pendek: string }> = {
  tensi: { nama: 'Tensimeter Digital', pendek: 'Tensimeter' },
  darah: { nama: 'Lensa Mikroskop Darah', pendek: 'Lensa Darah' },
  pembuluh: { nama: 'Lensa Pembuluh Darah', pendek: 'Lensa Pembuluh' },
};
export const SEMUA_ALAT: AlatId[] = ['tensi', 'darah', 'pembuluh'];
export interface Gangguan {
  nama: string; lain: string; pasien: string; umur: number; keluhan: string; gejala: string[];
  /** the tool that shows it */ alat: AlatId; tensi: [number, number]; nadi: number;
  /** share of red blood cells, 1 = healthy */ sel: number; /** share of the artery that is blocked */ plak: number;
  hasil: Record<AlatId, string>; penyebab: string; pencegahan: string;
}
const [SEL_OK, ARTERI_OK] = ['Sel darah merahnya banyak dan rapat.', 'Dinding arterinya elastis dan alirannya lancar.'];
export const GANGGUAN: Record<GangguanId, Gangguan> = {
  anemia: {
    nama: 'Anemia', lain: 'Kurang darah merah', pasien: 'Dita', umur: 14, keluhan: 'Aku cepat lelah dan sering pusing.', gejala: ['Mudah lelah', 'Wajah pucat', 'Sering pusing'],
    alat: 'darah', tensi: [108, 70], nadi: 92, sel: 0.42, plak: 0,
    hasil: { tensi: 'Tekanan darahnya normal.', darah: 'Sel darah merahnya jauh lebih sedikit.', pembuluh: ARTERI_OK },
    penyebab: 'Sel darah merah terlalu sedikit, sering karena tubuh kekurangan zat besi.', pencegahan: 'Makan makanan kaya zat besi, seperti bayam, daging, hati, dan kacang-kacangan.',
  },
  hipertensi: {
    nama: 'Hipertensi', lain: 'Tekanan darah tinggi', pasien: 'Pak Bima', umur: 52, keluhan: 'Kepala saya sering sakit, tengkuk terasa berat.', gejala: ['Sakit kepala', 'Tengkuk berat', 'Kadang tanpa gejala'],
    alat: 'tensi', tensi: [150, 95], nadi: 84, sel: 1, plak: 0,
    hasil: { tensi: 'Tekanan darahnya tinggi: 150/95 mmHg.', darah: SEL_OK, pembuluh: 'Tidak ada plak, tetapi dinding arterinya menegang.' },
    penyebab: 'Antara lain terlalu banyak garam, kurang gerak, merokok, stres, dan faktor keturunan.', pencegahan: 'Kurangi garam, rutin berolahraga, tidur cukup, dan periksa tekanan darah.',
  },
  hipotensi: {
    nama: 'Hipotensi', lain: 'Tekanan darah rendah', pasien: 'Kak Rani', umur: 24, keluhan: 'Kalau berdiri mendadak, kepalaku pusing.', gejala: ['Pusing saat berdiri', 'Lemas', 'Pandangan kabur'],
    alat: 'tensi', tensi: [85, 55], nadi: 88, sel: 1, plak: 0,
    hasil: { tensi: 'Tekanan darahnya rendah: 85/55 mmHg.', darah: SEL_OK, pembuluh: 'Tidak ada plak, tetapi dorongan darahnya lemah.' },
    penyebab: 'Antara lain kurang minum, berdiri terlalu cepat, atau kehilangan banyak cairan.', pencegahan: 'Minum air cukup, makan teratur, dan berdiri perlahan-lahan.',
  },
  aterosklerosis: {
    nama: 'Aterosklerosis', lain: 'Penyempitan arteri', pasien: 'Pak Hadi', umur: 62, keluhan: 'Dada saya terasa berat saat naik tangga.', gejala: ['Dada terasa berat', 'Cepat lelah', 'Sesak saat beraktivitas'],
    alat: 'pembuluh', tensi: [145, 92], nadi: 86, sel: 1, plak: 0.6,
    hasil: { tensi: 'Tekanan darahnya tinggi. Cari penyebabnya dengan lensa!', darah: SEL_OK, pembuluh: 'Plak lemak menumpuk dan menyempitkan arterinya.' },
    penyebab: 'Lemak menumpuk menjadi plak di dinding arteri, sehingga aliran darah terhambat.', pencegahan: 'Kurangi makanan berlemak, tidak merokok, dan rutin berolahraga.',
  },
  varises: {
    nama: 'Varises', lain: 'Pelebaran vena', pasien: 'Bu Sari', umur: 45, keluhan: 'Betis saya pegal dan uratnya menonjol.', gejala: ['Urat betis menonjol', 'Kaki pegal', 'Kaki terasa berat'],
    alat: 'pembuluh', tensi: [118, 78], nadi: 76, sel: 1, plak: 0,
    hasil: { tensi: 'Tekanan darahnya normal.', darah: SEL_OK, pembuluh: 'Katup vena kakinya lemah, sebagian darah turun kembali.' },
    penyebab: 'Katup vena kaki melemah, misalnya karena terlalu lama berdiri, sehingga darah terkumpul.', pencegahan: 'Jangan terlalu lama berdiri, gerakkan kaki, dan angkat kaki saat beristirahat.',
  },
};
export const SEMUA_GANGGUAN: GangguanId[] = ['anemia', 'hipertensi', 'hipotensi', 'aterosklerosis', 'varises'];
export const SEHAT = { tensi: [115, 75] as [number, number], nadi: 75 };
/** Simple reading for grown-ups; a doctor looks at more than two numbers. */
export const sebutTensi = ([a, b]: [number, number]) => (a >= 140 || b >= 90 ? 'Tinggi' : a < 90 || b < 60 ? 'Rendah' : 'Normal');
/** Which vessel the lens shows for a patient. */
export const venaKaki = (g: GangguanId) => g === 'varises';
/** Friendly answer; a name that does not fit yet gets a hint about what to look at. */
export function tanggapan(kasus: GangguanId, jawab: GangguanId): string {
  const g = GANGGUAN[kasus];
  if (kasus === jawab) return `Cocok! ${g.pasien} mengalami ${g.nama.toLowerCase()}.`;
  if (kasus === 'aterosklerosis' && jawab === 'hipertensi') return 'Tekanannya memang tinggi. Lihat pembuluhnya: ada yang menumpuk di sana!';
  const petunjuk: Record<GangguanId, string> = {
    anemia: 'Pada anemia, sel darah merahnya sedikit.', hipertensi: 'Pada hipertensi, tekanan darahnya tinggi.', hipotensi: 'Pada hipotensi, tekanan darahnya rendah.',
    aterosklerosis: 'Pada aterosklerosis, ada plak di arteri.', varises: 'Pada varises, katup vena kakinya lemah.',
  };
  return `${petunjuk[jawab]} Bandingkan dengan hasil periksamu, yuk!`;
}

/* ------------------------------------------------- 5. habits */
export type KebiasaanId = 'olahraga' | 'sayur' | 'air' | 'tidur' | 'lemak' | 'malas' | 'asap';
export interface Kebiasaan { nama: string; pendek: string; sehat: boolean; dampak: string }
export const KEBIASAAN: Record<KebiasaanId, Kebiasaan> = {
  olahraga: { nama: 'Olahraga Teratur', pendek: 'Olahraga', sehat: true, dampak: 'Otot jantung makin kuat dan aliran darah lancar.' },
  sayur: { nama: 'Makan Sayur, Buah & Zat Besi', pendek: 'Makan Sehat', sehat: true, dampak: 'Zat besi membantu tubuh membuat sel darah merah.' },
  air: { nama: 'Minum Air Cukup', pendek: 'Minum Air', sehat: true, dampak: 'Darah tidak terlalu kental, jadi mudah mengalir.' },
  tidur: { nama: 'Tidur Cukup', pendek: 'Tidur Cukup', sehat: true, dampak: 'Jantung bisa beristirahat dan tekanan darah terjaga.' },
  lemak: { nama: 'Makanan Tinggi Lemak & Garam', pendek: 'Tinggi Lemak', sehat: false, dampak: 'Lemak menumpuk menjadi plak dan garam menaikkan tekanan.' },
  malas: { nama: 'Kurang Gerak', pendek: 'Kurang Gerak', sehat: false, dampak: 'Otot jantung kurang terlatih dan lemak mudah menumpuk.' },
  asap: { nama: 'Paparan Asap Rokok', pendek: 'Asap Rokok', sehat: false, dampak: 'Asap rokok merusak dinding pembuluh darah.' },
};
export const SEMUA_KEBIASAAN: KebiasaanId[] = ['olahraga', 'sayur', 'air', 'tidur', 'lemak', 'malas', 'asap'];
/** Heart health in percent: it starts in the middle, good habits lift it, risky ones lower it. */
export function kesehatan(aktif: KebiasaanId[]): number {
  const baik = aktif.filter((k) => KEBIASAAN[k].sehat).length;
  return max(5, min(100, 65 + 10 * baik - 15 * (aktif.length - baik)));
}
/** Share of the artery that is blocked at this health. */
export const plakDi = (n: number) => 0.78 * max(0, (90 - n) / 85);
export const sebutan = (n: number) => (n >= 90 ? 'Aliran darah lancar' : n >= 65 ? 'Aliran darah cukup lancar' : n >= 40 ? 'Pembuluh mulai menyempit' : 'Pembuluh menyempit');
/** Exercise and too little of it cannot both be true. */
const LAWAN: Partial<Record<KebiasaanId, KebiasaanId>> = { olahraga: 'malas', malas: 'olahraga' };
export function gantiAktif(aktif: KebiasaanId[], k: KebiasaanId): { aktif: KebiasaanId[]; lepas: KebiasaanId | null } {
  if (aktif.includes(k)) return { aktif: aktif.filter((x) => x !== k), lepas: null };
  const l = LAWAN[k];
  const lepas = l && aktif.includes(l) ? l : null;
  return { aktif: [...aktif.filter((x) => x !== lepas), k], lepas };
}
