import { createStore } from './createStore';
import { getUi, notify, setPandang, setSub, useUi } from './uiStore';
import * as D from '../math/data';
import { sayText } from '../math/speech';
import { ketuk, lonceng, pop, tap } from '../math/sfx';

/* One state for all modules: the table, the pictogram and the bars show the same numbers. */

let timers: number[] = [];
const later = (ms: number, fn: () => void) => timers.push(window.setTimeout(fn, ms));
function berhenti() {
  timers.forEach((t) => clearTimeout(t));
  timers = [];
}
export type Arah = 'tegak' | 'datar';
export type Lihat = 'tabel' | 'gambar' | 'batang';
export type Diagram = 'gambar' | 'batang';
export interface DataState {
  ds: D.DsId;
  nilai: Record<D.DsId, number[]>;
  urutan: Record<D.DsId, number[]>;
  /** last sort, until a number changes */
  urut: D.Urut | null;
  arah: Arah;
  /** data as solid things (blocks, objects) or drawn on paper */
  tiga: boolean;
  lihat: Lihat;
  bantu: boolean;
  survei: { judul: string; kat: D.Kategori[] };
  catatan: Record<D.DsId, string>;
}
const IDS: D.DsId[] = ['olahraga', 'buku', 'panen', 'sepatu', 'survei'];
const SURVEI0 = { judul: 'Kegiatan Sore Kesukaan', kat: [{ label: 'Membaca', ikon: 'komik' }, { label: 'Bermain Bola', ikon: 'bola' }, { label: 'Bersepeda', ikon: 'sepeda' }] as D.Kategori[] };
const tiap = <T,>(f: (id: D.DsId) => T) => Object.fromEntries(IDS.map((id) => [id, f(id)])) as Record<D.DsId, T>;
const awal = (id: D.DsId) => (id === 'survei' ? SURVEI0.kat.map(() => 0) : D.DATASET[id].awal);
export const data = createStore<DataState>(
  { ds: 'olahraga', nilai: tiap(awal), urutan: tiap((id) => awal(id).map((_, i) => i)), urut: null, arah: 'tegak', tiga: true, lihat: 'batang', bantu: true, survei: SURVEI0, catatan: tiap(() => '') },
  'datalab2d_data_v1',
  (s) => ({ ds: s.ds, tiga: s.tiga, nilai: s.nilai, urutan: s.urutan, survei: s.survei, catatan: s.catatan }),
);
export const dsKini = (): D.DsId => (getUi().activeModule === 'analisis' && getUi().sub.analisis === 'survei' ? 'survei' : data.get().ds);
const buka = (id: D.DsId, s: DataState): D.Dataset => (id === 'survei' ? { judul: s.survei.judul || 'Survei Kami', kolom: 'Pilihan', satuan: 'teman', sumbu: 'Banyak teman', kat: s.survei.kat, awal: s.survei.kat.map(() => 0) } : D.DATASET[id]);
export const getDs = () => {
  const id = dsKini();
  const s = data.get();
  return { id, d: buka(id, s), v: s.nilai[id], ord: s.urutan[id] };
};
export type Isi = ReturnType<typeof getDs>;
/** Dataset that is open now, its numbers and the order of its rows. */
export function useDs(): Isi {
  const s = data.use((x) => x);
  const survei = useUi((u) => u.activeModule === 'analisis' && u.sub.analisis === 'survei');
  const id = survei ? 'survei' : s.ds;
  return { id, d: buka(id, s), v: s.nilai[id], ord: s.urutan[id] };
}

/* drafts of "Susun dari Tabel", raw cards, lens */
export const draf = createStore<Record<Diagram, number[]> & { sel: number | null; cocok: boolean }>({ gambar: [], batang: [], sel: null, cocok: false });
export const pilah = createStore<{ kunci: string; kartu: number[]; masuk: boolean[] }>({ kunci: '', kartu: [], masuk: [] });
export type LensaMode = 'maks' | 'min' | 'selisih' | 'total';
export const lensa = createStore<{ mode: LensaMode | null; a: number | null; b: number | null; langkah: number }>({ mode: null, a: null, b: null, langkah: 0 });

