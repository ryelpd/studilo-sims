import { createStore } from './createStore';
import { getUi, notify, setPandang, setUi, useUi } from './uiStore';
import * as A from '../math/luas';
import * as V from '../math/volume';
import { sayText } from '../math/speech';
import { ketuk, lonceng, pop, tap } from '../math/sfx';

/* State of the four modules. Scenes animate towards it; for pouring, `n` is what was asked
   for and `tiba` what has arrived in the vessel, so numbers never run ahead of the water. */

let timers: number[] = [];
const later = (ms: number, fn: () => void) => timers.push(window.setTimeout(fn, ms));
function berhenti() {
  timers.forEach((t) => clearTimeout(t));
  timers = [];
}
const selesai = (text: string) => {
  lonceng();
  sayText(text);
};

/* ------------------------------------------------- Modul 1: tiles on a surface */
export type UbinM1 = (typeof A.UBIN_M1)[number];
export interface UbinState {
  perm: A.PermukaanId;
  unit: UbinM1;
  /** covered slots, in the order they were laid */
  isi: number[];
  /** finished measurements per surface */
  catatan: Partial<Record<A.PermukaanId, Partial<Record<UbinM1, number>>>>;
  /** comparison: unit and number of tiles on each copy */
  dua: [UbinM1, UbinM1];
  isiDua: [number, number];
}
export const ubin = createStore<UbinState>({ perm: 'buku', unit: 'origami', isi: [], catatan: {}, dua: ['origami', 'kartu'], isiDua: [0, 0] });
const permKini = () => A.PERMUKAAN[ubin.get().perm];
export const perluUbin = (perm: A.PermukaanId, u: A.UbinId) => A.banyakUbin(A.PERMUKAAN[perm].k, A.PERMUKAAN[perm].b, u);

export function setPermukaan(perm: A.PermukaanId) {
  berhenti();
  pop();
  ubin.set({ perm, isi: [], isiDua: [0, 0] });
}
export function setUnit(unit: UbinM1) {
  berhenti();
  pop();
  ubin.set({ unit, isi: [] });
}
export function pasang(i: number) {
  const s = ubin.get();
  if (i < 0 || s.isi.includes(i)) return;
  tap();
  const isi = [...s.isi, i];
  ubin.set({ isi });
  const n = perluUbin(s.perm, s.unit);
  if (isi.length < n) return;
  ubin.set({ catatan: { ...s.catatan, [s.perm]: { ...s.catatan[s.perm], [s.unit]: n } } });
  selesai(`${permKini().nama} tertutup rapat. Luasnya ${n} ${A.UBIN[s.unit].satuan} ${s.unit === 'kartu' ? 'pos' : s.unit === 'origami' ? 'origami' : 'segitiga'}.`);
}
export function ketukSlot(i: number) {
  const s = ubin.get();
  if (!s.isi.includes(i)) return pasang(i);
  tap();
  ubin.set({ isi: s.isi.filter((x) => x !== i) });
}
const kosong = () => {
  const s = ubin.get();
  return Array.from({ length: perluUbin(s.perm, s.unit) }, (_, i) => i).filter((i) => !s.isi.includes(i));
};
export const satuUbin = () => pasang(kosong()[0] ?? -1);
export function tutupSemua() {
  berhenti();
  kosong().forEach((i, k) => later(k * 90, () => pasang(i)));
}
export function setDua(sisi: 0 | 1, u: UbinM1) {
  berhenti();
  pop();
  const { dua } = ubin.get();
  const next: [UbinM1, UbinM1] = sisi === 0 ? [u, dua[1] === u ? dua[0] : dua[1]] : [dua[0] === u ? dua[1] : dua[0], u];
  ubin.set({ dua: next, isiDua: [0, 0] });
}
export function tutupDua() {
  berhenti();
  const s = ubin.get();
  const n = s.dua.map((u) => perluUbin(s.perm, u));
  const T = 2600;
  n.forEach((m, sisi) => {
    for (let i = 1; i <= m; i++)
      later((i / m) * T, () => {
        tap();
        const isiDua = [...ubin.get().isiDua] as [number, number];
        isiDua[sisi] = Math.max(isiDua[sisi], i);
        ubin.set({ isiDua });
      });
  });
  later(T + 500, () => {
    const cat = Object.fromEntries(s.dua.map((u, i) => [u, n[i]]));
    ubin.set({ catatan: { ...s.catatan, [s.perm]: { ...s.catatan[s.perm], ...cat } } });
    selesai(`Permukaannya sama, tetapi ${n[0]} ${A.UBIN[s.dua[0]].nama} dan ${n[1]} ${A.UBIN[s.dua[1]].nama}. Supaya hasilnya sama, kita perlu satuan baku.`);
  });
}

