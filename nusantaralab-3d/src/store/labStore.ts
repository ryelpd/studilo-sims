import { createStore } from './createStore';
import { getUi, notify, setUi, type ModuleId } from './uiStore';
import * as N from '../math/nusantara';
import { klik, lonceng, pop, tap } from '../math/sfx';
import { sayText } from '../math/speech';

/* State and actions of the four modules. Nothing is scored: a wrong try only gives a hint. */

const kecil = (s: string) => s.replace(/^./, (c) => c.toLowerCase());
const tambah = <T,>(a: T[], x: T) => (a.includes(x) ? a : [...a, x]);

/* ------------------------------------------------- Modul 1 */
export interface Tiga { id: N.TigaId; pilih: number | null; /** show what they share instead of what differs */ sama: boolean; /** cut open / in the bowl */ buka: boolean }
export const gen = createStore<Tiga>({ id: 'mangga', pilih: null, sama: false, buka: false });
export const jenis = createStore<Tiga>({ id: 'kucing', pilih: null, sama: false, buka: false });
const tigaDari = (t: 'gen' | 'jenis') => (t === 'gen' ? gen : jenis);
export function gantiTiga(t: 'gen' | 'jenis', id: N.TigaId) {
  tap();
  tigaDari(t).set({ id, pilih: null, buka: false });
  sayText(`${N.TIGA[id].nama}. ${N.TIGA[id].sama}`);
}
export function pilihAnggota(t: 'gen' | 'jenis', i: number) {
  const s = tigaDari(t);
  pop();
  s.set({ pilih: s.get().pilih === i ? null : i });
  const a = N.TIGA[s.get().id].isi[i];
  if (s.get().pilih === i) sayText(`${a.nama}. ${a.info.map(([k, v]) => `${k}: ${v}.`).join(' ')}`);
}
export function setSama(t: 'gen' | 'jenis', sama: boolean) {
  tap();
  const s = tigaDari(t);
  s.set({ sama });
  const q = N.TIGA[s.get().id];
  sayText(sama ? q.sama : q.kata);
}
export function setBuka(buka: boolean) {
  klik();
  gen.set({ buka });
  const m = gen.get().id === 'mangga';
  sayText(buka ? (m ? 'Mangganya dibelah. Warna dagingnya berbeda, tetapi bijinya sama-sama pipih.' : 'Padinya digiling menjadi beras. Lihat warna berasnya.') : m ? 'Mangga utuh.' : 'Tanaman padi.');
}
export type LihatEko = 'hidup' | 'tak' | 'hubungan';
export const eko = createStore<{ id: N.EkoId; lihat: LihatEko; pilih: string | null }>({ id: 'hutan', lihat: 'hidup', pilih: null });
export function gantiEko(id: N.EkoId) {
  tap();
  eko.set({ id, pilih: null });
  sayText(`${N.EKO[id].nama}. ${N.EKO[id].ciri}`);
}
export function setLihat(lihat: LihatEko) {
  tap();
  eko.set({ lihat, pilih: null });
  const e = N.EKO[eko.get().id];
  sayText(lihat === 'hubungan' ? e.hubungan.map((h) => h.kata).join(' ') : `${lihat === 'hidup' ? 'Makhluk hidup' : 'Benda tak hidup'}: ${e.isi.filter((p) => p.hidup === (lihat === 'hidup')).map((p) => p.nama).join(', ')}.`);
}
export const hubunganDari = (id: N.EkoId, p: string | null) => N.EKO[id].hubungan.filter((h) => !p || h.dari === p || h.ke === p);
export function pilihPenghuni(p: string) {
  pop();
  const { id, pilih } = eko.get();
  if (pilih === p) return eko.set({ pilih: null });
  const h = N.EKO[id].isi.find((x) => x.id === p)!;
  eko.set({ pilih: p, lihat: 'hubungan' });
  const k = hubunganDari(id, p);
  sayText(`${h.nama}, ${h.hidup ? 'makhluk hidup' : 'bukan makhluk hidup'}. ${k.map((x) => x.kata).join(' ')}`);
}