function bersih() {
  berhenti();
  const n = getDs().v.map(() => 0);
  draf.set({ gambar: n, batang: n, sel: null, cocok: false });
  pilah.set({ kunci: '' });
  lensa.set({ mode: null, a: null, b: null, langkah: 0 });
}
/** Called when an activity opens or its data changes shape. */
export function siapkan() {
  const { id, v } = getDs();
  if (draf.get().gambar.length !== v.length) bersih();
  const kunci = `${id}:${v.join()}`;
  if (pilah.get().kunci !== kunci) {
    const kartu = D.mentah(v);
    pilah.set({ kunci, kartu, masuk: kartu.map(() => false) });
  }
}
export function pilihDs(ds: D.DsId) {
  pop();
  data.set({ ds, urut: null });
  bersih();
  siapkan();
  if (ds === 'survei' && !D.jumlah(data.get().nilai.survei)) notify('Isi dulu suaranya di Survei Kelas.');
  sayText(getDs().d.judul);
}
export function urutkan(u: D.Urut) {
  tap();
  const { id, d, v } = getDs();
  const m = getUi();
  const nilai = m.activeModule === 'tabel' && m.sub.tabel === 'pilah' ? terpilah(pilah.get(), v.length) : v;
  data.set((s) => ({ urut: u, urutan: { ...s.urutan, [id]: D.urutan(d.kat, nilai, u) } }));
  sayText(u === 'abjad' ? (id === 'sepatu' ? 'Diurutkan menurut ukuran.' : 'Diurutkan menurut abjad.') : `Diurutkan dari ${u === 'naik' ? 'terkecil ke terbesar' : 'terbesar ke terkecil'}.`);
}
export function setArah(arah: Arah) {
  tap();
  data.set({ arah });
}
export function setTiga(tiga: boolean) {
  tap();
  data.set({ tiga });
  setPandang('iso');
}
export function setLihat(lihat: Lihat) {
  tap();
  data.set({ lihat });
}
export const toggleBantu = () => {
  tap();
  data.set((s) => ({ bantu: !s.bantu }));
};
export function setNilai(k: number, n: number) {
  const { id, v } = getDs();
  if (n > D.MAKS) return notify(`Diagramnya sampai ${D.MAKS} saja.`);
  if (n < 0 || v[k] === n) return;
  tap();
  data.set((s) => ({ urut: null, nilai: { ...s.nilai, [id]: v.map((x, i) => (i === k ? n : x)) } }));
}

/* ------------------------------------------------- Modul 1: sorting raw data */
export const terpilah = (p: { kartu: number[]; masuk: boolean[] }, n: number) => Array.from({ length: n }, (_, k) => p.kartu.filter((c, i) => c === k && p.masuk[i]).length);
export function masukkan(i: number) {
  const p = pilah.get();
  if (p.masuk[i] || p.kartu[i] === undefined) return;
  ketuk();
  const masuk = p.masuk.map((m, j) => m || j === i);
  pilah.set({ masuk });
  if (masuk.every(Boolean)) {
    const { d, v } = getDs();
    lonceng();
    notify('Semua data sudah masuk tabel!');
    sayText(`Semua data sudah masuk tabel. ${D.kalimat(d, v).total()}`);
  }
}
/** Card i dropped on the row of category k. */
export function jatuhkan(i: number, k: number | null) {
  const c = pilah.get().kartu[i];
  if (k === null) return;
  if (k === c) return masukkan(i);
  notify(`Ini ${D.sebut(getDs().d.kat[c])}. Cari ${data.get().tiga ? 'kotaknya' : 'barisnya'}, ya.`);
}
const belum = () => pilah.get().masuk.flatMap((m, i) => (m ? [] : [i]));
export const pilahSatu = () => {
  const i = belum()[0];
  if (i !== undefined) masukkan(i);
};
export function pilahSemua() {
  berhenti();
  const b = belum();
  const jeda = Math.min(160, 5000 / b.length);
  b.forEach((i, j) => later(j * jeda, () => masukkan(i)));
}
export function ulangPilah() {
  berhenti();
  pop();
  pilah.set((p) => ({ masuk: p.kartu.map(() => false) }));
}

/* ------------------------------------------------- Modul 2 and 3: diagrams */
export const jenisDraf = (): Diagram => (getUi().activeModule === 'gambar' ? 'gambar' : 'batang');
export function setDraf(k: number, n: number) {
  const j = jenisDraf();
  const s = draf.get();
  if (n > D.MAKS) return notify(`Diagramnya sampai ${D.MAKS} saja.`);
  if (n < 0 || s[j][k] === n) return;
  tap();
  const next = s[j].map((x, i) => (i === k ? n : x));
  draf.set({ [j]: next, cocok: false } as Partial<ReturnType<typeof draf.get>>);
}
/** After an edit: cheer once when the diagram shows the same numbers as the table. */
export function cekCocok() {
  const { v } = getDs();
  const s = draf.get();
  const sama = s[jenisDraf()].every((x, i) => x === v[i]);
  if (!sama || s.cocok) return;
  draf.set({ cocok: true });
  lonceng();
  notify('Diagrammu cocok dengan tabel!');
  sayText('Diagrammu cocok dengan tabel.');
}
export function samakan() {
  berhenti();
  const { v, ord } = getDs();
  let t = 0;
  for (const k of ord)
    for (let n = draf.get()[jenisDraf()][k]; n !== v[k]; ) {
      n += n < v[k] ? 1 : -1;
      const m = n;
      later((t += 70), () => {
        setDraf(k, m);
        cekCocok();
      });
    }
}
export function kosongkanDraf() {
  berhenti();
  tap();
  draf.set({ [jenisDraf()]: getDs().v.map(() => 0), cocok: false } as Partial<ReturnType<typeof draf.get>>);
}
export const pilihSel = (sel: number | null) => {
  tap();
  draf.set({ sel });
};

