/* ============================================================================
 * NapasLab core (PRD §1, §3): the organs in the order the air passes them, the
 * breath as a volume between 0 and 1, breaths per minute for every combination
 * of factors, six disorders and six habits. No scores, no penalties. All rates
 * and percentages are examples for comparing, not medical values.
 * ========================================================================== */

/* ------------------------------------------------- 1. organs and the breath */
export type OrganId = 'hidung' | 'faring' | 'laring' | 'trakea' | 'bronkus' | 'bronkiolus' | 'paru' | 'diafragma';
export interface Organ { nama: string; singkat: string; fungsi: string; ciri: string }
export const ORGAN: Record<OrganId, Organ> = {
  hidung: { nama: 'Rongga Hidung', singkat: 'Pintu masuk udara', fungsi: 'Menyaring, menghangatkan, dan melembapkan udara.', ciri: 'Rambut hidung dan lendir menangkap debu serta kuman.' },
  faring: { nama: 'Faring', singkat: 'Pangkal tenggorokan', fungsi: 'Meneruskan udara dari rongga hidung ke laring.', ciri: 'Faring juga dilewati makanan dan minuman.' },
  laring: { nama: 'Laring', singkat: 'Kotak suara', fungsi: 'Meneruskan udara ke trakea dan menghasilkan suara.', ciri: 'Katup epiglotis menutup laring saat kita menelan.' },
  trakea: { nama: 'Trakea', singkat: 'Batang tenggorokan', fungsi: 'Menyalurkan udara menuju kedua bronkus.', ciri: 'Cincin tulang rawan menjaga trakea tetap terbuka.' },
  bronkus: { nama: 'Bronkus', singkat: 'Cabang trakea', fungsi: 'Membagi udara ke paru-paru kanan dan kiri.', ciri: 'Ada dua bronkus utama, satu untuk tiap paru-paru.' },
  bronkiolus: { nama: 'Bronkiolus', singkat: 'Cabang-cabang bronkus', fungsi: 'Menyalurkan udara sampai ke alveolus.', ciri: 'Salurannya makin halus dan berakhir di alveolus.' },
  paru: { nama: 'Paru-Paru (Alveolus)', singkat: 'Tempat pertukaran gas', fungsi: 'Di alveolus, oksigen masuk ke darah dan karbon dioksida keluar dari darah.', ciri: 'Ada ratusan juta alveolus, dan dindingnya sangat tipis.' },
  diafragma: { nama: 'Diafragma', singkat: 'Otot pernapasan utama', fungsi: 'Mendatar saat inspirasi dan melengkung ke atas saat ekspirasi.', ciri: 'Otot ini membatasi rongga dada dan rongga perut.' },
};
export const SEMUA_ORGAN = Object.keys(ORGAN) as OrganId[];
export const organBerikut = (o: OrganId | null) => SEMUA_ORGAN[(o ? SEMUA_ORGAN.indexOf(o) + 1 : 0) % SEMUA_ORGAN.length];

