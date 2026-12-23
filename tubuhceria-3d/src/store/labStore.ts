import { createStore } from './createStore';
import { getUi, notify, setPandang, setUi, type AnakId } from './uiStore';
import * as T from '../math/tubuh';
import * as sfx from '../math/sfx';
import { bacaBersama, sayText, stopSpeech } from '../math/speech';

/* ============================================================================
 * State and actions of the four modules.
 * ========================================================================== */

export interface Kalimat { judul: string; baris?: string[]; sorot?: number }

/* A sound comes first, the narrator speaks after it; a new touch cancels what was still to be said. */
let nanti = 0;
function ucap(teks: string, tunda = 0) {
  clearTimeout(nanti);
  stopSpeech();
  if (tunda) nanti = window.setTimeout(() => sayText(teks), tunda);
  else sayText(teks);
}
const tambah = <X,>(a: X[], x: X) => (a.includes(x) ? a : [...a, x]);
const sebutAnak: Record<AnakId, string> = { budi: 'Budi', siti: 'Siti' };
export const namaAnak = (a: AnakId) => sebutAnak[a];
export function gantiAnak() {
  const anak: AnakId = getUi().anak === 'budi' ? 'siti' : 'budi';
  sfx.pop();
  setUi({ anak });
  if (!gerakStore.get().main) ucap(`Hai, aku ${sebutAnak[anak]}!`, 250);
}

/* ------------------------------------------------- 1. twelve parts */
export interface Kenal { pilih: T.BagianId | null; zoom: boolean; dikenal: T.BagianId[]; no: number }
export const kenalStore = createStore<Kenal>({ pilih: null, zoom: false, dikenal: [], no: 0 });
export function kenali(b: T.BagianId) {
  sfx.pop();
  // a part of the body outside the picture brings the whole child back
  kenalStore.set((s) => ({ pilih: b, no: s.no + 1, dikenal: tambah(s.dikenal, b), zoom: s.zoom && !!T.BAGIAN[b].wajah }));
  ucap(T.ucapan(b), 200);
}
export function zoomWajah() {
  const zoom = !kenalStore.get().zoom;
  sfx.balik();
  kenalStore.set((s) => ({ zoom, pilih: zoom && s.pilih && !T.BAGIAN[s.pilih].wajah ? null : s.pilih }));
  if (zoom) ucap('Ini wajahku. Ketuk mata, telinga, hidung, atau mulut.', 300);
}
export function kalimatKenal(s: Kenal): Kalimat {
  if (s.pilih) return { judul: T.BAGIAN[s.pilih].guna };
  if (s.dikenal.length === T.SEMUA_BAGIAN.length) return { judul: 'Hebat, kamu sudah mengenal semua bagian tubuhku!' };
  return { judul: s.zoom ? 'Ini wajahku. Ketuk titik yang bersinar!' : 'Ketuk titik di tubuhku. Apa namanya?' };
}