/* ------------------------------------------------- Modul 2: 1 cm² paper */
export type Sorot = 'luas' | 'keliling';
export interface PetakState {
  cells: A.Sel[];
  sorot: Sorot;
  alam: A.AlamId;
  warna: A.Sel[];
  besar: A.BesarId;
  isiBesar: number[];
}
export const petak = createStore<PetakState>({ cells: A.CONTOH.panjang.sel, sorot: 'luas', alam: 'daun', warna: [], besar: 'kelas', isiBesar: [] });
export function setSorot(sorot: Sorot) {
  pop();
  petak.set({ sorot });
  const s = petak.get();
  if (getUi().sub.petak !== 'datar') return sayText(sorot === 'luas' ? 'Luas adalah isi di dalam garis tepi.' : 'Keliling adalah panjang garis tepinya.');
  if (s.cells.length) sayText(sorot === 'luas' ? `Luas, isi di dalamnya: ${s.cells.length} cm²` : `Keliling, panjang garis tepinya: ${A.keliling(s.cells)} sentimeter`);
}
export function setContoh(id: A.ContohId) {
  pop();
  petak.set({ cells: A.CONTOH[id].sel });
}
export const hapusGambar = () => petak.set({ cells: [] });
/** One tap turns a square on or off; dragging adds a whole rectangle. */
export function gambar(x0: number, y0: number, x1: number, y1: number) {
  const { cells } = petak.get();
  tap();
  if (x0 === x1 && y0 === y1) {
    const c = A.sel(x0, y0);
    return petak.set({ cells: cells.includes(c) ? cells.filter((q) => q !== c) : [...cells, c] });
  }
  const baru = A.persegi(Math.min(x0, x1), Math.min(y0, y1), Math.abs(x1 - x0) + 1, Math.abs(y1 - y0) + 1);
  petak.set({ cells: [...new Set([...cells, ...baru])] });
}
export function setAlam(alam: A.AlamId) {
  berhenti();
  pop();
  petak.set({ alam, warna: [] });
}
export function warnai(c: A.Sel, toggle = true) {
  const s = petak.get();
  const a = A.ALAM[s.alam];
  const cell = a.cells.find(([x, y]) => A.sel(x, y) === c);
  if (!cell) return;
  if (A.isiPetak(cell[2]) === 'sedikit') return notify('Isinya sedikit sekali, tidak perlu dihitung.');
  if (s.warna.includes(c)) {
    if (toggle) petak.set({ warna: s.warna.filter((q) => q !== c) });
    return;
  }
  tap();
  const warna = [...s.warna, c];
  petak.set({ warna });
  if (warna.length < A.petakAlam(a).length) return;
  const h = A.hitungPetak(a);
  selesai(`${h.penuh} petak penuh dan ${h.setengah} setengah petak. Luas ${A.ALAM_NAMA[s.alam].toLowerCase()} kira-kira ${A.tulis(h.luas)} cm².`);
}
export function warnaiSemua() {
  berhenti();
  A.petakAlam(A.ALAM[petak.get().alam]).filter((c) => !petak.get().warna.includes(c)).forEach((c, i) => later(i * 80, () => warnai(c, false)));
}
export function setBesar(besar: A.BesarId) {
  berhenti();
  pop();
  petak.set({ besar, isiBesar: [] });
}
export function ketukBesar(i: number, toggle = true) {
  const s = petak.get();
  if (i < 0) return;
  if (s.isiBesar.includes(i)) {
    if (toggle) petak.set({ isiBesar: s.isiBesar.filter((x) => x !== i) });
    return;
  }
  tap();
  const isiBesar = [...s.isiBesar, i];
  petak.set({ isiBesar });
  const b = A.BESAR[s.besar];
  if (isiBesar.length === b.k * b.b) selesai(`Luas ${b.nama.toLowerCase()} ${b.k * b.b} m².`);
}
const kosongBesar = () => {
  const s = petak.get();
  const b = A.BESAR[s.besar];
  return Array.from({ length: b.k * b.b }, (_, i) => i).filter((i) => !s.isiBesar.includes(i));
};
export function satuBaris() {
  berhenti();
  const { k } = A.BESAR[petak.get().besar];
  const q = kosongBesar();
  q.filter((i) => Math.floor(i / k) === Math.floor(q[0] / k)).forEach((i, n) => later(n * 60, () => ketukBesar(i, false)));
}
export function tutupBesar() {
  berhenti();
  kosongBesar().forEach((i, n) => later(n * 45, () => ketukBesar(i, false)));
}

