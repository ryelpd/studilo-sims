import { createStore } from './createStore';
import { notify, registerReset } from './uiStore';
import { BENDA, SATUAN, acak, hasil, kalimat, numberWord, periksa, sambut, spokenOf, tempel, ukur, urut, type Arah, type BendaId, type SatuanId, type Urutan } from '../math/ukur';
import { sayNext, sayText } from '../math/speech';
import { klik, lonceng, pop } from '../math/sfx';

/* State and actions of the four modules. Everything is narrated; nothing is ever marked wrong. */

export const arahStore = createStore<{ arah: Arah }>({ arah: 'mendatar' });
export function setArah(arah: Arah) {
  if (arahStore.get().arah === arah) return;
  arahStore.set({ arah });
  sayText(arah === 'mendatar' ? 'Mendatar. Panjang dan pendek.' : 'Tegak. Tinggi dan rendah.');
}
export const balikArah = () => setArah(arahStore.get().arah === 'mendatar' ? 'tegak' : 'mendatar');

let timers: number[] = [];
const stop = () => {
  timers.forEach((t) => clearTimeout(t));
  timers = [];
};
const later = (ms: number, fn: () => void) => timers.push(window.setTimeout(fn, ms));

/* ---------------------------------------------------- Modul 1 Banding */
export type Sisi = 'a' | 'b';
export interface BandingState {
  a: BendaId;
  b: BendaId;
  /** distance of each start from the Garis Awal, in clips */
  pa: number;
  pb: number;
  /** the place the next picked object goes to */
  aktif: Sisi;
}
// the shorter crayon sticks out further on purpose: that is why the start line matters
export const banding = createStore<BandingState>({ a: 'sendok', b: 'krayon', pa: 0.5, pb: 4.2, aktif: 'a' });
export const sejajar = (s: BandingState) => s.pa === 0 && s.pb === 0;
export const batas = (id: BendaId): [number, number] => [-0.55, 9.7 - BENDA[id].len];
const sayBanding = () => {
  const s = banding.get();
  lonceng();
  sayText(kalimat(s.a, s.b, arahStore.get().arah));
};
export function geser(side: Sisi, by: number) {
  const s = banding.get();
  const key = side === 'a' ? 'pa' : 'pb';
  const [lo, hi] = batas(s[side]);
  let v = Math.max(lo, Math.min(hi, s[key] + by));
  if (Math.abs(v) < 0.22) v = 0;
  banding.set({ [key]: v, aktif: side });
  if (v === 0) klik();
  if (sejajar(banding.get())) sayBanding();
}
export function sejajarkan() {
  klik();
  banding.set({ pa: 0, pb: 0 });
  sayBanding();
}
export function acakPosisi() {
  const s = banding.get();
  const far = (id: BendaId) => {
    const [, hi] = batas(id);
    return Math.max(0.5, Math.random() * hi);
  };
  pop();
  banding.set({ pa: far(s.a), pb: far(s.b) });
}
export function pilihBanding(id: BendaId) {
  const s = banding.get();
  sayText(BENDA[id].name);
  if (s.a === id || s.b === id) return banding.set({ aktif: s.a === id ? 'a' : 'b' });
  pop();
  const off = Math.max(0.5, Math.random() * batas(id)[1]);
  banding.set(s.aktif === 'a' ? { a: id, pa: off, aktif: 'b' } : { b: id, pb: off, aktif: 'a' });
}
export const ketukBanding = (side: Sisi) => {
  banding.set({ aktif: side });
  sayText(BENDA[banding.get()[side]].name);
};
registerReset('banding', () => banding.reset());

