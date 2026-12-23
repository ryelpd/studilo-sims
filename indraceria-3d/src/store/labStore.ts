import { createStore } from './createStore';
import { getUi, notify, setPandang, setSub, setUi } from './uiStore';
import * as I from '../math/indra';
import * as sfx from '../math/sfx';
import { bacaBersama, sayText, stopSpeech } from '../math/speech';

/* ============================================================================
 * State and actions of the four modules.
 * ========================================================================== */

export interface Kalimat { judul: string; baris?: string[]; sorot?: number }
type Baca = { i: number; j: number } | null;

/* A real sound comes first, the narrator speaks after it; a new touch cancels what was still to be said. */
let nanti = 0;
function ucap(teks: string, tunda = 0) {
  clearTimeout(nanti);
  stopSpeech();
  if (tunda) nanti = window.setTimeout(() => sayText(teks), tunda);
  else sayText(teks);
}
const tambah = <T,>(a: T[], x: T) => (a.includes(x) ? a : [...a, x]);

/* ------------------------------------------------- 1. the five senses */
export interface Kenal { pilih: I.IndraId | null; dilihat: I.IndraId[]; no: number }
export const kenalStore = createStore<Kenal>({ pilih: null, dilihat: [], no: 0 });
export function kenali(i: I.IndraId) {
  ({ mata: sfx.kedipan, telinga: sfx.lonceng, hidung: sfx.endus, lidah: sfx.kecap, kulit: () => sfx.usap() })[i]();
  kenalStore.set((s) => ({ pilih: i, no: s.no + 1, dilihat: tambah(s.dilihat, i) }));
  const k = I.INDRA[i];
  ucap(`${k.nama}. ${k.indra}. ${k.guna}`, 450);
}
export function semuaIndra() {
  sfx.pop();
  kenalStore.set({ pilih: null });
  ucap('Kita punya lima indra: mata, telinga, hidung, lidah, dan kulit.');
}
export function kalimatKenal(s: Kenal): Kalimat {
  if (!s.pilih) return { judul: s.dilihat.length === 5 ? 'Hebat, kamu sudah mengenal lima indramu!' : 'Ketuk mata, telinga, hidung, lidah, atau kulit.' };
  return { judul: I.INDRA[s.pilih].guna };
}

/* ------------------------------------------------- 2. ten things */
type Catat<T extends string> = Partial<Record<T, I.IndraId[]>>;
export interface Uji { benda: I.BendaId; indra: I.IndraId | null; catat: Catat<I.BendaId>; no: number }
export const ujiStore = createStore<Uji>({ benda: 'es', indra: null, catat: {}, no: 0 });
export function pilihBenda(benda: I.BendaId) {
  if (ujiStore.get().benda === benda && !ujiStore.get().indra) return;
  sfx.tuk();
  ujiStore.set({ benda, indra: null });
  ucap(`${I.BENDA[benda].nama}. Mau diamati dengan indra apa?`);
}
/** The real sound of a sense on this thing or event; tells how long the narrator should wait. */
function bunyi(s: I.SubjekId, i: I.IndraId): number {
  if (i === 'telinga') {
    const f: Partial<Record<I.SubjekId, () => void>> = { lonceng: sfx.loncengSekolah, gitar: sfx.gitar, hujan: sfx.hujan, dapur: sfx.mendidih, taman: sfx.burung };
    f[s]?.();
    return s === 'hujan' || s === 'dapur' || s === 'taman' ? 2300 : 1500;
  }
  if (i === 'hidung') sfx.endus();
  else if (i === 'lidah') sfx.kecap();
  else if (i === 'mata') sfx.kedipan();
  else if (s === 'hujan') sfx.siram();
  else sfx.usap(s === 'batu' || s === 'jeruk');
  return 600;
}
export function ujiIndra(i: I.IndraId) {
  const { benda } = ujiStore.get();
  const j = I.jawab(benda, i);
  ujiStore.set((s) => ({ indra: i, no: s.no + 1, catat: j.ya ? { ...s.catat, [benda]: tambah(s.catat[benda] ?? [], i) } : s.catat }));
  if (j.ya) return ucap(j.judul, bunyi(benda, i));
  sfx.balik();
  ucap(`${j.judul} ${j.ajak}`);
}
export function kalimatUji(s: Uji): Kalimat {
  if (!s.indra) return { judul: (s.catat[s.benda] ?? []).length === I.berguna(s.benda).length ? `Kamu sudah mengamati ${I.BENDA[s.benda].sebut}. Pilih benda lain, yuk!` : `Pilih satu indra untuk mengamati ${I.BENDA[s.benda].sebut}.` };
  const j = I.jawab(s.benda, s.indra);
  return { judul: j.judul, baris: j.ajak ? [j.ajak] : undefined };
}

/* ------------------------------------------------- 3. three events */
export interface Kejadian { lensa: I.IndraId | null; catat: Catat<I.PeristiwaId>; no: number }
export const kejadianStore = createStore<Kejadian>({ lensa: null, catat: {}, no: 0 });
export const peristiwaKini = () => getUi().sub.peristiwa as I.PeristiwaId;
export function nyalakan(i: I.IndraId) {
  const p = peristiwaKini();
  if (kejadianStore.get().lensa === i) {
    clearTimeout(nanti);
    stopSpeech();
    sfx.pop();
    return kejadianStore.set({ lensa: null });
  }
  const j = I.jawab(p, i);
  kejadianStore.set((s) => ({ lensa: i, no: s.no + 1, catat: j.ya ? { ...s.catat, [p]: tambah(s.catat[p] ?? [], i) } : s.catat }));
  if (j.ya) return ucap(j.judul, bunyi(p, i));
  sfx.balik();
  ucap(`${j.judul} ${j.ajak}`);
}
export function kalimatKejadian(s: Kejadian, p: I.PeristiwaId): Kalimat {
  if (!s.lensa) {
    const n = (s.catat[p] ?? []).length;
    return n === I.berguna(p).length ? { judul: 'Empat indramu bekerja sama mengamati satu peristiwa!' } : { judul: I.PERISTIWA[p].ajak };
  }
  const j = I.jawab(p, s.lensa);
  return { judul: j.judul, baris: j.ajak ? [j.ajak] : undefined };
}

