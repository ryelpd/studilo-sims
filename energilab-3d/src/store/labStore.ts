import { createStore } from './createStore';
import { getUi, notify } from './uiStore';
import * as E from '../math/energi';
import { desir, korek, klik, lepas, petik as bunyiPetik, pop, tap } from '../math/sfx';
import { sayText } from '../math/speech';

/* State and actions of the four modules. Nothing is scored: a wrong try only gives a hint. */

/* ------------------------------------------------- Modul 1 */
export const peta = createStore<{ pilih: E.TempatId | null; dilihat: E.TempatId[] }>({ pilih: null, dilihat: [] }, 'energilab3d_peta_v1', (s) => ({ dilihat: s.dilihat }));
export function lihat(id: E.TempatId) {
  const sama = peta.get().pilih === id;
  peta.set((s) => ({ pilih: sama ? null : id, dilihat: s.dilihat.includes(id) ? s.dilihat : [...s.dilihat, id] }));
  if (sama) return tap();
  pop();
  sayText(E.kalimatRadar(id));
}

type Laci = Record<E.Jenis, E.RakId[]>;
const laciKosong = (): Laci => ({ panas: [], cahaya: [], listrik: [], gerak: [], bunyi: [], kimia: [] });
export const rak = createStore<{ pilih: E.RakId | null; isi: Laci; kata: string }>({ pilih: null, isi: laciKosong(), kata: '' }, 'energilab3d_rak_v1', (s) => ({ isi: s.isi }));
export const banyakRak = (isi: Laci) => E.JENIS.reduce((n, j) => n + isi[j].length, 0);
export function pilihRak(id: E.RakId) {
  tap();
  rak.set((s) => ({ pilih: s.pilih === id ? null : id }));
}
export function taruh(id: E.RakId, j: E.Jenis) {
  const { isi } = rak.get();
  const r = E.coba(id, j);
  if (isi[j].includes(id)) {
    rak.set({ pilih: null });
    return notify(`${E.RAK[id].nama} sudah ada di laci ${E.ENERGI[j].nama}.`);
  }
  if (!r.cocok) {
    tap();
    rak.set({ kata: r.kata });
    notify(r.kata);
    return;
  }
  pop();
  const baru = { ...isi, [j]: [...isi[j], id] };
  const sisa = E.RAK[id].hasil.filter((x) => !baru[x].includes(id)).length;
  const kata = `${r.kata}${sisa ? ' Masih ada laci lain yang cocok untuknya.' : ''}`;
  rak.set({ isi: baru, kata, pilih: sisa ? id : null });
  sayText(kata);
  if (banyakRak(baru) === E.totalRak) notify('Semua benda sudah masuk ke laci energinya!');
}
export function ketukLaci(j: E.Jenis) {
  const { pilih } = rak.get();
  if (pilih) taruh(pilih, j);
  else notify('Pilih dulu satu benda di belakang.');
}

/* ------------------------------------------------- Modul 2 */
export const mesin = createStore<{ id: E.AlatId; on: boolean }>({ id: 'kipas', on: false });
export function pilihMesin(id: E.AlatId) {
  tap();
  mesin.set({ id, on: false });
}
export function nyalakan() {
  const { id, on } = mesin.get();
  klik();
  mesin.set({ on: !on });
  if (!on) sayText(E.kalimatUbah(id));
}
export const rantai = createStore<{ sumber: E.RantaiSumber; alat: [E.RantaiAlat | null, E.RantaiAlat | null]; on: boolean }>({ sumber: 'matahari', alat: ['panel', 'lampu'], on: false });
export function setRantai(i: 0 | 1 | 2, id: string) {
  tap();
  if (i === 0) return rantai.set({ sumber: id as E.RantaiSumber, on: false });
  const alat = [...rantai.get().alat] as [E.RantaiAlat | null, E.RantaiAlat | null];
  alat[i - 1] = id as E.RantaiAlat;
  rantai.set({ alat, on: false });
}
/** What happens in the chain, in words. */
export function kataRantai(s = rantai.get()): string {
  const { hidup, sambung } = E.alurRantai(s.sumber, s.alat);
  const [a, b] = s.alat;
  const macet = hidup.indexOf(false);
  if (macet < 0) {
    const akhir = E.ALAT[b!].hasil;
    return `${E.SUMBER[s.sumber].nama} memberi energi ${E.daftar([sambung[0]!])}. ${E.ALAT[a!].nama} mengubahnya menjadi energi ${E.daftar([sambung[1]!])}. ${E.ALAT[b!].nama} mengubahnya lagi menjadi energi ${E.daftar(akhir)}.`;
  }
  const alat = s.alat[macet]!;
  const sebelum = macet ? E.ALAT[a!] : E.SUMBER[s.sumber];
  return `Energi berhenti di ${E.ALAT[alat].nama}. ${E.ALAT[alat].nama} butuh energi ${E.daftar([E.ALAT[alat].masuk])}, sedangkan ${sebelum.nama} memberi energi ${E.daftar(sebelum.hasil)}.`;
}
export function alirkan() {
  klik();
  const on = !rantai.get().on;
  rantai.set({ on });
  if (on) sayText(kataRantai());
}