/* ------------------------------------------------- Modul 2 */
export type Saring = 'semua' | N.Wilayah;
export const atlas = createStore<{ saring: Saring; pilih: N.HayatiId | null; temu: N.HayatiId[] }>({ saring: 'semua', pilih: null, temu: [] }, 'nusantaralab3d_atlas_v1', (s) => ({ temu: s.temu }));
export function setSaring(saring: Saring) {
  tap();
  const { pilih } = atlas.get();
  atlas.set({ saring, pilih: pilih && (saring === 'semua' || N.HAYATI[pilih].wilayah === saring) ? pilih : null });
  sayText(saring === 'semua' ? 'Semua wilayah Indonesia.' : `${N.WILAYAH[saring].nama}. ${N.WILAYAH[saring].pulau}. ${N.WILAYAH[saring].kata}`);
}
export function pilihHayati(id: N.HayatiId) {
  const { pilih, saring, temu } = atlas.get();
  pop();
  if (pilih === id) return atlas.set({ pilih: null });
  const h = N.HAYATI[id];
  const baru = tambah(temu, id);
  atlas.set({ pilih: id, temu: baru, saring: saring === 'semua' || saring === h.wilayah ? saring : h.wilayah });
  if (baru.length === N.HAYATI_ID.length && temu.length < baru.length) {
    lonceng();
    notify('Semua flora dan fauna di atlas sudah kamu temui!');
  }
  sayText(`${h.nama}, dari ${h.asal}. ${h.ciri} ${N.STATUS[h.status].nama}.`);
}
export function gantiGaris() {
  klik();
  const garis = !getUi().garis;
  setUi({ garis });
  sayText(garis ? `${N.GARIS.wallace.kata} ${N.GARIS.weber.kata}` : 'Garis Wallace dan Weber disembunyikan.');
}

/* ------------------------------------------------- Modul 3 */
export const sda = createStore<{ pilih: N.SdaId | null; temu: N.SdaId[] }>({ pilih: null, temu: [] });
export function pilihSda(id: N.SdaId) {
  pop();
  const { pilih, temu } = sda.get();
  if (pilih === id) return sda.set({ pilih: null });
  sda.set({ pilih: id, temu: tambah(temu, id) });
  const s = N.SDA[id];
  sayText(`${s.nama}. Contoh daerah: ${s.di!.nama}. Gunanya: ${s.guna}.`);
}
type Per<T> = Record<N.Aturan, T>;
export const pilah = createStore<{ aturan: N.Aturan; kini: N.SdaId | null; /** the test is running */ jalan: boolean; teruji: Per<N.SdaId[]>; letak: Per<N.SdaId[]>; kata: string }>(
  { aturan: 'pulih', kini: null, jalan: false, teruji: { pulih: [], asal: [] }, letak: { pulih: [], asal: [] }, kata: '' }, 'nusantaralab3d_pilah_v1', (s) => ({ aturan: s.aturan, teruji: s.teruji, letak: s.letak }),
);
export function setAturan(aturan: N.Aturan) {
  tap();
  pilah.set({ aturan, kini: null, jalan: false, kata: '' });
  sayText(aturan === 'pulih' ? 'Kelompokkan: dapat diperbarui, atau tidak dapat diperbarui?' : 'Kelompokkan: berasal dari makhluk hidup, atau bukan?');
}
export function ujiSda(id: N.SdaId) {
  tap();
  pilah.set({ kini: id, jalan: true, kata: '' });
  sayText(N.SDA[id].nama);
}
export function ujiSelesai() {
  const { kini, aturan, teruji } = pilah.get();
  if (!kini) return;
  pop();
  const kata = N.kataUji(aturan, kini);
  pilah.set({ jalan: false, kata, teruji: { ...teruji, [aturan]: tambah(teruji[aturan], kini) } });
  sayText(kata);
}
export function taruhSda(id: N.SdaId, laci: N.Laci) {
  const { aturan, letak, teruji } = pilah.get();
  if (letak[aturan].includes(id)) return;
  if (!teruji[aturan].includes(id)) {
    notify('Lihat dulu percobaannya, ya.');
    return ujiSda(id);
  }
  if (N.laciSda(aturan, id) !== laci) {
    const kata = N.ATURAN[aturan].petunjuk;
    notify(kata);
    ujiSda(id);
    return sayText(kata);
  }
  pop();
  const baru = [...letak[aturan], id];
  pilah.set({ letak: { ...letak, [aturan]: baru }, kini: id, jalan: false, kata: N.kataUji(aturan, id) });
  if (baru.length === N.PILAH_ID.length) {
    lonceng();
    notify('Semua sumber daya alam sudah dikelompokkan. Hebat!');
  }
  sayText(`${N.ATURAN[aturan].laci[laci].nama}. ${N.kataUji(aturan, id)}`);
}