export type ModeNapas = 'dada' | 'perut';
export type Fase = 'inspirasi' | 'ekspirasi';
export const MODE: Record<ModeNapas, { nama: string; otot: string; inspirasi: string[]; ekspirasi: string[]; kalimat: Record<Fase, string> }> = {
  dada: {
    nama: 'Pernapasan Dada', otot: 'Otot antartulang rusuk',
    inspirasi: ['Otot antartulang rusuk berkontraksi.', 'Tulang rusuk terangkat, rongga dada membesar.', 'Tekanan udara di paru-paru turun, lalu udara masuk.'],
    ekspirasi: ['Otot antartulang rusuk relaksasi.', 'Tulang rusuk turun, rongga dada mengecil.', 'Tekanan udara di paru-paru naik, lalu udara keluar.'],
    kalimat: { inspirasi: 'Tulang rusuk terangkat, udara masuk', ekspirasi: 'Tulang rusuk turun, udara keluar' },
  },
  perut: {
    nama: 'Pernapasan Perut', otot: 'Otot diafragma',
    inspirasi: ['Otot diafragma berkontraksi dan mendatar.', 'Rongga dada membesar, perut mengembung.', 'Tekanan udara di paru-paru turun, lalu udara masuk.'],
    ekspirasi: ['Otot diafragma relaksasi dan melengkung ke atas.', 'Rongga dada mengecil, perut mengempis.', 'Tekanan udara di paru-paru naik, lalu udara keluar.'],
    kalimat: { inspirasi: 'Diafragma mendatar, udara masuk', ekspirasi: 'Diafragma melengkung, udara keluar' },
  },
};
/** Part of a breath that is spent breathing in. */
export const TARIK = 0.42;
const halus = (u: number) => u * u * (3 - 2 * u);
/** Volume (0 = breathed out, 1 = breathed in) at moment `u` of a breath; repeats every 1. */
export const volume = (u: number) => { const q = ((u % 1) + 1) % 1; return q < TARIK ? halus(q / TARIK) : 1 - halus((q - TARIK) / (1 - TARIK)); };
export const faseDi = (u: number): Fase => (((u % 1) + 1) % 1 < TARIK ? 'inspirasi' : 'ekspirasi');
/** Moment of the breath with this volume in this phase, so that the clock goes on where the finger left. */
export function momen(v: number, f: Fase): number {
  let [a, b] = [0, 1];
  for (let i = 0; i < 24; i++) { const m = (a + b) / 2; if (halus(m) < v) a = m; else b = m; }
  return f === 'inspirasi' ? a * TARIK : TARIK + (1 - a) * (1 - TARIK) * 0.99999;
}
/** How much the ribs lift and the diaphragm sinks: both always help, one of them leads. */
export const gerakOtot = (m: ModeNapas, v: number) => (m === 'dada' ? { rusuk: v, diafragma: 0.22 * v } : { rusuk: 0.14 * v, diafragma: v });