/* ------------------------------------------------- 4. my card */
export interface Kartu { subjek: I.SubjekId; tempel: string[]; presentasi: boolean; baca: Baca; akhir: string | null; no: number }
export const kartuStore = createStore<Kartu>({ subjek: 'es', tempel: [], presentasi: false, baca: null, akhir: null, no: 0 }, 'indraceria_kartu_v1', ({ subjek, tempel }) => ({ subjek, tempel }), true);
const hentiBaca = () => kartuStore.get().baca && stopSpeech();
export function pilihSubjek(subjek: I.SubjekId) {
  if (kartuStore.get().subjek === subjek) return;
  hentiBaca();
  sfx.tuk();
  kartuStore.set({ subjek, tempel: [], akhir: null });
  ucap(`Kartu tentang ${I.SUBJEK[subjek].sebut}. Tempelkan stiker pengamatanmu.`);
}
/** Sticks a word on the card, or takes it off again. */
export function tempelkan(id: string, ada?: boolean) {
  const s = kartuStore.get();
  const st = I.stiker(s.subjek).find((x) => x.id === id);
  if (!st) return;
  hentiBaca();
  const pasang = ada ?? !s.tempel.includes(id);
  if (pasang === s.tempel.includes(id)) return kartuStore.set({ no: s.no + 1 });
  if (pasang) sfx.tuk();
  else sfx.balik();
  kartuStore.set({ tempel: pasang ? [...s.tempel, id] : s.tempel.filter((x) => x !== id), akhir: pasang ? id : null, no: s.no + 1 });
  if (pasang) ucap(`${I.INDRA[st.indra].nama}: ${st.kata}`);
}
export function dengarkan() {
  const s = kartuStore.get();
  clearTimeout(nanti);
  if (s.baca) return stopSpeech();
  const isi = I.ceritaKartu(s.subjek, s.tempel);
  if (!isi.length) {
    const t = 'Tempel dulu satu stiker di kartumu.';
    notify(t);
    return ucap(t);
  }
  bacaBersama(isi, (i, j) => kartuStore.set({ baca: { i, j } }), (tuntas) => {
    if (tuntas) sfx.lonceng();
    kartuStore.set({ baca: null });
  });
}
export function mulaiPresentasi() {
  stopSpeech();
  sfx.lonceng();
  kartuStore.set({ presentasi: true });
  setUi({ showHud: false, notice: null });
  setPandang('depan');
  void document.documentElement.requestFullscreen?.().catch(() => undefined);
}
export function selesaiPresentasi() {
  if (!kartuStore.get().presentasi) return;
  stopSpeech();
  kartuStore.set({ presentasi: false });
  setUi({ showHud: true });
  setPandang('depan');
  if (document.fullscreenElement) void document.exitFullscreen().catch(() => undefined);
}
export function kalimatKartu(s: Kartu): Kalimat {
  if (s.baca) return { judul: I.ceritaKartu(s.subjek, s.tempel)[s.baca.i] ?? '', sorot: s.baca.j };
  if (s.presentasi) return { judul: 'Ini pengamatan pancaindraku.' };
  if (!s.tempel.length) return { judul: 'Tempel stiker sesuai hasil pengamatanmu.' };
  const n = new Set(I.stiker(s.subjek).filter((x) => s.tempel.includes(x.id)).map((x) => x.indra)).size;
  return { judul: n > 1 ? `Kamu memakai ${['', '', 'dua', 'tiga', 'empat', 'lima'][n]} indra. Dengarkan ceritamu!` : 'Bagus! Indra apa lagi yang kamu pakai?' };
}
/** Takes what is being looked at in module 2 or 3 to the card. */
export function bawaKeKartu(subjek: I.SubjekId) {
  const catat = I.peristiwa(subjek) ? kejadianStore.get().catat[subjek] : ujiStore.get().catat[subjek];
  if (kartuStore.get().subjek !== subjek) kartuStore.set({ subjek, tempel: [], akhir: null });
  sfx.lonceng();
  kartuStore.set((s) => ({ tempel: [...new Set([...s.tempel, ...I.stiker(subjek).filter((x) => catat?.includes(x.indra)).map((x) => x.id)])] }));
  setUi({ activeModule: 'kartu' });
  setSub('kartu');
}

/* ------------------------------------------------- all of them */
export function resetMeja() {
  tinggalkan();
  sfx.balik();
  const m = getUi().activeModule;
  if (m === 'indra') kenalStore.reset();
  else if (m === 'benda') ujiStore.reset();
  else if (m === 'peristiwa') kejadianStore.set((s) => ({ lensa: null, catat: { ...s.catat, [peristiwaKini()]: [] } }));
  else kartuStore.set({ tempel: [], akhir: null });
  setPandang('depan');
}
/** The child goes to another activity: nothing keeps talking or shining. */
export function tinggalkan() {
  clearTimeout(nanti);
  stopSpeech();
  selesaiPresentasi();
  ujiStore.set({ indra: null });
  kejadianStore.set({ lensa: null });
}