/* ------------------------------------------------- Modul 4 */
export const bentang = createStore<{ id: N.BentangId; pilih: string | null; temu: string[] }>({ id: 'pantai', pilih: null, temu: [] });
export function gantiBentang(id: N.BentangId) {
  tap();
  bentang.set({ id, pilih: null });
  sayText(`${N.BENTANG[id].nama}. ${N.BENTANG[id].ciri}`);
}
export function pilihTempat(t: string) {
  pop();
  const { id, pilih, temu } = bentang.get();
  if (pilih === t) return bentang.set({ pilih: null });
  bentang.set({ pilih: t, temu: tambah(temu, `${id}.${t}`) });
  const q = N.BENTANG[id].isi.find((x) => x.id === t)!;
  sayText(`${q.siapa}, bidang ${N.USAHA[q.usaha].nama}. ${q.kata}`);
}
export const usahaTemu = (temu: string[]) => [...new Set(N.BENTANG_ID.flatMap((b) => N.BENTANG[b].isi.filter((t) => temu.includes(`${b}.${t.id}`)).map((t) => t.usaha)))];

export const rantai = createStore<{ id: N.KomoditasId; isi: Record<N.KomoditasId, N.Tahap[]>; kini: N.Tahap | null; jalan: boolean; /** which part of the journey is being shown, 0 = none */ langkah: number; selesai: N.KomoditasId[] }>(
  { id: 'beras', isi: { beras: [], ikan: [], teh: [], batik: [] }, kini: null, jalan: false, langkah: 0, selesai: [] }, 'nusantaralab3d_rantai_v1', (s) => ({ id: s.id, isi: s.isi, selesai: s.selesai }),
);
export function gantiKomoditas(id: N.KomoditasId) {
  tap();
  rantai.set({ id, kini: null, jalan: false, langkah: 0 });
  sayText(`${N.KOMODITAS[id].nama}. Susun rantainya dari yang menghasilkan sampai yang memakai.`);
}
export function pegang(t: N.Tahap) {
  tap();
  rantai.set((s) => ({ kini: s.kini === t ? null : t }));
  const { id, kini } = rantai.get();
  if (kini) sayText(`${N.KOMODITAS[id].tahap[t].siapa}. Letakkan di piring yang cocok.`);
}
export function pasang(t: N.Tahap, ke: N.Tahap) {
  const { id, isi, jalan } = rantai.get();
  if (jalan || isi[id].includes(t)) return;
  const q = N.KOMODITAS[id].tahap[t];
  if (t !== ke) {
    tap();
    rantai.set({ kini: t });
    const kata = `${N.TAHAP[ke].nama} artinya ${N.TAHAP[ke].arti}. Coba piring lain untuk ${kecil(q.siapa)}.`;
    notify(kata);
    return sayText(kata);
  }
  pop();
  const baru = [...isi[id], t];
  rantai.set((s) => ({ isi: { ...s.isi, [id]: baru }, kini: null }));
  sayText(`${N.TAHAP[t].nama}. ${q.kata}`);
  if (baru.length === 3) notify('Rantainya lengkap. Tekan Jalankan!');
}
export function jalankan() {
  klik();
  rantai.set((s) => ({ jalan: true, langkah: 0, selesai: s.selesai.filter((x) => x !== s.id) }));
}
export function langkahRantai(n: number) {
  if (rantai.get().langkah === n) return;
  pop();
  rantai.set({ langkah: n });
  const { id } = rantai.get();
  const t = N.TAHAP_ID[n - 1];
  sayText(`${N.TAHAP[t].nama}. ${N.KOMODITAS[id].tahap[t].kata}`);
}
export function rantaiSelesai() {
  const { id, selesai } = rantai.get();
  lonceng();
  rantai.set({ jalan: false, langkah: 0, selesai: tambah(selesai, id) });
  notify(`${N.KOMODITAS[id].nama} sudah sampai ke konsumen.`);
}
export function ulangRantai() {
  tap();
  rantai.set((s) => ({ isi: { ...s.isi, [s.id]: [] }, selesai: s.selesai.filter((x) => x !== s.id), kini: null, jalan: false, langkah: 0 }));
}

