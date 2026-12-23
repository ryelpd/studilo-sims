import { createStore } from './createStore';
import { getUi, notify } from './uiStore';
import { sayText, stopSpeech } from '../math/speech';
import { BUNYI, angkat, balik, lonceng, nada, pop, tap } from '../math/sfx';
import { BENDA, SEL, SEMUA_BENDA, kalimatArah, kalimatRelasi, letakkan, type AcuanId, type Arah, type BendaId, type TempatId } from '../math/posisi';
import { INTI, cariInti, kosong, lanjut, panjang, pilihan, sama, sebut, unsur, type Blok, type IntiId, type ModePola } from '../math/pola';
import { AKSI, SEMUA_AKSI, type Aksi, type Tempo } from '../math/robot';

/* What lies on the table in each of the four modules, and every action on it. */

/* --- Modul 1: six directions ------------------------------------------------ */
interface ArahState { acuan: AcuanId; taruh: Partial<Record<BendaId, Arah>>; pilih: BendaId | null; fokus: BendaId | null; sorot: boolean; label: boolean }
const ARAH0: ArahState = { acuan: 'meja', taruh: { kado: 'atas' }, pilih: null, fokus: 'kado', sorot: true, label: true };
export const arahStore = createStore<ArahState>(ARAH0, 'posisipola3d_arah_v1', (s) => ({ acuan: s.acuan, taruh: s.taruh, fokus: s.fokus, sorot: s.sorot, label: s.label }));
export const useArah = arahStore.use;
export const kalimatFokus = (s: ArahState) => {
  const a = s.fokus && s.taruh[s.fokus];
  return a ? kalimatArah(s.fokus!, a, s.acuan) : null;
};
const ucapFokus = () => {
  const k = kalimatFokus(arahStore.get());
  if (k) sayText(k);
};
export function ketukBenda1(b: BendaId) {
  const s = arahStore.get();
  if (s.pilih && s.pilih !== b && s.taruh[b]) return taruh1(s.pilih, s.taruh[b]!); // on top of another thing: take its place
  angkat();
  arahStore.set({ pilih: s.pilih === b ? null : b, fokus: s.taruh[b] ? b : s.fokus });
  if (s.taruh[b]) ucapFokus();
  else if (s.pilih !== b) sayText(BENDA[b].nama);
}
export function taruh1(b: BendaId, a: Arah | null) {
  const s = arahStore.get();
  const baru = letakkan(s.taruh, b, a);
  arahStore.set({ taruh: baru, pilih: null, fokus: a ? b : ((Object.keys(baru) as BendaId[])[0] ?? null) });
  if (a) {
    pop();
    ucapFokus();
  } else balik();
}
export function ketukSlot1(a: Arah) {
  const { pilih } = arahStore.get();
  if (pilih) taruh1(pilih, a);
  else notify('Ketuk dulu satu mainan di nampan.');
}
export const gantiAcuan = (acuan: AcuanId) => {
  arahStore.set({ acuan });
  ucapFokus();
};

/* --- Modul 2: relative position --------------------------------------------- */
interface RelState { taruh: Record<TempatId, Partial<Record<BendaId, string>>>; pin: Record<TempatId, BendaId | null>; pilih: BendaId | null }
const REL0: RelState = {
  taruh: { rak: { kado: '-1,0', bola: '0,0', topi: '1,0' }, meja: { kado: '-1,0', bola: '0,0', topi: '0,-1' } },
  pin: { rak: 'bola', meja: 'bola' },
  pilih: null,
};
export const relStore = createStore<RelState>(REL0, 'posisipola3d_relatif_v1', (s) => ({ taruh: s.taruh, pin: s.pin }));
export const useRel = relStore.use;
export function kalimat2(s: RelState, t: TempatId): Array<{ b: BendaId; teks: string }> {
  const pin = s.pin[t];
  const di = s.taruh[t];
  if (!pin || !di[pin]) return [];
  return SEMUA_BENDA.filter((b) => b !== pin && di[b]).map((b) => ({ b, teks: kalimatRelasi(b, SEL[t][di[b]!], pin, SEL[t][di[pin]!]) }));
}
export const pin2 = (t: TempatId, b: BendaId) => {
  relStore.set((s) => ({ pin: { ...s.pin, [t]: b }, pilih: null }));
  lonceng();
  sayText(`Benda acuannya ${BENDA[b].nama}. ${kalimat2(relStore.get(), t).map((k) => k.teks).join(' ')}`);
};
export function ketukBenda2(t: TempatId, b: BendaId) {
  const s = relStore.get();
  const sel = s.taruh[t][b];
  if (sel && s.pilih && s.pilih !== b) return taruh2(t, s.pilih, sel);
  if (sel) return pin2(t, b);
  angkat();
  relStore.set({ pilih: s.pilih === b ? null : b });
  if (s.pilih !== b) sayText(BENDA[b].nama);
}
export function taruh2(t: TempatId, b: BendaId, sel: string | null) {
  relStore.set((s) => {
    const taruh = letakkan(s.taruh[t], b, sel);
    const pin = s.pin[t] && taruh[s.pin[t]!] ? s.pin[t] : ((Object.keys(taruh) as BendaId[])[0] ?? null);
    return { taruh: { ...s.taruh, [t]: taruh }, pin: { ...s.pin, [t]: pin }, pilih: null };
  });
  if (!sel) return balik();
  pop();
  const ks = kalimat2(relStore.get(), t);
  sayText(ks.find((k) => k.b === b)?.teks ?? ks.map((k) => k.teks).join(' '));
}
export function ketukSel2(t: TempatId, sel: string) {
  const s = relStore.get();
  const b = s.pilih ?? s.pin[t];
  if (b) taruh2(t, b, sel);
  else notify('Ketuk dulu satu mainan di nampan.');
}