/* ------------------------------------------------- 2. factors */
export type AktivitasId = 'tidur' | 'santai' | 'jalan' | 'lari';
export type UsiaId = 'anak' | 'dewasa' | 'lansia';
export type PosisiId = 'baring' | 'duduk' | 'berdiri';
export type KondisiId = 'normal' | 'demam' | 'tinggi';
export interface Faktor { aktivitas: AktivitasId; usia: UsiaId; posisi: PosisiId; kondisi: KondisiId }
interface Pilihan { nama: string; alasan: string }
export const AKTIVITAS: Record<AktivitasId, Pilihan> = {
  tidur: { nama: 'Tidur', alasan: 'Saat tidur, tubuh memerlukan lebih sedikit oksigen.' },
  santai: { nama: 'Santai', alasan: 'Saat santai, otot hanya memerlukan sedikit oksigen.' },
  jalan: { nama: 'Berjalan', alasan: 'Saat berjalan, otot kaki memerlukan lebih banyak oksigen.' },
  lari: { nama: 'Berlari Cepat', alasan: 'Saat berlari, otot memerlukan jauh lebih banyak oksigen.' },
};
export const USIA: Record<UsiaId, Pilihan> = {
  anak: { nama: 'Anak-anak', alasan: 'Anak bernapas lebih cepat karena paru-parunya lebih kecil dan tubuhnya sedang tumbuh.' },
  dewasa: { nama: 'Dewasa', alasan: 'Paru-paru orang dewasa lebih besar, jadi napasnya lebih lambat.' },
  lansia: { nama: 'Lansia', alasan: 'Paru-paru lansia kurang lentur, jadi napasnya sedikit lebih cepat.' },
};
export const POSISI: Record<PosisiId, Pilihan> = {
  baring: { nama: 'Berbaring', alasan: 'Saat berbaring, otot tidak perlu menopang tubuh.' },
  duduk: { nama: 'Duduk', alasan: 'Saat duduk, hanya sebagian otot yang menopang tubuh.' },
  berdiri: { nama: 'Berdiri', alasan: 'Saat berdiri, otot kaki ikut bekerja menopang tubuh.' },
};
export const KONDISI: Record<KondisiId, Pilihan> = {
  normal: { nama: 'Udara Sejuk', alasan: 'Udara sejuk dan suhu tubuh normal tidak menambah kerja pernapasan.' },
  demam: { nama: 'Demam', alasan: 'Saat demam, tubuh bekerja lebih keras sehingga memerlukan lebih banyak oksigen.' },
  tinggi: { nama: 'Dataran Tinggi', alasan: 'Di dataran tinggi udaranya lebih tipis, jadi tubuh bernapas lebih cepat.' },
};
export const SEMUA_AKTIVITAS = Object.keys(AKTIVITAS) as AktivitasId[];
export const SEMUA_USIA = Object.keys(USIA) as UsiaId[];
export const SEMUA_POSISI = Object.keys(POSISI) as PosisiId[];
export const SEMUA_KONDISI = Object.keys(KONDISI) as KondisiId[];
export const FAKTOR_AWAL: Faktor = { aktivitas: 'santai', usia: 'dewasa', posisi: 'duduk', kondisi: 'normal' };
const [N_USIA, N_POSISI, N_AKTIVITAS, N_KONDISI] = [
  { anak: 20, dewasa: 16, lansia: 18 } as Record<UsiaId, number>,
  { baring: -2, duduk: 0, berdiri: 2 } as Record<PosisiId, number>,
  { tidur: -2, santai: 0, jalan: 6, lari: 16 } as Record<AktivitasId, number>,
  { normal: 0, demam: 6, tinggi: 5 } as Record<KondisiId, number>,
];
/** Breaths per minute. */
export const frekuensi = (f: Faktor) => N_USIA[f.usia] + N_POSISI[f.posisi] + N_AKTIVITAS[f.aktivitas] + N_KONDISI[f.kondisi];
/** Nobody sleeps standing or runs sitting: a choice changes what cannot go together with it. */
export function ubahFaktor(f: Faktor, b: Partial<Faktor>): { faktor: Faktor; pesan: string | null } {
  const g = { ...f, ...b };
  if (b.aktivitas === 'tidur') g.posisi = 'baring';
  else if (b.aktivitas === 'jalan' || b.aktivitas === 'lari') g.posisi = 'berdiri';
  else if (b.posisi) {
    const cocok = g.aktivitas === 'santai' || (g.aktivitas === 'tidur' ? b.posisi === 'baring' : b.posisi === 'berdiri');
    if (!cocok) {
      const lama = AKTIVITAS[f.aktivitas].nama.toLowerCase();
      g.aktivitas = 'santai';
      return { faktor: g, pesan: `Tidak bisa ${lama} sambil ${POSISI[b.posisi].nama.toLowerCase()}. Sekarang santai dulu, ya!` };
    }
  }
  return { faktor: g, pesan: null };
}
/** Which factor of the two tests is different, if it is exactly one: only then the comparison is fair. */
export function bedaSatu(a: Faktor, b: Faktor): keyof Faktor | null {
  // walking always means standing, so the posture that comes with an activity does not count
  const beda = (['aktivitas', 'usia', 'posisi', 'kondisi'] as Array<keyof Faktor>).filter((k) => a[k] !== b[k]);
  if (beda.length === 2 && beda.includes('aktivitas') && beda.includes('posisi')) return 'aktivitas';
  return beda.length === 1 ? beda[0] : null;
}
export const namaFaktor = (f: Faktor) => `${USIA[f.usia].nama}, ${f.aktivitas === 'santai' ? `santai ${POSISI[f.posisi].nama.toLowerCase()}` : AKTIVITAS[f.aktivitas].nama.toLowerCase()}, ${KONDISI[f.kondisi].nama.toLowerCase()}`;
export const samaFaktor = (a: Faktor, b: Faktor) => a.aktivitas === b.aktivitas && a.usia === b.usia && a.posisi === b.posisi && a.kondisi === b.kondisi;
export const alasanFaktor = (k: keyof Faktor, f: Faktor) => (k === 'aktivitas' ? AKTIVITAS[f.aktivitas] : k === 'usia' ? USIA[f.usia] : k === 'posisi' ? POSISI[f.posisi] : KONDISI[f.kondisi]).alasan;
export const NAMA_FAKTOR: Record<keyof Faktor, string> = { aktivitas: 'Aktivitas tubuh', usia: 'Usia', posisi: 'Posisi tubuh', kondisi: 'Lingkungan dan suhu tubuh' };