/* --------------------------------------------------- Modul 2 Urutkan */
export interface UrutkanState {
  k: 3 | 4 | 5;
  dir: Urutan;
  items: BendaId[];
  pilih: BendaId | null;
  tangga: boolean;
}
export const urutkan = createStore<UrutkanState>({ k: 4, dir: 'naik', items: ['pensil', 'penghapus', 'sikat_gigi', 'spidol'], pilih: null, tangga: false });
export const ujung = (dir: Urutan, arah: Arah) => {
  const [lo, hi] = arah === 'tegak' ? ['terendah', 'tertinggi'] : ['terpendek', 'terpanjang'];
  return dir === 'naik' ? [lo, hi] : [hi, lo];
};
export function bendaBaru(k = urutkan.get().k) {
  pop();
  urutkan.set({ k, items: acak(k), pilih: null, tangga: false });
}
export function setDir(dir: Urutan) {
  urutkan.set({ dir, tangga: false });
  const [p, q] = ujung(dir, arahStore.get().arah);
  sayText(`Dari ${p} ke ${q}`);
}
export function pindahKe(id: BendaId, to: number) {
  const items = urutkan.get().items.filter((x) => x !== id);
  items.splice(Math.max(0, Math.min(items.length, to)), 0, id);
  klik();
  urutkan.set({ items, pilih: null, tangga: false });
}
/** Tap one object, then another: they change places. */
export function ketukUrut(id: BendaId) {
  const { pilih, items } = urutkan.get();
  sayText(BENDA[id].name);
  if (!pilih || pilih === id) return urutkan.set({ pilih: pilih === id ? null : id });
  klik();
  urutkan.set({ items: items.map((x) => (x === id ? pilih : x === pilih ? id : x)), pilih: null, tangga: false });
}
export function cekTangga() {
  const { items, dir, tangga } = urutkan.get();
  urutkan.set({ tangga: !tangga, pilih: null });
  if (tangga) return;
  lonceng();
  sayText(urut(items, dir) ? `Tangganya rapi, ${dir === 'naik' ? 'makin naik' : 'makin turun'}. ${items.map((i) => BENDA[i].name).join(', ')}.` : 'Tangganya belum rapi. Coba tukar bendanya.');
}
registerReset('urutkan', () => urutkan.reset());

/* ------------------------------------------------------ Modul 3 Ukur */
export interface UkurState {
  mode: 'magnet' | 'celah';
  benda: BendaId;
  satuan: SatuanId;
  /** left ends of the placed units, in clips from the Garis Awal */
  xs: number[];
}
export const ukurS = createStore<UkurState>({ mode: 'magnet', benda: 'buku_tulis', satuan: 'klip', xs: [] });
export const masalah = (s: UkurState) => (s.mode === 'celah' ? periksa(s.xs, SATUAN[s.satuan].len) : []);
/** All units end to end and the whole object covered. */
export const selesai = (s: UkurState) => s.xs.length === ukur(s.benda, s.satuan).need && !masalah(s).length;
const MAXX = 10.2;

export function setMode(mode: UkurState['mode']) {
  ukurS.set({ mode, xs: [] });
  sayText(mode === 'magnet' ? 'Magnet rapi' : 'Detektor celah. Taruh satuannya sendiri.');
}
export function setTarget(benda: BendaId) {
  stop();
  ukurS.set({ benda, xs: [] });
  tebak.set({ benda, n: 0, n1: 0, n2: 0, jalan: false });
  sayText(BENDA[benda].name);
}
export function setSatuan(satuan: SatuanId) {
  ukurS.set({ satuan, xs: [] });
  sayText(SATUAN[satuan].name);
}
function kabari(before: number) {
  const s = ukurS.get();
  const m = masalah(s);
  if (m.length) {
    sayText(m[0].kind === 'celah' ? 'Yuk rapatkan ujungnya agar tidak ada celah!' : 'Satuannya bertumpuk. Yuk geser sampai ujungnya bertemu.');
    return;
  }
  if (s.xs.length > before) sayText(numberWord(s.xs.length));
  if (selesai(s)) {
    lonceng();
    sayNext(spokenOf(hasil(s.benda, s.satuan)), true);
  }
}
/** Add a unit: at the next place, or in free mode where it was dropped. */
export function tambah(x?: number) {
  const s = ukurS.get();
  const len = SATUAN[s.satuan].len;
  const { need } = ukur(s.benda, s.satuan);
  if (s.xs.length >= need) {
    notify('Sudah sampai ujung!');
    return sayText('Sudah sampai ujung!');
  }
  let at = s.xs.length * len;
  if (s.mode === 'celah') {
    const end = Math.max(0, ...s.xs.map((v) => v + len));
    // tapping leaves a little gap, so there is something to tidy up
    at = x === undefined ? (s.xs.length ? end + 0.3 : 0) : tempel(x, s.xs, len);
    at = Math.max(-0.3, Math.min(MAXX - len, at));
  }
  klik();
  ukurS.set({ xs: [...s.xs, at] });
  kabari(s.xs.length);
}
export function geserSatuan(i: number, by: number) {
  const s = ukurS.get();
  const len = SATUAN[s.satuan].len;
  const rest = s.xs.filter((_, k) => k !== i);
  const v = Math.max(-0.3, Math.min(MAXX - len, tempel(s.xs[i] + by, rest, len)));
  klik();
  ukurS.set({ xs: s.xs.map((x, k) => (k === i ? v : x)) });
  kabari(s.xs.length);
}
export function angkat(i?: number) {
  const s = ukurS.get();
  if (!s.xs.length) return;
  pop();
  ukurS.set({ xs: s.mode === 'magnet' || i === undefined ? s.xs.slice(0, -1) : s.xs.filter((_, k) => k !== i) });
  sayText(numberWord(s.xs.length - 1));
}
export function rapatkan() {
  const s = ukurS.get();
  const len = SATUAN[s.satuan].len;
  const order = s.xs.map((x, i) => [x, i]).sort((p, q) => p[0] - q[0]);
  const xs = [...s.xs];
  order.forEach(([, i], k) => (xs[i] = k * len));
  klik();
  ukurS.set({ xs });
  sayText('Sekarang rapat dari ujung ke ujung.');
  if (selesai(ukurS.get())) sayNext(spokenOf(hasil(s.benda, s.satuan)), true);
}
registerReset('ukur', () => ukurS.set({ xs: [] }));