/* --- Modul 3: rows of blocks ------------------------------------------------- */
export type PolaId = IntiId | 'bebas';
interface PolaState { mode: ModePola; inti: PolaId; ragam: number; isi: Array<Blok | null>; lensa: boolean; pilih: number | null; main: boolean; ke: number }
const deret = (mode: ModePola, inti: PolaId, ragam: number): Array<Blok | null> => {
  if (inti === 'bebas') return Array(9).fill(null);
  const u = unsur(mode, ragam);
  const n = panjang(inti);
  return Array.from({ length: n }, (_, i) => (i < n - kosong(inti) ? u[lanjut(inti, i)] : null));
};
const POLA0: PolaState = { mode: 'warna', inti: 'AB', ragam: 0, isi: deret('warna', 'AB', 0), lensa: false, pilih: null, main: false, ke: -1 };
export const polaStore = createStore<PolaState>(POLA0, 'posisipola3d_pola_v1', (s) => ({ mode: s.mode, inti: s.inti, ragam: s.ragam, isi: s.isi, lensa: s.lensa }));
export const usePola = polaStore.use;
/** Number of blocks at the start that are fixed. */
export const tetap = (s: Pick<PolaState, 'inti'>) => (s.inti === 'bebas' ? 0 : panjang(s.inti) - kosong(s.inti));
export const harap = (s: PolaState, i: number) => (s.inti === 'bebas' ? null : unsur(s.mode, s.ragam)[lanjut(s.inti, i)]);
/** Core that the lens shows: the chosen one, or the one found in the child's own row. */
export const intiTampak = (s: PolaState): { p: number; huruf: string } | null => (s.inti === 'bebas' ? cariInti(s.isi, sama) : { p: s.inti.length, huruf: s.inti });
export function aturPola(p: Partial<Pick<PolaState, 'mode' | 'inti' | 'ragam'>>) {
  const s = { ...polaStore.get(), ...p };
  polaStore.set({ ...p, isi: deret(s.mode, s.inti, s.ragam), pilih: null, main: false, ke: -1 });
  tap();
}
export function ketukRak3(i: number) {
  const s = polaStore.get();
  angkat();
  polaStore.set({ pilih: s.pilih === i ? null : i });
  if (s.pilih !== i) sayText(sebut(s.mode, pilihan(s.mode, s.ragam)[i]));
}
export const bacaPola = (s: PolaState) => s.isi.filter((x): x is Blok => !!x).map((x) => sebut(s.mode, x)).join(', ');
/** Lays tray block `k` on place `i`. Returns false when it does not go on with the pattern. */
export function pasang3(k: number, i: number): boolean {
  const s = polaStore.get();
  if (i < tetap(s)) return false;
  const blok = pilihan(s.mode, s.ragam)[k];
  const h = harap(s, i);
  if (h && !sama(h, blok)) {
    balik();
    polaStore.set({ pilih: null });
    const t = `Belum cocok. Lihat lagi pola dari awal: ${s.isi.slice(0, s.inti.length).map((x) => sebut(s.mode, x!)).join(', ')}.`;
    notify(t);
    sayText(t);
    return false;
  }
  const isi = s.isi.slice();
  isi[i] = blok;
  polaStore.set({ isi, pilih: null, main: false, ke: -1 });
  nada(k);
  const baru = polaStore.get();
  if (h && isi.every(Boolean)) {
    window.setTimeout(lonceng, 350);
    notify('Polanya berlanjut sampai ujung jalur!');
    sayText(`Polanya: ${bacaPola(baru)}.`);
  } else sayText(sebut(s.mode, blok));
  return true;
}
export function ketukTempat3(i: number) {
  const s = polaStore.get();
  if (i < tetap(s)) return;
  if (s.pilih !== null) return void pasang3(s.pilih, i);
  if (s.isi[i]) return cabut3(i);
  notify('Ketuk dulu satu balok di nampan.');
}
export function cabut3(i: number) {
  const s = polaStore.get();
  if (i < tetap(s)) return;
  const isi = s.isi.slice();
  isi[i] = null;
  polaStore.set({ isi, main: false, ke: -1 });
  balik();
}
export const putar3 = () => {
  const s = polaStore.get();
  if (s.main) return polaStore.set({ main: false, ke: -1 });
  if (!s.isi.some(Boolean)) return notify('Isi jalurnya dulu dengan balok.');
  stopSpeech();
  polaStore.set({ main: true, ke: -1, pilih: null });
};