/* ------------------------------------------------- Modul 3: pouring, unit cubes */
export interface TuangState {
  target: V.TargetId;
  takar: V.TakarId;
  n: number;
  tiba: number;
  catatan: Partial<Record<V.TargetId, Partial<Record<V.TakarId, number>>>>;
  kotak: V.Kotak;
  kubus: number;
}
export const tuang = createStore<TuangState>({ target: 'teko', takar: 'cangkir', n: 0, tiba: 0, catatan: {}, kotak: { p: 4, l: 3, t: 2 }, kubus: 0 });
export function setTarget(target: V.TargetId) {
  pop();
  tuang.set({ target, n: 0, tiba: 0 });
}
export function setTakar(takar: V.TakarId) {
  if (takar === tuang.get().takar) return;
  pop();
  tuang.set({ takar, n: 0, tiba: 0 });
}
export function tuangLagi(semua = false) {
  const s = tuang.get();
  const perlu = V.perluTakar(s.target, s.takar);
  if (s.n >= perlu) return notify(`${V.TARGET[s.target].nama} sudah penuh.`);
  tuang.set({ n: semua ? perlu : s.n + 1 });
}
/** One measure has arrived in the vessel. */
export function sampaiTakar() {
  const s = tuang.get();
  const tiba = Math.min(s.n, s.tiba + 1);
  tuang.set({ tiba });
  if (tiba < V.perluTakar(s.target, s.takar)) return;
  tuang.set({ catatan: { ...s.catatan, [s.target]: { ...s.catatan[s.target], [s.takar]: tiba } } });
  selesai(`${V.TARGET[s.target].nama} penuh. Isinya ${tiba} ${V.TAKAR[s.takar].nama.toLowerCase()}.`);
}
export function setKotak(k: V.Kotak) {
  berhenti();
  pop();
  tuang.set({ kotak: { p: k.p, l: k.l, t: k.t }, kubus: 0 });
}
export function ubahKotak(sisi: keyof V.Kotak, d: number) {
  const { kotak } = tuang.get();
  const [a, b] = V.BATAS[sisi];
  setKotak({ ...kotak, [sisi]: Math.max(a, Math.min(b, kotak[sisi] + d)) });
}
export function tambahKubus(n = 1) {
  const s = tuang.get();
  const max = V.isiKotak(s.kotak);
  if (s.kubus >= max) return notify('Kotaknya sudah penuh.');
  ketuk();
  const kubus = Math.min(max, s.kubus + n);
  tuang.set({ kubus });
  if (kubus < max) return;
  const { p, l, t } = s.kotak;
  later(500, () => selesai(`Kotak penuh. ${t} lapis, tiap lapis ${p * l} kubus. Volumenya ${max} kubus satuan.`));
}
/** Complete the layer that has been started, or lay a whole new one. */
export function tambahLapis() {
  const s = tuang.get();
  tambahKubus(V.perLapis(s.kotak) - V.lapis(s.kotak, s.kubus).sisa);
}
export function isiKubus() {
  berhenti();
  const s = tuang.get();
  const sisa = s.kotak.t - V.lapis(s.kotak, s.kubus).penuh;
  if (!sisa) return notify('Kotaknya sudah penuh.');
  for (let i = 0; i < sisa; i++) later(i * 550, tambahLapis);
}
export const ambilKubus = () => tuang.set((s) => ({ kubus: Math.max(0, s.kubus - 1) }));