/* ------------------------------------------------- Modul 3 */
export const spiral = createStore({ nyala: false, jarak: 20 });
export function apiLilin() {
  const nyala = !spiral.get().nyala;
  if (nyala) korek();
  else tap();
  spiral.set({ nyala });
}
export const karet = createStore<{ kuat: 1 | 2; petik: { i: number; no: number; kuat: 1 | 2 } | null }>({ kuat: 2, petik: null });
export function petik(i: number) {
  const { kuat, petik: p } = karet.get();
  bunyiPetik(E.KARET[i].hz, kuat);
  karet.set({ petik: { i, kuat, no: (p?.no ?? 0) + 1 } });
}
export const listrik = createStore<E.Rangkaian & { beban: 'lampu' | 'baling' }>({ baterai: 1, sambung: false, saklar: false, beban: 'lampu' });
export function setListrik(p: Partial<ReturnType<typeof listrik.get>>) {
  klik();
  listrik.set(p);
  const s = listrik.get();
  if (s.saklar && !s.sambung) notify('Belum menyala. Lihat kabelnya, sudah tersambung semua?');
}
export const angin = createStore<{ alat: 'kincir' | 'mobil'; tiup: number; tarik: number; /** counts the runs */ jalan: number; sampai: boolean; catat: Array<{ tarik: number; jarak: number }> }>({ alat: 'kincir', tiup: 0, tarik: 3, jalan: 0, sampai: false, catat: [] });
export function lepaskan() {
  lepas();
  angin.set((s) => ({ jalan: s.jalan + 1, sampai: false }));
}
export const hembus = () => desir(1.2, 300, 900, 0.05);
export function mobilSampai() {
  const { tarik, catat, sampai } = angin.get();
  if (sampai) return;
  pop();
  angin.set({ sampai: true, catat: [...catat.filter((c) => c.tarik !== tarik), { tarik, jarak: E.jarakMobil(tarik) }].sort((a, b) => a.tarik - b.tarik) });
}

/* ------------------------------------------------- Modul 4 */
export interface Kartu {
  nama: string;
  butuh: string;
  hasil: string;
  penting: string;
}
const KARTU: Kartu = { nama: '', butuh: '', hasil: '', penting: '' };
/** Shown on the poster, in pencil grey, while the child has not written yet. */
export const TANYA: Array<{ id: Exclude<keyof Kartu, 'nama'>; tanya: string; contoh: string; bantu: string[] }> = [
  { id: 'butuh', tanya: 'Apa yang dibutuhkan tumbuhan?', contoh: 'Tulis yang dibutuhkan tumbuhan…', bantu: ['cahaya matahari', 'air', 'karbon dioksida'] },
  { id: 'hasil', tanya: 'Apa yang dihasilkan?', contoh: 'Tulis hasil fotosintesis…', bantu: ['makanan (glukosa)', 'oksigen'] },
  { id: 'penting', tanya: 'Mengapa fotosintesis penting?', contoh: 'Tulis alasanmu untuk manusia dan hewan…', bantu: ['oksigen untuk bernapas', 'makanan bagi makhluk hidup'] },
];
export const foto = createStore<{ cahaya: E.Cahaya; air: boolean; /** tried so far, with water */ catat: E.Cahaya[]; kering: boolean; kartu: Kartu }>(
  { cahaya: 'redup', air: true, catat: [], kering: false, kartu: KARTU },
  'energilab3d_foto_v1',
  (s) => ({ catat: s.catat, kering: s.kering, kartu: s.kartu }),
);
export function setFoto(p: { cahaya?: E.Cahaya; air?: boolean }) {
  tap();
  foto.set(p);
  sayText(E.amatan(foto.get().cahaya, foto.get().air));
}
/** The result has been seen for a moment: write it in the table. */
export function catatFoto() {
  const { cahaya, air, catat, kering } = foto.get();
  if (!air) return void (kering || foto.set({ kering: true }));
  if (!catat.includes(cahaya)) foto.set({ catat: [...catat, cahaya] });
}
export const setKartu = (p: Partial<Kartu>) => foto.set((s) => ({ kartu: { ...s.kartu, ...p } }));

/** "Reset Meja": only the activity that is open. */
export function resetMeja() {
  const { activeModule: m, sub } = getUi();
  const s = sub[m];
  if (s === 'peta') peta.set({ pilih: null, dilihat: [] });
  else if (s === 'rak') rak.set({ pilih: null, isi: laciKosong(), kata: '' });
  else if (s === 'mesin') mesin.set({ on: false });
  else if (s === 'rantai') rantai.reset();
  else if (s === 'spiral') spiral.reset();
  else if (s === 'karet') karet.reset();
  else if (s === 'baterai') listrik.reset();
  else if (s === 'angin') angin.set((a) => ({ alat: a.alat, tiup: 0, tarik: 3, jalan: 0, sampai: false, catat: [] }));
  else if (s === 'lab') foto.set({ cahaya: 'redup', air: true, catat: [], kering: false });
  else foto.set({ kartu: KARTU });
  notify(s === 'kartu' ? 'Tulisan di kartu sudah dihapus.' : 'Meja sudah rapi lagi.');
}
/** Leaving an activity switches its things off. */
export function tinggalkan() {
  peta.set({ pilih: null });
  rak.set({ pilih: null });
  mesin.set({ on: false });
  rantai.set({ on: false });
  spiral.set({ nyala: false });
  karet.set({ petik: null });
  listrik.set({ saklar: false });
  angin.set({ tiup: 0, jalan: 0, sampai: false });
}