/* ------------------------------------------------- the report */
export interface Catatan { foto: string; judul: string; teks: string }
export const laporan = createStore<{ penulis: string; simpul: string; isi: Partial<Record<ModuleId, Catatan>> }>({ penulis: '', simpul: '', isi: {} }, 'nusantaralab3d_laporan_v1');
/** What the page about the open activity says. */
export function isiCatatan(): Omit<Catatan, 'foto'> {
  const { activeModule: m, sub } = getUi();
  const s = sub[m];
  if (s === 'gen' || s === 'jenis') {
    const t = tigaDari(s).get();
    const q = N.TIGA[t.id];
    return { judul: `${N.TINGKAT[s].nama}: ${kecil(q.nama)}`, teks: `${q.isi.map((a) => `${a.pendek}: ${kecil(a.beda)}`).join('. ')}. ${q.kata}` };
  }
  if (s === 'ekosistem') {
    const e = N.EKO[eko.get().id];
    return { judul: e.nama, teks: `${e.ciri} ${e.hubungan[0].kata} ${e.hubungan[1].kata}` };
  }
  if (s === 'atlas') {
    const { pilih, saring } = atlas.get();
    if (pilih) {
      const h = N.HAYATI[pilih];
      return { judul: h.nama, teks: `${N.WILAYAH[h.wilayah].nama}, ${h.asal}. ${h.ciri} Status: ${kecil(N.STATUS[h.status].nama)}.` };
    }
    if (saring !== 'semua') return { judul: N.WILAYAH[saring].nama, teks: `${N.WILAYAH[saring].kata} Contoh: ${N.hayatiDi(saring).map((i) => N.HAYATI[i].nama).join(', ')}.` };
    return { judul: 'Flora dan fauna Indonesia', teks: 'Garis Wallace memisahkan wilayah barat dan tengah. Garis Weber lewat di antara Sulawesi dan Maluku.' };
  }
  if (s === 'peta') {
    const { pilih } = sda.get();
    if (!pilih) return { judul: 'Sumber daya alam', teks: `Tiap daerah punya kekayaan yang berbeda, misalnya ${['kopi', 'timah', 'nikel'].map((i) => `${kecil(N.SDA[i as N.SdaId].nama)} di ${N.SDA[i as N.SdaId].di!.nama}`).join(', ')}.` };
    const q = N.SDA[pilih];
    return { judul: `${q.nama} dari ${q.di!.nama}`, teks: `Gunanya: ${kecil(q.guna)}. ${q.kataPulih}` };
  }
  if (s === 'pilah') {
    const { aturan, letak } = pilah.get();
    const l = (x: N.Laci) => letak[aturan].filter((i) => N.laciSda(aturan, i) === x).map((i) => kecil(N.SDA[i].nama)).join(', ') || 'belum ada';
    const a = N.ATURAN[aturan].laci;
    return { judul: `Pilah SDA: ${kecil(N.ATURAN[aturan].nama)}`, teks: `${a.ya.nama}: ${l('ya')}. ${a.tidak.nama}: ${l('tidak')}.` };
  }
  if (s === 'bentang') {
    const { id, pilih } = bentang.get();
    const b = N.BENTANG[id];
    const t = b.isi.find((x) => x.id === pilih);
    return t ? { judul: `${t.siapa} di ${kecil(b.nama)}`, teks: `Bidang ${kecil(N.USAHA[t.usaha].nama)}. ${t.kata}` } : { judul: b.nama, teks: `${b.ciri} Usahanya: ${[...new Set(b.isi.map((x) => kecil(N.USAHA[x.usaha].nama)))].join(', ')}.` };
  }
  const k = N.KOMODITAS[rantai.get().id];
  return { judul: `Rantai ${kecil(k.nama)}`, teks: N.TAHAP_ID.map((t) => `${N.TAHAP[t].nama}: ${kecil(k.tahap[t].siapa)}`).join('. ') + `. ${k.tahap.distribusi.kata}` };
}
export function simpanCatatan(foto: string) {
  const m = getUi().activeModule;
  const ada = !!laporan.get().isi[m];
  laporan.set((s) => ({ isi: { ...s.isi, [m]: { ...isiCatatan(), foto } } }));
  lonceng();
  notify(ada ? 'Catatan di laporanmu sudah diganti.' : 'Sudah dicatat ke Laporanku.');
}

/** "Reset Meja": only the activity that is open. */
export function resetMeja() {
  const { activeModule: m, sub } = getUi();
  const s = sub[m];
  if (s === 'laporan') return notify('Laporanmu tetap aman. Ganti isinya dengan tombol Catat.');
  ({ gen, jenis, ekosistem: eko, atlas, peta: sda, pilah, bentang, rantai } as Record<string, { reset: () => void }>)[s].reset();
  notify('Meja sudah rapi lagi.');
}
/** Leaving an activity stops what is under way. */
export function tinggalkan() {
  pilah.set({ jalan: false, kini: null, kata: '' });
  rantai.set({ jalan: false, langkah: 0, kini: null });
}
