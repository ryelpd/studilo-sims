/* ============================================================================
 * IndraCeria: the five senses, what each of them tells about ten things and
 * three events, and the card the child makes of it. Pure data and functions.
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
const besar = (t: string) => t.charAt(0).toUpperCase() + t.slice(1);

/* ------------------------------------------------- 1. the five senses */
export type IndraId = 'mata' | 'telinga' | 'hidung' | 'lidah' | 'kulit';
export const INDRA: Record<IndraId, { nama: string; indra: string; guna: string; contoh: string[]; tanya: string; warna: string; coba: string }> = {
  mata: { nama: 'Mata', indra: 'Indra Penglihatan', guna: 'Mata untuk melihat bentuk, warna, dan cahaya.', contoh: ['bentuk', 'warna', 'cahaya'], tanya: 'Apa yang kulihat?', warna: '#3f8fe0', coba: 'mata untuk melihat warnanya' },
  telinga: { nama: 'Telinga', indra: 'Indra Pendengaran', guna: 'Telinga untuk mendengar bunyi dan suara.', contoh: ['bunyi', 'suara'], tanya: 'Apa yang kudengar?', warna: '#8a62d0', coba: 'telinga untuk mendengar bunyinya' },
  hidung: { nama: 'Hidung', indra: 'Indra Penciuman', guna: 'Hidung untuk mencium aroma wangi atau bau.', contoh: ['wangi', 'bau'], tanya: 'Apa yang kucium?', warna: '#e0679a', coba: 'hidung untuk mencium aromanya' },
  lidah: { nama: 'Lidah', indra: 'Indra Pengecap', guna: 'Lidah untuk mengecap rasa manis, asin, asam, dan pahit.', contoh: ['manis', 'asin', 'asam', 'pahit'], tanya: 'Apa yang kukecap?', warna: '#e2553f', coba: 'lidah untuk mengecap rasanya' },
  kulit: { nama: 'Kulit', indra: 'Indra Peraba', guna: 'Kulit untuk meraba halus, kasar, dingin, dan hangat.', contoh: ['halus', 'kasar', 'dingin', 'hangat'], tanya: 'Apa yang kuraba?', warna: '#2f9a6a', coba: 'kulit untuk merabanya' },
};
export const SEMUA_INDRA = Object.keys(INDRA) as IndraId[];

