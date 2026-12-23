/* ============================================================================
 * What the child learns: twelve parts of the body, what they are for, eight
 * things to use them with, the moves of the song and the labels of the poster.
 * ========================================================================== */

/* ------------------------------------------------- reading along */
export const kata = (k: string) => k.split(' ').filter(Boolean);
export const lafal = (k: string) => k;
/** Start of every word and the end of the sentence in ms, for voices that do not report where they are. */
export function jadwalKata(k: string): number[] {
  const out = [0];
  for (const w of kata(k)) out.push(out[out.length - 1] + 210 + 58 * w.replace(/[^\p{L}\p{N}]/gu, '').length + (/[,.!?]$/.test(w) ? 160 : 0));
  return out;
}
/** The word that is being spoken at character `c` of the sentence. */
export function kataDi(k: string, c: number): number {
  let n = 0;
  const w = kata(k);
  for (let i = 0; i < w.length; i++) {
    n += w[i].length + 1;
    if (c < n) return i;
  }
  return w.length - 1;
}
export const daftar = (n: string[], sambung = 'dan') => (n.length < 2 ? (n[0] ?? '') : n.length === 2 ? `${n[0]} ${sambung} ${n[1]}` : `${n.slice(0, -1).join(', ')}, ${sambung} ${n[n.length - 1]}`);

/* ------------------------------------------------- 1. twelve parts */
export type BagianId = 'kepala' | 'rambut' | 'mata' | 'telinga' | 'hidung' | 'mulut' | 'leher' | 'bahu' | 'tangan' | 'jari' | 'lutut' | 'kaki';
export const BAGIAN: Record<BagianId, { nama: string; guna: string; contoh: string[]; wajah?: boolean; juga?: string }> = {
  kepala: { nama: 'Kepala', guna: 'Di dalam kepala ada otak untuk berpikir.', contoh: ['berpikir', 'mengingat'], wajah: true },
  rambut: { nama: 'Rambut', guna: 'Rambut melindungi kepala dari panas matahari.', contoh: ['melindungi kepala'], wajah: true },
  mata: { nama: 'Mata', guna: 'Mata berguna untuk melihat dan membaca.', contoh: ['melihat', 'membaca'], wajah: true },
  telinga: { nama: 'Telinga', guna: 'Telinga berguna untuk mendengar suara.', contoh: ['mendengar'], wajah: true },
  hidung: { nama: 'Hidung', guna: 'Hidung berguna untuk bernapas dan mencium bau.', contoh: ['bernapas', 'mencium bau'], wajah: true },
  mulut: { nama: 'Mulut', guna: 'Mulut berguna untuk makan dan berbicara.', contoh: ['makan', 'berbicara'], wajah: true },
  leher: { nama: 'Leher', guna: 'Leher berguna untuk menoleh dan mengangguk.', contoh: ['menoleh', 'mengangguk'], wajah: true },
  bahu: { nama: 'Bahu', guna: 'Bahu berguna untuk menggendong tas.', contoh: ['menggendong tas'], juga: 'Bahu disebut juga pundak.' },
  tangan: { nama: 'Tangan', guna: 'Tangan berguna untuk memegang benda dan menulis.', contoh: ['memegang', 'menulis'] },
  jari: { nama: 'Jari Tangan', guna: 'Jari tangan berguna untuk menjepit dan menghitung.', contoh: ['menjepit', 'menghitung'] },
  lutut: { nama: 'Lutut', guna: 'Lutut berguna untuk menekuk kaki.', contoh: ['menekuk kaki', 'jongkok'] },
  kaki: { nama: 'Kaki', guna: 'Kaki berguna untuk berjalan dan berlari.', contoh: ['berjalan', 'berlari', 'melompat'] },
};
export const SEMUA_BAGIAN = Object.keys(BAGIAN) as BagianId[];
/** A part shines together with everything that belongs to it. */
export const TERMASUK: Record<BagianId, BagianId[]> = { ...(Object.fromEntries(SEMUA_BAGIAN.map((b) => [b, [b]])) as Record<BagianId, BagianId[]>), kepala: ['kepala', 'rambut', 'mata', 'telinga', 'hidung', 'mulut'], tangan: ['tangan', 'jari'], kaki: ['kaki', 'lutut'] };
export const ucapan = (b: BagianId) => `Ini ${BAGIAN[b].nama.toLowerCase()}. ${BAGIAN[b].guna}${BAGIAN[b].juga ? ` ${BAGIAN[b].juga}` : ''}`;
/** Letters of the word card, one line per word. */
export const eja = (b: BagianId) => BAGIAN[b].nama.toUpperCase().split(' ').map((k) => [...k]);