/* ------------------------------------------------- 2. what they are for */
export interface Guna { benda: T.BendaId | null; zona: T.ZonaId | null; ya: boolean; coba: T.BendaId[]; no: number }
export const gunaStore = createStore<Guna>({ benda: null, zona: null, ya: true, coba: [], no: 0 });
/** Seconds a thing needs to fly to the child. */
export const TERBANG = 0.62;
let pulang = 0;
const bunyi: Record<T.BendaId, () => void> = { pensil: sfx.goresan, bola: sfx.tendang, buku: sfx.halaman, lonceng: sfx.loncengSekolah, bunga: sfx.endus, apel: sfx.gigit, tas: sfx.tuk, tali: sfx.kecipak };
let suara = 0;
/** Gives a thing to a place on the child; without a place the child knows by itself what to do. */
export function beri(benda: T.BendaId, zona: T.ZonaId | null) {
  clearTimeout(pulang);
  clearTimeout(suara);
  const j = T.beri(benda, zona);
  sfx.angkat();
  gunaStore.set((s) => ({ benda, zona, ya: j.ya, no: s.no + 1, coba: j.ya ? tambah(s.coba, benda) : s.coba }));
  if (j.ya) {
    // the foot meets the ball and the teeth the apple a little later
    suara = window.setTimeout(bunyi[benda], (TERBANG + (benda === 'bola' ? 0.62 : benda === 'apel' ? 0.75 : 0)) * 1000);
    return ucap(j.judul, benda === 'lonceng' ? 2100 : 1500);
  }
  suara = window.setTimeout(sfx.boing, TERBANG * 1000);
  ucap(`${j.judul} ${j.ajak}`, 1000);
  pulang = window.setTimeout(() => {
    sfx.balik();
    gunaStore.set((s) => (s.ya ? {} : { benda: null }));
  }, 4200);
}
export function simpanBenda() {
  clearTimeout(pulang);
  clearTimeout(suara);
  clearTimeout(nanti);
  stopSpeech();
  if (!gunaStore.get().benda) return;
  sfx.balik();
  gunaStore.set({ benda: null, zona: null, ya: true });
}
export const pakaiBenda = (b: T.BendaId) => (gunaStore.get().benda === b && gunaStore.get().ya ? simpanBenda() : beri(b, null));
export function kalimatGuna(s: Guna): Kalimat {
  if (s.benda) { const j = T.beri(s.benda, s.zona); return { judul: j.judul, baris: j.ajak ? [j.ajak] : undefined }; }
  if (!s.ya && s.zona) return { judul: 'Coba berikan ke bagian tubuh yang lain, yuk!' };
  return { judul: s.coba.length === T.SEMUA_BENDA.length ? 'Tubuhku hebat! Semua benda sudah kita coba.' : 'Berikan satu benda kepadaku. Seret atau ketuk!' };
}

/* ------------------------------------------------- 3. moving to the beat */
export interface Gerak { main: boolean; tempo: T.Tempo; urutan: T.BagianId[]; /** which part, and which of its four beats */ i: number; k: number }
export const gerakStore = createStore<Gerak>({ main: false, tempo: 'lambat', urutan: T.URUTAN, i: 0, k: 0 });
export function putarIrama() {
  const s = gerakStore.get();
  clearTimeout(nanti);
  stopSpeech();
  if (s.main) return gerakStore.set({ main: false });
  gerakStore.set({ main: true, i: 0, k: 0 });
}
/** Called by the clock of the scene at every beat. */
export function ketuk(i: number, k: number) {
  const s = gerakStore.get();
  gerakStore.set({ i, k });
  sfx.ketukan(i, k, T.KETUK[s.tempo]);
  if (k === 0) sayText(`${T.sebut(s.urutan[i])}!`);
}
export function aturTempo(tempo: T.Tempo) {
  sfx.pop();
  gerakStore.set({ tempo });
}
export function acakBagian() {
  sfx.tuk();
  gerakStore.set((s) => ({ urutan: T.acak(s.urutan), i: 0, k: 0 }));
  if (!gerakStore.get().main) ucap('Urutannya sudah diacak. Siap bergerak?', 200);
}
/** Eyes, ears, mouth and nose are pointed at, not touched. */
const ajakGerak = (b: T.BagianId) => `${T.BAGIAN[b].wajah && b !== 'kepala' ? 'Tunjuk' : 'Pegang'} ${T.sebut(b).toLowerCase()}!`;
/** A card shows its move once. */
export function lihatGerak(i: number) {
  if (gerakStore.get().main) return;
  sfx.pop();
  gerakStore.set({ i, k: 0 });
  ucap(ajakGerak(gerakStore.get().urutan[i]), 150);
}
export const kalimatGerak = (s: Gerak): Kalimat => ({ judul: s.main ? ajakGerak(s.urutan[s.i]) : 'Berdirilah dan ikuti gerakanku. Siap?' });