/* ------------------------------------------------- 2. ten things */
/** `kata`: short words for the stickers. `tidak`: why this sense has nothing to do here. */
export type Amatan = { kata: string[]; kalimat: string } | { tidak: string };
export const cocok = (a: Amatan): a is { kata: string[]; kalimat: string } => 'kata' in a;
export type BendaId = 'es' | 'kapas' | 'batu' | 'lonceng' | 'gitar' | 'melati' | 'jeruk' | 'kue' | 'pelangi' | 'teh';
interface Subjek { nama: string; sebut: string; amat: Record<IndraId, Amatan> }
export const BENDA: Record<BendaId, Subjek> = {
  es: {
    nama: 'Es Batu', sebut: 'es batu',
    amat: {
      mata: { kata: ['bening', 'berbentuk kotak'], kalimat: 'Es batu terlihat bening dan berbentuk kotak.' },
      telinga: { tidak: 'Es batu diam saja, tidak berbunyi.' },
      hidung: { tidak: 'Es batu tidak berbau.' },
      lidah: { kata: ['tawar'], kalimat: 'Es batu dari air matang rasanya tawar.' },
      kulit: { kata: ['dingin', 'licin'], kalimat: 'Es batu terasa dingin dan licin saat disentuh kulit.' },
    },
  },
  kapas: {
    nama: 'Kapas Lembut', sebut: 'kapas',
    amat: {
      mata: { kata: ['putih', 'mengembang'], kalimat: 'Kapas terlihat putih dan mengembang.' },
      telinga: { tidak: 'Kapas tidak bersuara.' },
      hidung: { tidak: 'Kapas bersih tidak berbau.' },
      lidah: { tidak: 'Kapas bukan makanan, jadi tidak dikecap.' },
      kulit: { kata: ['lembut', 'ringan'], kalimat: 'Kapas terasa lembut dan ringan saat disentuh kulit.' },
    },
  },
  batu: {
    nama: 'Batu Kasar', sebut: 'batu',
    amat: {
      mata: { kata: ['abu-abu', 'tidak rata'], kalimat: 'Batu terlihat abu-abu dan tidak rata.' },
      telinga: { tidak: 'Batu diam saja, tidak bersuara.' },
      hidung: { tidak: 'Batu kering hampir tidak berbau.' },
      lidah: { tidak: 'Batu bukan makanan, jadi tidak dikecap.' },
      kulit: { kata: ['kasar', 'keras'], kalimat: 'Batu terasa kasar dan keras saat diraba kulit.' },
    },
  },
  lonceng: {
    nama: 'Lonceng Sekolah', sebut: 'lonceng',
    amat: {
      mata: { kata: ['kuning', 'mengilap'], kalimat: 'Lonceng terlihat kuning dan mengilap.' },
      telinga: { kata: ['teng, teng!', 'nyaring'], kalimat: 'Lonceng berbunyi nyaring. Teng, teng, teng!' },
      hidung: { tidak: 'Lonceng tidak punya aroma khas.' },
      lidah: { tidak: 'Lonceng bukan makanan, jadi tidak dikecap.' },
      kulit: { kata: ['keras', 'halus'], kalimat: 'Lonceng terasa keras dan halus saat diraba kulit.' },
    },
  },
  gitar: {
    nama: 'Gitar Mini', sebut: 'gitar',
    amat: {
      mata: { kata: ['cokelat', 'punya senar'], kalimat: 'Gitar terlihat cokelat dan punya senar.' },
      telinga: { kata: ['jreng!', 'merdu'], kalimat: 'Gitar berbunyi merdu saat dipetik. Jreng!' },
      hidung: { tidak: 'Gitar tidak dikenali dari aromanya.' },
      lidah: { tidak: 'Gitar bukan makanan, jadi tidak dikecap.' },
      kulit: { kata: ['halus', 'bergetar'], kalimat: 'Kayu gitar terasa halus, dan senarnya bergetar saat dipetik.' },
    },
  },
  melati: {
    nama: 'Bunga Melati', sebut: 'bunga melati',
    amat: {
      mata: { kata: ['putih', 'kecil'], kalimat: 'Bunga melati terlihat putih dan kecil.' },
      telinga: { tidak: 'Bunga tidak bersuara.' },
      hidung: { kata: ['wangi'], kalimat: 'Bunga melati tercium wangi.' },
      lidah: { tidak: 'Bunga ini bukan makanan, jadi tidak dikecap.' },
      kulit: { kata: ['halus', 'tipis'], kalimat: 'Kelopak melati terasa halus dan tipis saat disentuh kulit.' },
    },
  },
  jeruk: {
    nama: 'Jeruk Asam', sebut: 'jeruk',
    amat: {
      mata: { kata: ['oranye', 'bulat'], kalimat: 'Jeruk terlihat oranye dan bulat.' },
      telinga: { tidak: 'Jeruk tidak bersuara.' },
      hidung: { kata: ['segar'], kalimat: 'Jeruk tercium segar.' },
      lidah: { kata: ['asam'], kalimat: 'Jeruk ini terasa asam di lidah.' },
      kulit: { kata: ['berbintik', 'agak kasar'], kalimat: 'Kulit jeruk terasa berbintik dan agak kasar.' },
    },
  },
  kue: {
    nama: 'Kue Manis', sebut: 'kue',
    amat: {
      mata: { kata: ['merah muda', 'berhias'], kalimat: 'Kue terlihat merah muda dan berhias.' },
      telinga: { tidak: 'Kue tidak bersuara.' },
      hidung: { kata: ['harum'], kalimat: 'Kue tercium harum.' },
      lidah: { kata: ['manis'], kalimat: 'Kue terasa manis di lidah.' },
      kulit: { kata: ['empuk'], kalimat: 'Kue terasa empuk saat disentuh kulit.' },
    },
  },
  pelangi: {
    nama: 'Pelangi', sebut: 'pelangi',
    amat: {
      mata: { kata: ['berwarna-warni', 'melengkung'], kalimat: 'Pelangi terlihat berwarna-warni dan melengkung di langit.' },
      telinga: { tidak: 'Pelangi tidak bersuara.' },
      hidung: { tidak: 'Pelangi tidak punya aroma.' },
      lidah: { tidak: 'Pelangi adalah cahaya, jadi tidak bisa dikecap.' },
      kulit: { tidak: 'Pelangi adalah cahaya, jadi tidak bisa diraba.' },
    },
  },
  teh: {
    nama: 'Teh Hangat', sebut: 'teh hangat',
    amat: {
      mata: { kata: ['cokelat', 'beruap'], kalimat: 'Teh terlihat cokelat dan beruap.' },
      telinga: { tidak: 'Teh di dalam cangkir tidak bersuara.' },
      hidung: { kata: ['harum'], kalimat: 'Teh tercium harum.' },
      lidah: { kata: ['agak pahit'], kalimat: 'Teh tanpa gula terasa agak pahit di lidah.' },
      kulit: { kata: ['hangat'], kalimat: 'Cangkir teh terasa hangat saat disentuh kulit.' },
    },
  },
};
export const SEMUA_BENDA = Object.keys(BENDA) as BendaId[];