/* ------------------------------------------------- 2. eight things and where they belong */
export type BendaId = 'pensil' | 'bola' | 'buku' | 'lonceng' | 'bunga' | 'apel' | 'tas' | 'tali';
/** Places on the child where something can be given. */
export type ZonaId = 'wajah' | 'bahu' | 'tangan' | 'kaki';
export const ZONA: Record<ZonaId, string> = { wajah: 'wajah untuk melihat, mendengar, mencium, dan makan', bahu: 'bahu untuk menggendong', tangan: 'tangan untuk memegang', kaki: 'kaki untuk berjalan' };
export const BENDA: Record<BendaId, { nama: string; bagian: BagianId[]; zona: ZonaId[]; guna: string; aksi: string; ajak: string }> = {
  pensil: { nama: 'Pensil', bagian: ['tangan'], zona: ['tangan'], guna: 'Tangan memegang pensil untuk menulis.', aksi: 'menulis', ajak: 'berikan pensil ke tangan untuk menulis' },
  bola: { nama: 'Bola', bagian: ['kaki'], zona: ['kaki'], guna: 'Kaki berguna untuk berlari dan menendang bola.', aksi: 'menendang', ajak: 'berikan bola ke kaki untuk menendang' },
  buku: { nama: 'Buku Cerita', bagian: ['mata'], zona: ['wajah', 'tangan'], guna: 'Mata melihat gambar dan membaca buku cerita.', aksi: 'membaca', ajak: 'berikan buku ke tangan atau mata untuk membaca' },
  lonceng: { nama: 'Lonceng', bagian: ['telinga'], zona: ['wajah', 'tangan'], guna: 'Telinga mendengar bunyi lonceng.', aksi: 'mendengar', ajak: 'berikan lonceng ke tangan atau telinga untuk mendengar bunyinya' },
  bunga: { nama: 'Bunga', bagian: ['hidung'], zona: ['wajah', 'tangan'], guna: 'Hidung mencium bau bunga yang wangi.', aksi: 'mencium', ajak: 'berikan bunga ke tangan atau hidung untuk mencium wanginya' },
  apel: { nama: 'Apel', bagian: ['mulut'], zona: ['wajah', 'tangan'], guna: 'Mulut menggigit dan mengunyah apel.', aksi: 'makan', ajak: 'berikan apel ke tangan atau mulut untuk makan' },
  tas: { nama: 'Tas Sekolah', bagian: ['bahu', 'tangan'], zona: ['bahu', 'tangan'], guna: 'Bahu dan tangan membawa tas sekolah.', aksi: 'membawa', ajak: 'berikan tas ke bahu untuk menggendongnya' },
  tali: { nama: 'Tali Lompat', bagian: ['kaki'], zona: ['kaki', 'tangan'], guna: 'Kaki kuat untuk melompati tali.', aksi: 'melompat', ajak: 'berikan tali ke tangan atau kaki untuk melompat' },
};
export const SEMUA_BENDA = Object.keys(BENDA) as BendaId[];
export const cocok = (b: BendaId, z: ZonaId | null) => !z || BENDA[b].zona.includes(z);
/** What the narrator says when a thing is given to a place; `z` = null: simply use it. */
export function beri(b: BendaId, z: ZonaId | null): { ya: boolean; judul: string; ajak?: string } {
  if (cocok(b, z)) return { ya: true, judul: BENDA[b].guna };
  return { ya: false, judul: `Wah, ${ZONA[z!]}!`, ajak: `Yuk, ${BENDA[b].ajak}.` };
}

/* ------------------------------------------------- 3. moving to the beat */
export const URUTAN: BagianId[] = ['kepala', 'bahu', 'lutut', 'kaki', 'mata', 'telinga', 'mulut', 'hidung'];
export type Tempo = 'lambat' | 'sedang';
/** Seconds per beat; every part lasts four beats, so that the whole class can follow. */
export const KETUK: Record<Tempo, number> = { lambat: 0.72, sedang: 0.5 };
export const PER_BAGIAN = 4;
/** In the song the shoulders are called "pundak". */
export const sebut = (b: BagianId) => (b === 'bahu' ? 'Pundak' : BAGIAN[b].nama);
/** Another order of the same parts, never the one that was there and never starting with the part that was last. */
export function acak(lama: BagianId[], rnd: () => number = Math.random): BagianId[] {
  const a = [...lama];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  if (a[0] === lama[lama.length - 1] || a.every((x, i) => x === lama[i])) a.push(a.shift()!);
  return a.every((x, i) => x === lama[i]) || a[0] === lama[lama.length - 1] ? [...a.slice(1), a[0]] : a;
}

/* ------------------------------------------------- 4. the poster */
export type PosterId = 'tubuh' | 'wajah';
/** Labels at the left and the right of the child, from top to bottom. */
export const POSTER: Record<PosterId, { judul: string; kiri: BagianId[]; kanan: BagianId[] }> = {
  tubuh: { judul: 'Bagian Tubuhku', kiri: ['rambut', 'bahu', 'jari', 'lutut'], kanan: ['kepala', 'leher', 'tangan', 'kaki'] },
  wajah: { judul: 'Bagian Wajahku', kiri: ['rambut', 'telinga', 'mulut'], kanan: ['mata', 'hidung', 'leher'] },
};
export const labelPoster = (p: PosterId) => [...POSTER[p].kiri, ...POSTER[p].kanan];
/** The order in which the cards lie in the tray: not the order of the poster. */
export const kartuPoster = (p: PosterId) => { const a = labelPoster(p); return a.map((_, i) => a[(i * (a.length === 8 ? 3 : 5) + 2) % a.length]); };
export function ceritaPoster(p: PosterId, isi: BagianId[]): string[] {
  const ada = labelPoster(p).filter((b) => isi.includes(b));
  if (!ada.length) return [];
  return [`Ini ${daftar(ada.map((b) => BAGIAN[b].nama.toLowerCase()))}.`, ...(ada.length === labelPoster(p).length ? ['Aku sayang tubuhku. Aku rajin menjaganya!'] : [])];
}