/* ------------------------------------------------- 4. my poster */
type Isi = Record<T.PosterId, T.BagianId[]>;
export interface Poster { isi: Isi; pilih: T.BagianId | null; akhir: T.BagianId | null; baca: { i: number; j: number } | null; pesan: string | null; no: number }
export const posterStore = createStore<Poster>({ isi: { tubuh: [], wajah: [] }, pilih: null, akhir: null, baca: null, pesan: null, no: 0 }, 'tubuhceria_poster_v1', ({ isi }) => ({ isi }), true);
export const posterKini = () => getUi().sub.poster as T.PosterId;
export function pilihKartu(b: T.BagianId) {
  const s = posterStore.get();
  const nama = T.BAGIAN[b].nama;
  if (s.isi[posterKini()].includes(b)) return ucap(nama);
  if (s.pilih === b) return tempelkan(b, b);
  sfx.angkat();
  posterStore.set({ pilih: b, pesan: null });
  ucap(nama);
}
/** Puts the card `b` on the place that points to `ke`. */
export function tempelkan(b: T.BagianId, ke: T.BagianId | null) {
  const p = posterKini();
  if (!ke) return posterStore.set((s) => ({ no: s.no + 1, pilih: null }));
  if (posterStore.get().isi[p].includes(b)) return;
  if (b !== ke) {
    sfx.balik();
    const pesan = `Garis ini menunjuk ${T.BAGIAN[ke].nama.toLowerCase()}. Ayo cari ${T.BAGIAN[b].nama.toLowerCase()}!`;
    posterStore.set((s) => ({ pesan, pilih: null, akhir: null, no: s.no + 1 }));
    return ucap(pesan, 150);
  }
  sfx.klik();
  const isi = [...posterStore.get().isi[p], b];
  posterStore.set((s) => ({ isi: { ...s.isi, [p]: isi }, pilih: null, akhir: b, pesan: null, no: s.no + 1 }));
  const penuh = isi.length === T.labelPoster(p).length;
  if (penuh) window.setTimeout(sfx.lonceng, 350);
  ucap(penuh ? `${T.BAGIAN[b].nama}. Postermu sudah lengkap!` : T.BAGIAN[b].nama, 250);
}
export function ketukKotak(ke: T.BagianId) {
  const s = posterStore.get();
  if (s.pilih) return tempelkan(s.pilih, ke);
  if (s.isi[posterKini()].includes(ke)) return ucap(T.BAGIAN[ke].nama);
  ucap('Pilih satu kartu nama dulu.');
  notify('Pilih satu kartu nama dulu, ya.');
}
export function bacakanPoster() {
  const s = posterStore.get();
  clearTimeout(nanti);
  if (s.baca) return stopSpeech();
  const isi = T.ceritaPoster(posterKini(), s.isi[posterKini()]);
  if (!isi.length) return ucap('Tempel dulu satu kartu nama di postermu.');
  bacaBersama(isi, (i, j) => posterStore.set({ baca: { i, j } }), () => posterStore.set({ baca: null }));
}
export function kalimatPoster(s: Poster, p: T.PosterId): Kalimat {
  const isi = s.isi[p];
  if (s.baca) return { judul: T.ceritaPoster(p, isi)[s.baca.i] ?? '', sorot: s.baca.j };
  if (s.pesan) return { judul: s.pesan };
  if (s.pilih) return { judul: `Garis mana yang menunjuk ${T.BAGIAN[s.pilih].nama.toLowerCase()}?` };
  if (isi.length === T.labelPoster(p).length) return { judul: 'Postermu sudah lengkap. Aku sayang tubuhku!' };
  return { judul: isi.length ? 'Bagus! Tempel kartu nama yang lain.' : 'Tempel kartu nama di garis yang tepat.' };
}

/* ------------------------------------------------- all of them */
export function resetMeja() {
  tinggalkan();
  sfx.balik();
  const m = getUi().activeModule;
  if (m === 'kenali') kenalStore.reset();
  else if (m === 'guna') gunaStore.reset();
  else if (m === 'gerak') gerakStore.reset();
  else posterStore.set((s) => ({ isi: { ...s.isi, [posterKini()]: [] }, akhir: null }));
  setPandang('depan');
}
/** The child goes to another activity: nothing keeps talking or playing. */
export function tinggalkan() {
  clearTimeout(nanti);
  clearTimeout(pulang);
  clearTimeout(suara);
  stopSpeech();
  gerakStore.set({ main: false });
  gunaStore.set({ benda: null, zona: null, ya: true });
  posterStore.set({ pilih: null, pesan: null });
}