/* ------------------------------------------------- 3. three events */
export type PeristiwaId = 'hujan' | 'dapur' | 'taman';
export const PERISTIWA: Record<PeristiwaId, Subjek & { ajak: string }> = {
  hujan: {
    nama: 'Hujan Turun', sebut: 'hujan turun di halaman', ajak: 'Hujan turun di halaman. Pakai indramu!',
    amat: {
      mata: { kata: ['rintik hujan', 'awan gelap'], kalimat: 'Mata melihat rintik hujan dan awan gelap.' },
      telinga: { kata: ['tik, tik, tik', 'gemuruh pelan'], kalimat: 'Telinga mendengar rintik hujan dan gemuruh pelan.' },
      hidung: { kata: ['bau tanah basah'], kalimat: 'Hidung mencium bau tanah basah.' },
      lidah: { tidak: 'Air hujan tidak untuk diminum.' },
      kulit: { kata: ['udara sejuk', 'air basah'], kalimat: 'Kulit merasakan udara sejuk dan air yang basah.' },
    },
  },
  dapur: {
    nama: 'Ibu Memasak Sup', sebut: 'Ibu memasak sup di dapur', ajak: 'Ibu memasak sup. Pakai indramu!',
    amat: {
      mata: { kata: ['uap putih', 'sayuran warna-warni'], kalimat: 'Mata melihat uap dan sayuran warna-warni.' },
      telinga: { kata: ['blup, blup, blup'], kalimat: 'Telinga mendengar bunyi air mendidih. Blup, blup!' },
      hidung: { kata: ['aroma harum'], kalimat: 'Hidung mencium aroma sup yang harum.' },
      lidah: { kata: ['rasa gurih'], kalimat: 'Lidah mengecap rasa sup yang gurih.' },
      kulit: { tidak: 'Panci dan kompor panas, jangan disentuh, ya.' },
    },
  },
  taman: {
    nama: 'Pagi di Taman', sebut: 'pagi cerah di taman', ajak: 'Pagi yang cerah di taman. Pakai indramu!',
    amat: {
      mata: { kata: ['bunga', 'kupu-kupu'], kalimat: 'Mata melihat bunga dan kupu-kupu.' },
      telinga: { kata: ['kicau burung'], kalimat: 'Telinga mendengar kicau burung.' },
      hidung: { kata: ['wangi bunga'], kalimat: 'Hidung mencium wangi bunga.' },
      lidah: { tidak: 'Bunga dan daun di taman tidak untuk dimakan.' },
      kulit: { kata: ['matahari hangat'], kalimat: 'Kulit merasakan sinar matahari yang hangat.' },
    },
  },
};
export const SEMUA_PERISTIWA = Object.keys(PERISTIWA) as PeristiwaId[];
export type SubjekId = BendaId | PeristiwaId;
export const SUBJEK = { ...BENDA, ...PERISTIWA } as Record<SubjekId, Subjek>;
export const SEMUA_SUBJEK = [...SEMUA_BENDA, ...SEMUA_PERISTIWA] as SubjekId[];
export const peristiwa = (s: SubjekId): s is PeristiwaId => s in PERISTIWA;