/* ------------------------------------------------- 3. disorders */
export type GangguanId = 'flu' | 'asma' | 'bronkitis' | 'pneumonia' | 'tbc' | 'emfisema';
export type TempatId = 'hidung' | 'bronkiolus' | 'bronkus' | 'alveolus';
export const TEMPAT: Record<TempatId, string> = { hidung: 'Rongga hidung', bronkiolus: 'Bronkiolus', bronkus: 'Bronkus', alveolus: 'Alveolus' };
export interface Gangguan {
  nama: string; tempat: TempatId;
  pasien: string; umur: number; keluhan: string; gejala: string[];
  /** what the lens shows */
  terlihat: string; sehat: string;
  penyebab: string; penanganan: string; menular: boolean;
}
export const GANGGUAN: Record<GangguanId, Gangguan> = {
  flu: {
    nama: 'Influenza (Flu)', tempat: 'hidung', pasien: 'Bima', umur: 11, keluhan: 'Hidungku tersumbat dan meler. Badanku demam dan pegal.', gejala: ['Hidung meler', 'Bersin', 'Demam', 'Badan pegal'],
    terlihat: 'Selaput lendir hidung bengkak, berlendir banyak, dan ada virus.', sehat: 'Rongga hidung lapang dan lendirnya tipis.',
    penyebab: 'Virus influenza. Menular lewat percikan batuk dan bersin.', penanganan: 'Istirahat, banyak minum, dan pakai masker. Ke dokter jika sesak atau demamnya tidak turun.', menular: true,
  },
  asma: {
    nama: 'Asma', tempat: 'bronkiolus', pasien: 'Sari', umur: 12, keluhan: 'Dadaku sesak dan napasku berbunyi ngik saat kena debu atau udara dingin.', gejala: ['Napas berbunyi (mengi)', 'Dada sesak', 'Dipicu debu atau udara dingin'],
    terlihat: 'Otot di sekeliling bronkiolus menegang, jadi salurannya menyempit.', sehat: 'Ototnya kendur dan salurannya terbuka lebar.',
    penyebab: 'Saluran napas sangat peka terhadap pemicu seperti debu, asap, atau udara dingin.', penanganan: 'Jauhi pemicunya, duduk tegak, dan gunakan obat hirup dari dokter. Cari bantuan jika sesaknya tidak reda.', menular: false,
  },
  bronkitis: {
    nama: 'Bronkitis', tempat: 'bronkus', pasien: 'Pak Darma', umur: 45, keluhan: 'Saya batuk berdahak terus dan dada terasa tidak nyaman.', gejala: ['Batuk berdahak', 'Dada tidak nyaman', 'Mudah lelah'],
    terlihat: 'Dinding bronkus meradang kemerahan dan tertutup lendir kental.', sehat: 'Dinding bronkus merah muda dan bersih.',
    penyebab: 'Paling sering karena virus. Asap rokok dan polusi juga bisa memicunya.', penanganan: 'Istirahat, minum air hangat, dan jauhi asap. Ke dokter jika batuknya lama.', menular: true,
  },
  pneumonia: {
    nama: 'Pneumonia', tempat: 'alveolus', pasien: 'Nenek Ratih', umur: 68, keluhan: 'Saya demam tinggi, menggigil, dan sulit bernapas.', gejala: ['Demam tinggi', 'Menggigil', 'Sesak napas', 'Batuk'],
    terlihat: 'Alveolus terisi cairan dan nanah, jadi oksigen sulit masuk.', sehat: 'Alveolus berisi udara dan dindingnya tipis.',
    penyebab: 'Infeksi bakteri, virus, atau jamur di paru-paru.', penanganan: 'Segera ke dokter. Obatnya disesuaikan dengan penyebabnya.', menular: true,
  },
  tbc: {
    nama: 'Tuberkulosis (TBC)', tempat: 'alveolus', pasien: 'Bu Lina', umur: 34, keluhan: 'Saya batuk lebih dari dua minggu. Malam hari berkeringat dan berat badan turun.', gejala: ['Batuk lebih dari 2 minggu', 'Keringat malam', 'Berat badan turun'],
    terlihat: 'Ada benjolan kecil (tuberkel) berisi bakteri di jaringan paru-paru.', sehat: 'Alveolus berisi udara dan dindingnya tipis.',
    penyebab: 'Bakteri Mycobacterium tuberculosis. Menular lewat udara saat penderita batuk.', penanganan: 'Periksa dahak di puskesmas dan minum obat teratur sampai tuntas, biasanya 6 bulan.', menular: true,
  },
  emfisema: {
    nama: 'Emfisema', tempat: 'alveolus', pasien: 'Pak Joko', umur: 60, keluhan: 'Naik tangga sedikit saja sudah terengah. Saya merokok puluhan tahun.', gejala: ['Mudah terengah', 'Batuk lama', 'Bertahun-tahun terpapar asap rokok'],
    terlihat: 'Dinding alveolus rusak dan menghitam, kantungnya bergabung menjadi besar.', sehat: 'Alveolus kecil-kecil dan banyak, dindingnya tipis.',
    penyebab: 'Paparan asap rokok dan polusi selama bertahun-tahun.', penanganan: 'Berhenti merokok dan ke dokter. Dinding yang rusak tidak bisa pulih, jadi pencegahan sangat penting.', menular: false,
  },
};
export const SEMUA_GANGGUAN = Object.keys(GANGGUAN) as GangguanId[];
/** Friendly answer to a diagnosis; never "wrong". */
export function tanggapan(kasus: GangguanId, jawab: GangguanId): string {
  if (kasus === jawab) return `Cocok! ${GANGGUAN[kasus].pasien} mengalami ${GANGGUAN[kasus].nama}.`;
  const [k, j] = [GANGGUAN[kasus], GANGGUAN[jawab]];
  return k.tempat === j.tempat
    ? `Tempatnya sama, cirinya berbeda. Pada ${j.nama}: ${kecil(j.terlihat)} Amati lagi, yuk!`
    : `${j.nama} terjadi di ${TEMPAT[j.tempat].toLowerCase()}. Bandingkan dengan yang terlihat di lensa, yuk!`;
}
const kecil = (t: string) => t[0].toLowerCase() + t.slice(1);