/* ------------------------------------------------- Modul 4: mL and L */
export interface UkurState {
  /** everything poured into the measuring glass, and how many of them have arrived */
  tuangan: V.SumberId[];
  tiba: number;
  /** glass that holds the 500 mL, the one it is being poured into, and the ones already used */
  di: V.BentukId;
  ke: V.BentukId | null;
  pernah: V.BentukId[];
}
export const ukur = createStore<UkurState>({ tuangan: [], tiba: 0, di: 'tinggi', ke: null, pernah: ['tinggi'] });
export const mlDari = (x: V.SumberId[]) => x.reduce((a, s) => a + V.SUMBER[s].ml, 0);
export function tuangSumber(id: V.SumberId): boolean {
  const { tuangan } = ukur.get();
  const ada = mlDari(tuangan);
  if (ada + V.SUMBER[id].ml > V.LITER) {
    notify(ada === V.LITER ? 'Gelas ukur sudah penuh: 1.000 mL = 1 L.' : `Tidak muat. Ruang kosongnya tinggal ${V.LITER - ada} mL.`);
    return false;
  }
  if (getUi().pandang === 'skala') setPandang('iso');
  ukur.set({ tuangan: [...tuangan, id] });
  return true;
}
/** Fill the empty glass to 1 L with one kind of container. */
export function satuLiter(id: V.SumberId) {
  ukur.set({ tuangan: [], tiba: 0 });
  for (let i = 0; i < V.LITER / V.SUMBER[id].ml; i++) tuangSumber(id);
}
export function sampaiSumber() {
  const s = ukur.get();
  const tiba = Math.min(s.tuangan.length, s.tiba + 1);
  ukur.set({ tiba });
  if (tiba < s.tuangan.length) return;
  const ml = mlDari(s.tuangan);
  if (ml === V.LITER) selesai('Tepat di garis 1.000 mL. 1.000 mL sama dengan 1 L.');
  else sayText(`${ml} mL`);
}
export const kosongkan = () => {
  pop();
  ukur.set({ tuangan: [], tiba: 0 });
};
export function pindah(ke: V.BentukId) {
  const s = ukur.get();
  if (s.ke || s.di === ke) return;
  if (getUi().pandang === 'skala') setPandang('iso');
  ukur.set({ ke });
}
export const pindahBerikut = () => pindah(V.BENTUKS[(V.BENTUKS.indexOf(ukur.get().di) + 1) % 3]);
export function sampaiBentuk() {
  const s = ukur.get();
  if (!s.ke) return;
  ukur.set({ di: s.ke, ke: null, pernah: [...new Set([...s.pernah, s.ke])] });
  selesai(`Tinggi airnya sekarang ${V.BENTUK[s.ke].cm} sentimeter, tetapi volumenya tetap 500 mL.`);
}