/** Senses that notice something here. */
export const berguna = (s: SubjekId) => SEMUA_INDRA.filter((i) => cocok(SUBJEK[s].amat[i]));
/** Kind answer when a sense does not fit: why, and which one to try instead. */
export function jawab(s: SubjekId, i: IndraId): { ya: boolean; judul: string; ajak?: string } {
  const a = SUBJEK[s].amat[i];
  if (cocok(a)) return { ya: true, judul: a.kalimat };
  const b = berguna(s);
  // the sense that tells most about it first, and never more than two
  const urut = (['hidung', 'telinga', 'mata', 'kulit', 'lidah'] as IndraId[]).filter((x) => b.includes(x)).slice(0, 2);
  const ajak = peristiwa(s) ? `Coba pakai ${daftar(urut.map((x) => INDRA[x].nama.toLowerCase()), 'atau')}!` : `Coba pakai ${INDRA[urut[0]].coba}!`;
  return { ya: false, judul: a.tidak, ajak };
}

/* ------------------------------------------------- 4. the card */
export interface Stiker { id: string; indra: IndraId; kata: string }
export const stiker = (s: SubjekId): Stiker[] => SEMUA_INDRA.flatMap((i) => { const a = SUBJEK[s].amat[i]; return cocok(a) ? a.kata.map((k, n) => ({ id: `${s}-${i}-${n}`, indra: i, kata: k })) : []; });
const AWAL: Record<IndraId, string> = { mata: 'Mataku melihat', telinga: 'Telingaku mendengar', hidung: 'Hidungku mencium', lidah: 'Lidahku mengecap', kulit: 'Kulitku merasakan' };
/** What the child tells about the card, one sentence for every sense that was used. */
export function ceritaKartu(s: SubjekId, tempel: string[]): string[] {
  const st = stiker(s).filter((x) => tempel.includes(x.id));
  const isi = SEMUA_INDRA.flatMap((i) => {
    const k = st.filter((x) => x.indra === i).map((x) => x.kata.replace(/!$/, ''));
    if (!k.length) return [];
    const bunyi = i === 'telinga' && /,|^jreng/.test(k[0]) ? `bunyi ${k[0]}` : k[0];
    const isi = daftar([bunyi, ...k.slice(1)]);
    if (peristiwa(s)) return [`${AWAL[i]} ${isi}.`];
    const nama = SUBJEK[s].sebut;
    return [{ mata: `${besar(nama)} terlihat ${isi}.`, telinga: `${besar(nama)} ${/,|^jreng/.test(k[0]) ? (k.length > 1 ? `terdengar ${k[1]}. ${besar(k[0])}!` : `berbunyi ${k[0]}!`) : `terdengar ${isi}.`}`, hidung: `${besar(nama)} tercium ${isi}.`, lidah: `${besar(nama)} rasanya ${isi}.`, kulit: `${besar(nama)} terasa ${isi}.` }[i]];
  });
  return isi.length ? [`Aku mengamati ${SUBJEK[s].sebut}.`, ...isi] : [];
}