/* --- Modul 4: movements and sounds ------------------------------------------- */
interface GerakState { ketuk: Array<Aksi | null>; inti: PolaId; ragam: number; tempo: Tempo; kursor: number | null; main: boolean; contoh: { aksi: Aksi; no: number } | null }
const SET: Aksi[][] = [['tepuk', 'hentak', 'angkat'], ['drum', 'lonceng', 'tepuk'], ['lompat', 'tepuk', 'drum'], ['angkat', 'hentak', 'lonceng'], ['hentak', 'drum', 'lompat'], ['lonceng', 'lompat', 'angkat']];
const irama = (inti: PolaId, ragam: number): Array<Aksi | null> => Array.from({ length: 8 }, (_, i) => (inti !== 'bebas' && i < 6 ? SET[ragam % SET.length][lanjut(inti, i)] : null));
const GERAK0: GerakState = { ketuk: irama('AB', 0), inti: 'AB', ragam: 0, tempo: 'lambat', kursor: 6, main: false, contoh: null };
export const gerakStore = createStore<GerakState>(GERAK0, 'posisipola3d_gerak_v1', (s) => ({ ketuk: s.ketuk, inti: s.inti, ragam: s.ragam, tempo: s.tempo, kursor: s.kursor }));
export const useGerak = gerakStore.use;
const berikut = (k: Array<Aksi | null>) => {
  const i = k.indexOf(null);
  return i < 0 ? null : i;
};
export function aturIrama(p: Partial<Pick<GerakState, 'inti' | 'ragam'>>) {
  const s = { ...gerakStore.get(), ...p };
  const ketuk = irama(s.inti, s.ragam);
  gerakStore.set({ ...p, ketuk, kursor: berikut(ketuk), main: false, contoh: null });
  tap();
}
export function pilihAksi(a: Aksi) {
  const s = gerakStore.get();
  if (s.main) return;
  const i = s.kursor;
  const contoh = { aksi: a, no: (s.contoh?.no ?? 0) + 1 };
  if (i === null) {
    gerakStore.set({ contoh });
    notify('Semua kotak sudah terisi. Ketuk satu kotak untuk menggantinya.');
    return;
  }
  const ketuk = s.ketuk.slice();
  ketuk[i] = a;
  gerakStore.set({ ketuk, kursor: berikut(ketuk), contoh });
}
export function ketukPad(i: number) {
  const s = gerakStore.get();
  if (s.main) return;
  tap();
  if (s.kursor === i && s.ketuk[i]) {
    const ketuk = s.ketuk.slice();
    ketuk[i] = null;
    gerakStore.set({ ketuk });
  } else gerakStore.set({ kursor: i, contoh: s.ketuk[i] ? { aksi: s.ketuk[i]!, no: (s.contoh?.no ?? 0) + 1 } : s.contoh });
}
export function putar4() {
  const s = gerakStore.get();
  if (!s.main && !s.ketuk.some(Boolean)) return notify('Isi dulu kotak ketukannya.');
  stopSpeech();
  gerakStore.set({ main: !s.main, contoh: null });
}
export const intiIrama = (s: GerakState) => cariInti(s.ketuk);
export const bunyikan = (a: Aksi, d = 0) => BUNYI[a](d);
export const bacaIrama = (s: GerakState) => s.ketuk.filter((x): x is Aksi => !!x).map((x) => AKSI[x].nama.toLowerCase()).join(', ');

/* --- all --------------------------------------------------------------------- */
export function resetMeja() {
  stopSpeech();
  const m = getUi().activeModule;
  if (m === 'arah') arahStore.set({ ...ARAH0, taruh: {}, fokus: null, sorot: arahStore.get().sorot, label: arahStore.get().label, acuan: arahStore.get().acuan });
  else if (m === 'relatif') {
    const t = getUi().sub.relatif as TempatId;
    relStore.set((s) => ({ taruh: { ...s.taruh, [t]: REL0.taruh[t] }, pin: { ...s.pin, [t]: 'bola' }, pilih: null }));
  } else if (m === 'pola') aturPola({});
  else aturIrama({});
  balik();
}
/** Leaving an activity: nothing keeps playing or stays in the hand. */
export function tinggalkan() {
  stopSpeech();
  arahStore.set({ pilih: null });
  relStore.set({ pilih: null });
  polaStore.set({ main: false, ke: -1, pilih: null });
  gerakStore.set({ main: false, contoh: null });
}
export { INTI, SEMUA_AKSI };