/* ------------------------------------------------- Modul 4: lens and survey */
export function setLensa(mode: LensaMode) {
  berhenti();
  tap();
  const { d, v, ord } = getDs();
  if (lensa.get().mode === mode) return lensa.set({ mode: null, a: null, b: null, langkah: 0 });
  if (!D.jumlah(v)) return notify('Datanya masih kosong.');
  lensa.set({ mode, a: null, b: null, langkah: 0 });
  const k = D.kalimat(d, v);
  if (mode === 'maks' || mode === 'min') return sayText(k.ekstrem(mode));
  if (mode === 'selisih') return notify('Ketuk dua kategori yang mau dibandingkan.');
  ord.forEach((_, i) =>
    later(500 + i * 850, () => {
      ketuk();
      lensa.set({ langkah: i + 1 });
      if (i === ord.length - 1) sayText(k.total());
    }),
  );
}
export function pilihBanding(k: number) {
  const s = lensa.get();
  if (s.mode !== 'selisih') return;
  tap();
  if (s.a === null || s.b !== null) return lensa.set({ a: k, b: null });
  if (s.a === k) return lensa.set({ a: null });
  lensa.set({ b: k });
  const { d, v } = getDs();
  sayText(D.kalimat(d, v).selisih(s.a, k));
}
/** Sum so far while the total is added up. */
export const jalanTotal = (v: number[], ord: number[], n: number) => ord.slice(0, n).map((k) => v[k]);

let suara: number[] = [];
export function beriSuara(k: number) {
  const v = data.get().nilai.survei;
  if (v[k] >= D.MAKS) return notify(`Pilihan ini sudah ${D.MAKS} suara, batas diagramnya.`);
  setNilai(k, v[k] + 1);
  suara.push(k);
  sayText(data.get().survei.kat[k].label);
}
export function urungSuara() {
  const k = suara.pop() ?? data.get().nilai.survei.findIndex((n) => n > 0);
  if (k >= 0) setNilai(k, data.get().nilai.survei[k] - 1);
}
export const setJudulSurvei = (judul: string) => data.set((s) => ({ survei: { ...s.survei, judul } }));
export const ubahKat = (k: number, p: Partial<D.Kategori>) => data.set((s) => ({ survei: { ...s.survei, kat: s.survei.kat.map((x, i) => (i === k ? { ...x, ...p } : x)) } }));
export function gantiIkon(k: number) {
  tap();
  const pakai = data.get().survei.kat.map((x) => x.ikon);
  const L = D.IKON_SURVEI;
  let i = L.indexOf(pakai[k]);
  do i = (i + 1) % L.length;
  while (pakai.includes(L[i]));
  ubahKat(k, { ikon: L[i] });
}
function setKat(kat: D.Kategori[], nilai: number[]) {
  suara = [];
  data.set((s) => ({ survei: { ...s.survei, kat }, nilai: { ...s.nilai, survei: nilai }, urutan: { ...s.urutan, survei: kat.map((_, i) => i) }, urut: null }));
  bersih();
}
export function tambahKat() {
  tap();
  const { survei, nilai } = data.get();
  if (survei.kat.length >= 6) return;
  const ikon = D.IKON_SURVEI.find((x) => !survei.kat.some((k) => k.ikon === x))!;
  setKat([...survei.kat, { label: `Pilihan ${survei.kat.length + 1}`, ikon }], [...nilai.survei, 0]);
}
export function hapusKat(k: number) {
  tap();
  const { survei, nilai } = data.get();
  if (survei.kat.length <= 3) return;
  setKat(survei.kat.filter((_, i) => i !== k), nilai.survei.filter((_, i) => i !== k));
}
export function analisisSurvei() {
  pop();
  data.set({ ds: 'survei', urut: null });
  setSub('lensa');
}
export const setCatatan = (t: string) => {
  const id = dsKini();
  data.set((s) => ({ catatan: { ...s.catatan, [id]: t } }));
};

/* ------------------------------------------------- shared */
export function tinggalkan() {
  berhenti();
  lensa.set({ mode: null, a: null, b: null, langkah: 0 });
  draf.set({ sel: null });
}
/** Numbers and order of the open dataset as they were at first; the survey keeps its questions. */
export function resetData() {
  pop();
  const id = dsKini();
  suara = [];
  data.set((s) => {
    const n = id === 'survei' ? s.survei.kat.map(() => 0) : awal(id);
    return { urut: null, nilai: { ...s.nilai, [id]: n }, urutan: { ...s.urutan, [id]: n.map((_, i) => i) } };
  });
  bersih();
  siapkan();
  setPandang('iso');
}