/* ------------------------------------------------- 4. habits */
export type KebiasaanId = 'olahraga' | 'masker' | 'asap' | 'ventilasi' | 'gizi' | 'cuci';
export const KEBIASAAN: Record<KebiasaanId, { nama: string; pendek: string; risiko: string; dampak: string; dampakRisiko: string; nilai: number }> = {
  olahraga: { nama: 'Olahraga teratur', pendek: 'Olahraga', risiko: 'Jarang bergerak', dampak: 'Otot pernapasan menjadi lebih kuat.', dampakRisiko: 'Otot pernapasan kurang terlatih, jadi mudah terengah.', nilai: 12 },
  masker: { nama: 'Memakai masker di area berpolusi', pendek: 'Masker', risiko: 'Tanpa masker di area berpolusi', dampak: 'Debu dan kuman tertahan di masker.', dampakRisiko: 'Debu dan asap kendaraan ikut terhirup.', nilai: 10 },
  asap: { nama: 'Menjauhi asap rokok dan pembakaran', pendek: 'Jauhi Asap', risiko: 'Berada di dekat asap', dampak: 'Alveolus terlindung dari zat berbahaya.', dampakRisiko: 'Zat dalam asap merusak saluran napas dan alveolus.', nilai: 15 },
  ventilasi: { nama: 'Membuka ventilasi dan menanam tanaman hijau', pendek: 'Udara Segar', risiko: 'Ruangan tertutup dan pengap', dampak: 'Udara di ruangan berganti dengan udara segar.', dampakRisiko: 'Debu dan kuman berkumpul di ruangan.', nilai: 10 },
  gizi: { nama: 'Makan bergizi dan minum air', pendek: 'Gizi & Air', risiko: 'Kurang makan bergizi dan minum', dampak: 'Daya tahan tubuh kuat dan lendir tetap encer.', dampakRisiko: 'Daya tahan tubuh menurun, jadi mudah terinfeksi.', nilai: 7 },
  cuci: { nama: 'Mencuci tangan dan menutup mulut saat batuk', pendek: 'Cuci & Tutup', risiko: 'Batuk tanpa menutup mulut', dampak: 'Kuman tidak mudah menyebar.', dampakRisiko: 'Kuman menyebar ke orang lain lewat percikan.', nilai: 6 },
};
export const SEMUA_KEBIASAAN = Object.keys(KEBIASAAN) as KebiasaanId[];
export const DASAR_PARU = 40;
/** How fresh the lungs look, 40–100 %. */
export const kesegaran = (aktif: KebiasaanId[]) => DASAR_PARU + SEMUA_KEBIASAAN.filter((k) => aktif.includes(k)).reduce((a, k) => a + KEBIASAAN[k].nilai, 0);
export const sebutan = (n: number) => (n >= 90 ? 'Paru-paru segar dan lapang' : n >= 70 ? 'Paru-paru makin bersih' : n >= 50 ? 'Paru-paru mulai membaik' : 'Paru-paru banyak terpapar risiko');