/* ---------------------------------------------- Modul 4 Tebak & Beda */
export interface TebakState {
  tab: 'tebak' | 'beda';
  benda: BendaId;
  satuan: SatuanId;
  tebakan: number;
  /** units laid so far (4A) and on the two rails (4B) */
  n: number;
  dua: [SatuanId, SatuanId];
  n1: number;
  n2: number;
  jalan: boolean;
}
export const TEBAK_MAX = 12;
export const tebak = createStore<TebakState>({ tab: 'tebak', benda: 'penggaris', satuan: 'klip', tebakan: 5, n: 0, dua: ['klip', 'stik'], n1: 0, n2: 0, jalan: false });
const kosong = { n: 0, n1: 0, n2: 0, jalan: false };
export const terukur = (s: TebakState) => (s.tab === 'tebak' ? s.n === ukur(s.benda, s.satuan).need : s.n1 === ukur(s.benda, s.dua[0]).need && s.n2 === ukur(s.benda, s.dua[1]).need);
export const isiHasil = (b: BendaId, s: SatuanId) => {
  const m = ukur(b, s);
  return m.exact ? `${m.full}` : `${m.full} lebih`;
};
export function setTebakTab(tab: TebakState['tab']) {
  stop();
  tebak.set({ tab, ...kosong });
  sayText(tab === 'tebak' ? 'Tebak dulu, baru ukur' : 'Satu benda, dua satuan');
}
export function setTebakan(v: number) {
  const t = Math.max(1, Math.min(TEBAK_MAX, Math.round(v)));
  if (t === tebak.get().tebakan || tebak.get().jalan) return;
  tebak.set({ tebakan: t, ...kosong }); // a new guess asks for a new measurement
  sayText(numberWord(t));
}
export function pilihSatuanTebak(id: SatuanId) {
  const s = tebak.get();
  stop();
  sayText(SATUAN[id].name);
  if (s.tab === 'tebak') return tebak.set({ satuan: id, ...kosong });
  if (s.dua.includes(id)) return;
  // the longer-chosen unit leaves; the smaller one always lies on the upper rail
  const dua = [s.dua[1], id].sort((p, q) => SATUAN[p].len - SATUAN[q].len) as [SatuanId, SatuanId];
  tebak.set({ dua, ...kosong });
}
export function ayoUkur() {
  const s = tebak.get();
  stop();
  if (terukur(s) || s.jalan) return tebak.set(kosong);
  tebak.set({ ...kosong, jalan: true });
  let t = 250;
  const susun = (key: 'n' | 'n1' | 'n2', sat: SatuanId, step: number) => {
    const { need } = ukur(s.benda, sat);
    for (let i = 1; i <= need; i++) {
      later(t, () => {
        klik();
        tebak.set({ [key]: i });
        sayText(numberWord(i));
      });
      t += step;
    }
  };
  if (s.tab === 'tebak') {
    susun('n', s.satuan, 700);
    later(t + 100, () => {
      tebak.set({ jalan: false });
      lonceng();
      sayText(spokenOf(`Tebakanmu ${tebak.get().tebakan}, hasil ukurnya ${isiHasil(s.benda, s.satuan)}. ${sambut(tebak.get().tebakan, s.benda, s.satuan)}`));
    });
    return;
  }
  susun('n1', s.dua[0], 600);
  t += 500;
  susun('n2', s.dua[1], 600);
  later(t + 100, () => {
    tebak.set({ jalan: false });
    lonceng();
    sayText(spokenOf(`${isiHasil(s.benda, s.dua[0])} ${SATUAN[s.dua[0]].name}, tetapi ${isiHasil(s.benda, s.dua[1])} ${SATUAN[s.dua[1]].name}. ${BEDA}`));
  });
}
export const BEDA = 'Makin kecil satuannya, makin banyak jumlahnya.';
registerReset('tebak', () => {
  stop();
  const { tab } = tebak.get();
  tebak.reset();
  tebak.set({ tab });
});