/* ------------------------------------------------- estimates and results */
const kira = createStore<{ nilai: Record<string, number> }>({ nilai: {} });
export interface Konteks {
  key: string;
  /** "Berapa … ?" */
  tanya: string;
  satuan: string;
  max: number;
  step: number;
  /** measured so far, and whether the measurement is complete */
  kini: number;
  tuntas: boolean;
}
/** What is being measured now; null where there is nothing to estimate. */
export function konteks(): Konteks | null {
  const { activeModule: m, sub } = getUi();
  if (m === 'ubin' && sub.ubin === 'ukur') {
    const s = ubin.get();
    const n = perluUbin(s.perm, s.unit);
    return { key: `${s.perm}-${s.unit}`, tanya: `Berapa ${A.UBIN[s.unit].nama.toLowerCase()} untuk menutup ${A.PERMUKAAN[s.perm].nama.toLowerCase()}?`, satuan: A.UBIN[s.unit].satuan, max: n > 32 ? 80 : 40, step: 1, kini: s.isi.length, tuntas: s.isi.length === n };
  }
  if (m === 'petak' && sub.petak === 'alam') {
    const s = petak.get();
    const a = A.ALAM[s.alam];
    return { key: s.alam, tanya: `Berapa cm² luas ${A.ALAM_NAMA[s.alam].toLowerCase()}?`, satuan: 'cm²', max: 40, step: 1, kini: A.hitungPetak(a, s.warna).luas, tuntas: s.warna.length === A.petakAlam(a).length };
  }
  if (m === 'petak' && sub.petak === 'besar') {
    const s = petak.get();
    const b = A.BESAR[s.besar];
    return { key: s.besar, tanya: `Berapa m² luas ${b.nama.toLowerCase()}?`, satuan: 'm²', max: 100, step: 1, kini: s.isiBesar.length, tuntas: s.isiBesar.length === b.k * b.b };
  }
  if (m === 'tuang' && sub.tuang === 'takar') {
    const s = tuang.get();
    const n = V.perluTakar(s.target, s.takar);
    return { key: `${s.target}-${s.takar}`, tanya: `Berapa ${V.TAKAR[s.takar].nama.toLowerCase()} untuk mengisi penuh ${V.TARGET[s.target].nama.toLowerCase()}?`, satuan: V.TAKAR[s.takar].pendek, max: n > 20 ? 60 : 24, step: 1, kini: s.tiba, tuntas: s.tiba === n };
  }
  if (m === 'tuang') {
    const s = tuang.get();
    const { p, l, t } = s.kotak;
    const n = V.isiKotak(s.kotak);
    return { key: `kubus-${p}${l}${t}`, tanya: 'Berapa kubus satuan untuk memenuhi kotak ini?', satuan: 'kubus', max: 100, step: 1, kini: s.kubus, tuntas: s.kubus === n };
  }
  if (m === 'ukur' && sub.ukur === 'gelas') {
    const s = ukur.get();
    const t = s.tuangan.slice(0, s.tiba);
    return { key: `ukur-${s.tuangan.join()}`, tanya: 'Berapa mL air di dalam gelas ukur?', satuan: 'mL', max: 1000, step: 50, kini: mlDari(t), tuntas: t.length > 0 && t.length === s.tuangan.length };
  }
  return null;
}
export function useKonteks(): { k: Konteks | null; nilai: number | undefined } {
  // subscribe to everything a context is made of
  useUi((s) => s.activeModule);
  useUi((s) => s.sub);
  ubin.use((s) => s);
  petak.use((s) => s);
  tuang.use((s) => s);
  ukur.use((s) => s);
  const k = konteks();
  const nilai = kira.use((s) => (k ? s.nilai[k.key] : undefined));
  return { k, nilai };
}
export const setKira = (key: string, v: number) => kira.set((s) => ({ nilai: { ...s.nilai, [key]: v } }));
export const getKira = (key: string) => kira.get().nilai[key];

export function toggleEstimasi() {
  const estimasi = !getUi().estimasi;
  setUi({ estimasi, ...(estimasi ? { inspectorOpen: true } : {}) });
  notify(estimasi ? 'Estimasi nyala: perkirakan dulu, baru ukur.' : 'Estimasi dimatikan.');
}
export function resetMeja() {
  berhenti();
  const { activeModule: m, sub } = getUi();
  const k = konteks();
  if (k) kira.set((s) => ({ nilai: Object.fromEntries(Object.entries(s.nilai).filter(([q]) => q !== k.key)) }));
  if (m === 'ubin') ubin.set(sub.ubin === 'ukur' ? { isi: [] } : { isiDua: [0, 0] });
  else if (m === 'petak') petak.set(sub.petak === 'datar' ? { cells: [] } : sub.petak === 'alam' ? { warna: [] } : { isiBesar: [] });
  else if (m === 'tuang') tuang.set(sub.tuang === 'takar' ? { n: 0, tiba: 0 } : { kubus: 0 });
  else ukur.set(sub.ukur === 'gelas' ? { tuangan: [], tiba: 0 } : { di: 'tinggi', ke: null, pernah: ['tinggi'] });
  setPandang('iso');
}
/** Stop queued tiles when the user leaves a sub-lab. */
export const tinggalkan = berhenti;
