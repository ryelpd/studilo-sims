import { createStore } from './createStore';
import { getUi, notify, setPandang, setUi } from './uiStore';
import { BANGUN, BANGUNS, KELUARGA, URAI, bangun, galeri as daftar, type BangunId, type Keluarga, type UraiId } from '../math/bangun';
import * as G from '../math/geom';
import * as S from '../math/susun';
import { sayText } from '../math/speech';
import { ketuk, lonceng, pop, tap } from '../math/sfx';

/* State and actions of the four modules. Scenes and panels only read and call. */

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
const putarKe = (rot: number, d: number) => (((Math.round((rot + d) / 15) * 15) % 360) + 360) % 360;

/* ------------------------------------------------- Modul 1: gallery */
export interface GaleriState {
  k: Keluarga;
  teratur: boolean;
  id: BangunId;
  rot: number;
  /** sides counted so far */
  hitung: number;
}
export const galeri = createStore<GaleriState>({ k: 'segitiga', teratur: true, id: 'samaSisi', rot: 0, hitung: 0 });
export const banyakSisi = (id: BangunId) => (bangun(id).k === 'bukan' ? 0 : bangun(id).p.length);
export function pilihBangun(id: BangunId) {
  berhenti();
  pop();
  galeri.set({ id, rot: 0, hitung: 0 });
  sayText(bangun(id).nama);
}
export function pilihKeluarga(k: Keluarga, teratur = galeri.get().teratur) {
  galeri.set({ k, teratur });
  pilihBangun(daftar(k, teratur)[0]);
}
export function hitungSisi() {
  berhenti();
  const { id } = galeri.get();
  const n = banyakSisi(id);
  if (!n) {
    const t = id === 'terbuka' ? 'Garisnya terbuka, jadi bukan segi banyak.' : 'Ada garis lengkung, jadi bukan segi banyak.';
    notify(t);
    return sayText(t);
  }
  galeri.set({ hitung: 0 });
  for (let i = 1; i <= n; i++)
    later(i * 480, () => {
      ketuk();
      galeri.set({ hitung: i });
      sayText(i === n ? `${i}. ${bangun(id).nama} punya ${n} sisi.` : String(i));
    });
}

/* ------------------------------------------------- Modul 1: sorting */
export interface Kartu {
  id: BangunId;
  rot: number;
  s: number;
  laci: Keluarga | null;
}
const acak = <T,>(a: T[]) => a.map((v) => [Math.random(), v] as const).sort((x, y) => x[0] - y[0]).map((x) => x[1]);
function bagikan(): Kartu[] {
  const n: Record<Keluarga, number> = { segitiga: 2, segiempat: 3, segibanyak: 2, bukan: 1 };
  const ids = (Object.keys(n) as Keluarga[]).flatMap((k) => acak(BANGUNS.filter((b) => bangun(b).k === k)).slice(0, n[k]));
  return acak(ids).map((id, i) => ({ id, rot: [15, 330, 45, 75, 345, 105, 300, 30][i], s: [1, 0.8, 0.95, 0.75, 1, 0.85, 0.9, 1][i], laci: null }));
}
export const pilah = createStore<{ kartu: Kartu[]; pilih: number | null; no: number }>({ kartu: bagikan(), pilih: null, no: 0 });
export function kartuBaru() {
  pop();
  pilah.set((s) => ({ kartu: bagikan(), pilih: null, no: s.no + 1 }));
}
export function pilihKartu(i: number) {
  tap();
  const { kartu, pilih } = pilah.get();
  if (kartu[i].laci) {
    pilah.set({ kartu: kartu.map((k, j) => (j === i ? { ...k, laci: null } : k)), pilih: null });
    return;
  }
  pilah.set({ pilih: pilih === i ? null : i });
}
export function masukLaci(i: number | null, laci: Keluarga) {
  if (i === null) return notify('Ketuk dulu satu bangun, lalu ketuk lacinya.');
  const { kartu } = pilah.get();
  const { id } = kartu[i];
  if (bangun(id).k !== laci) {
    pilah.set({ pilih: i });
    const n = banyakSisi(id);
    const t = n ? `Bangun ini punya ${n} sisi. Cocok di laci mana?` : id === 'terbuka' ? 'Garisnya terbuka. Cocok di laci mana?' : 'Ada garis lengkungnya. Cocok di laci mana?';
    notify(t);
    return sayText(t);
  }
  ketuk();
  const next = kartu.map((k, j) => (j === i ? { ...k, laci } : k));
  pilah.set({ kartu: next, pilih: null });
  if (next.every((k) => k.laci)) {
    selesai('Semua bangun sudah masuk ke lacinya.');
    notify('Semua bangun sudah masuk ke lacinya!');
  } else sayText(`${bangun(id).nama}, ${KELUARGA[laci].nama}.`);
}

/* ------------------------------------------------- Modul 2: properties */
export type LapisId = 'sisi' | 'sejajar' | 'sudut' | 'simetri';
export const ciri = createStore<{ id: BangunId; rot: number; lapis: Record<LapisId, boolean>; sumbu: number; lipat: boolean }>({ id: 'persegi', rot: 0, lapis: { sisi: true, sejajar: false, sudut: true, simetri: false }, sumbu: 0, lipat: false });
export function pilihUji(id: BangunId) {
  pop();
  ciri.set({ id, rot: 0, sumbu: 0, lipat: false });
  sayText(bangun(id).nama);
}
export function toggleLapis(l: LapisId) {
  tap();
  ciri.set((s) => ({ lapis: { ...s.lapis, [l]: !s.lapis[l] }, lipat: false }));
}
/** Fold lines: the real axes, or for a shape without any a line worth trying. */
export function garisLipat(p: G.Poli): { garis: Array<[G.Pt, G.Pt]>; simetris: boolean } {
  const s = G.sumbuSimetri(p);
  if (s.length) return { garis: s, simetris: true };
  if (p.length === 4) return { garis: [[p[0], p[2]], [p[1], p[3]]], simetris: false };
  const c = G.pusat(p);
  return { garis: p.slice(0, 2).map((a): [G.Pt, G.Pt] => [a, [c[0] * 3 - a[0] * 2, c[1] * 3 - a[1] * 2]]), simetris: false };
}
export function lipatkan() {
  tap();
  const s = ciri.get();
  const lipat = !s.lipat;
  ciri.set({ lipat, lapis: { ...s.lapis, simetri: true } });
  if (!lipat) return;
  const { simetris } = garisLipat(bangun(s.id).p);
  berhenti();
  later(1200, () => {
    const t = simetris ? 'Kedua bagian saling menutupi tepat. Garis lipatnya adalah sumbu simetri.' : 'Kedua bagian tidak saling menutupi, jadi ini bukan sumbu simetri.';
    notify(simetris ? 'Pas! Kedua bagian saling menutupi.' : 'Tidak pas, jadi bukan sumbu simetri.');
    sayText(t);
  });
}
export function sumbuLain() {
  tap();
  const { garis } = garisLipat(bangun(ciri.get().id).p);
  berhenti();
  ciri.set((s) => ({ sumbu: (s.sumbu + 1) % garis.length, lipat: false }));
}
export function putarBangun(d: number) {
  tap();
  const st = getUi().activeModule === 'galeri' ? galeri : ciri;
  (st as typeof ciri).set((s) => ({ rot: putarKe(s.rot, d) }));
}

/* geoboard: x −6…6, y −3…3 */
export const GX = 6;
export const GY = 3;
export const MULAI: Record<string, { nama: string; p: G.Poli }> = {
  segitiga: { nama: 'Segitiga', p: [[-3, -2], [3, -2], [0, 2]] },
  persegi: { nama: 'Persegi', p: [[-2, -2], [2, -2], [2, 2], [-2, 2]] },
  panjang: { nama: 'Persegi Panjang', p: [[-4, -2], [3, -2], [3, 1], [-4, 1]] },
  layang: { nama: 'Layang-layang', p: [[0, -3], [2, 1], [0, 3], [-2, 1]] },
  lima: { nama: 'Segi Lima', p: [[-2, -3], [2, -3], [4, 0], [0, 3], [-4, 0]] },
  enam: { nama: 'Segi Enam', p: [[-2, -3], [2, -3], [4, 0], [2, 3], [-2, 3], [-4, 0]] },
};
export const geo = createStore<{ dari: string; p: G.Poli; pilih: number | null }>({ dari: 'persegi', p: MULAI.persegi.p, pilih: null });
export function mulaiDari(dari: string) {
  pop();
  geo.set({ dari, p: MULAI[dari].p, pilih: null });
}
const jepit = (v: number, m: number) => Math.max(-m, Math.min(m, Math.round(v)));
/** Put corners at new places; keeps the old shape when sides would cross. Returns whether it is a shape. */
export function tarik(p: G.Poli): boolean {
  const q = p.map(([x, y]): G.Pt => [jepit(x, GX), jepit(y, GY)]);
  const kini = geo.get().p;
  if (q.every((a, i) => a[0] === kini[i][0] && a[1] === kini[i][1])) return true;
  if (!G.sah(q)) return false;
  tap();
  geo.set({ p: q });
  return true;
}
export const tarikTitik = (i: number, x: number, y: number) => tarik(geo.get().p.map((a, j) => (j === i ? [x, y] : a)));
export function pilihTitik(i: number) {
  tap();
  geo.set((s) => ({ pilih: s.pilih === i ? null : i }));
}
export function ketukPapan(x: number, y: number) {
  const { pilih } = geo.get();
  if (pilih === null) return;
  if (tarikTitik(pilih, x, y)) {
    geo.set({ pilih: null });
    sayText(G.nama(geo.get().p));
  } else notify('Sisi-sisinya jangan sampai berpotongan.');
}
export const sebutGeo = () => sayText(G.nama(geo.get().p));

/* ------------------------------------------------- Modul 3: composition */
export type SubSusun = 'poligon' | 'tangram';
export interface SusunState {
  target: Record<SubSusun, S.TargetId>;
  letak: S.Letak[];
  rot: Partial<Record<S.KepingId, number>>;
  balik: boolean;
  pilih: S.KepingId | null;
  koleksi: Partial<Record<S.TargetId, S.Letak[][]>>;
}
export const susun = createStore<SusunState>({ target: { poligon: 'segienam', tangram: 'tPersegi' }, letak: [], rot: {}, balik: false, pilih: null, koleksi: {} });
export const subSusun = () => getUi().sub.susun as SubSusun;
export const targetKini = () => susun.get().target[subSusun()];
const cacheMaks = new Map<S.TargetId, number>();
/** How many ways can be collected for a target (at most 3). */
export function maksCara(id: S.TargetId) {
  if (!cacheMaks.has(id)) cacheMaks.set(id, S.solusi(S.TARGET[id], [], 3).length);
  return cacheMaks.get(id)!;
}
export const sisaKeping = (s: SusunState, t: S.Target, id: S.KepingId) => (t.stok ? (t.stok[id] ?? 0) - s.letak.filter((l) => l.id === id).length : Infinity);
export function pilihTarget(id: S.TargetId) {
  pop();
  susun.set((s) => ({ target: { ...s.target, [subSusun()]: id }, letak: [], pilih: null }));
}
export function pilihKeping(id: S.KepingId) {
  tap();
  susun.set((s) => ({ pilih: s.pilih === id ? null : id }));
}
export function putarKeping() {
  const s = susun.get();
  if (!s.pilih) return notify('Ketuk dulu keping yang mau diputar.');
  tap();
  const id = s.pilih;
  susun.set({ rot: { ...s.rot, [id]: ((s.rot[id] ?? 0) + S.TARGET[targetKini()].putar) % 360 } });
}
export function balikKeping() {
  tap();
  susun.set((s) => ({ balik: !s.balik }));
}
function cekPenuh() {
  const t = S.TARGET[targetKini()];
  const { letak } = susun.get();
  if (!S.penuh(t, letak)) return;
  susun.set({ pilih: null });
  selesai(`${t.nama} tersusun dari ${S.kalimatCara(letak).replace(/ \+ /g, ' dan ')}.`);
}
/** Drop a piece near (x, y); `dari` is the index of a piece that was already on the board. */
export function taruh(l: S.Letak, r: number, dari: number | null, bebasPutar = false): boolean {
  const t = S.TARGET[targetKini()];
  const s = susun.get();
  const lain = s.letak.filter((_, i) => i !== dari);
  if (dari === null && sisaKeping(s, t, l.id) <= 0) {
    notify('Keping ini sudah terpakai semua.');
    return false;
  }
  const isi = S.isiDari(t, lain);
  const pas = (rot: number) => S.tempel(t, { ...l, rot }, isi, r);
  let hasil = pas(l.rot);
  let hampir = false;
  for (let d = t.putar; !hasil && d < 360; d += t.putar) {
    const h = pas((l.rot + d) % 360);
    if (!h) continue;
    if (bebasPutar) hasil = h;
    else hampir = true;
    break;
  }
  if (!hasil) {
    const diDalam = G.didalam(t.p, [l.x, l.y]);
    if (hampir) notify('Hampir pas! Coba putar kepingnya.');
    else if (diDalam) notify('Belum muat di sini. Coba tempat atau keping lain.');
    return false;
  }
  ketuk();
  susun.set({ letak: [...lain, hasil], rot: { ...s.rot, [l.id]: hasil.rot }, pilih: dari === null ? s.pilih : null });
  cekPenuh();
  return true;
}
export function angkat(i: number) {
  tap();
  susun.set((s) => ({ letak: s.letak.filter((_, j) => j !== i) }));
}
export function bantuKeping() {
  const id = targetKini();
  const { letak, koleksi, rot } = susun.get();
  const ada = new Set((koleksi[id] ?? []).map(S.kunciCara));
  const c = S.solusi(S.TARGET[id], letak, 12).find((x) => !ada.has(S.kunciCara(x)));
  const l = c?.[letak.length];
  if (!l) return notify(letak.length ? 'Angkat satu keping dulu, lalu coba lagi.' : 'Semua cara sudah kamu temukan!');
  ketuk();
  susun.set({ letak: [...letak, l], rot: { ...rot, [l.id]: l.rot }, pilih: null });
  cekPenuh();
}
export function simpanCara() {
  const id = targetKini();
  const { letak, koleksi } = susun.get();
  const ada = koleksi[id] ?? [];
  if (ada.some((c) => S.kunciCara(c) === S.kunciCara(letak))) return notify('Cara ini sudah ada. Coba keping yang lain!');
  if (ada.length >= 3) return notify('Koleksi sudah berisi 3 cara.');
  pop();
  susun.set({ koleksi: { ...koleksi, [id]: [...ada, letak] }, letak: [], pilih: null });
  const n = ada.length + 1;
  const t = n < maksCara(id) ? `Cara ${n} tersimpan. Adakah cara lain?` : `Cara ${n} tersimpan. Bandingkan caramu!`;
  notify(t);
  sayText(t);
}
export function hapusCara(i: number) {
  tap();
  const id = targetKini();
  susun.set((s) => ({ koleksi: { ...s.koleksi, [id]: (s.koleksi[id] ?? []).filter((_, j) => j !== i) } }));
}
export const kosongkanSusun = () => {
  tap();
  susun.set({ letak: [], pilih: null });
};

/* ------------------------------------------------- Modul 4: decomposition */
export type SubUrai = 'tunggal' | 'gabungan';
export type Potong = [G.Pt, G.Pt];
export interface UraiState {
  id: Record<SubUrai, UraiId>;
  cuts: Potong[];
  pisah: boolean;
  /** cut the scissors are making now */
  gunting: Potong | null;
  bantu: boolean;
  pin: number | null;
  koleksi: Partial<Record<UraiId, Potong[][]>>;
}
export const urai = createStore<UraiState>({ id: { tunggal: 'panjang', gabungan: 'L' }, cuts: [], pisah: false, gunting: null, bantu: true, pin: null, koleksi: {} });
export const subUrai = () => getUi().sub.urai as SubUrai;
export const uraiKini = () => urai.get().id[subUrai()];
export const potongan = (id: UraiId, cuts: Potong[]) => cuts.reduce<G.Poli[]>((s, [a, b]) => G.belah(s, a, b), [URAI[id].p]);
const urut = (p: G.Poli[]) => [...p].sort((a, b) => G.luas(b) - G.luas(a));
export const kalimatUrai = (id: UraiId, cuts: Potong[]) => G.uraian(urut(potongan(id, cuts)).map((p) => G.nama(p)));
const kunciUrai = (id: UraiId, cuts: Potong[]) => urut(potongan(id, cuts)).map((p) => `${G.nama(p)}${G.luas(p).toFixed(2)}`).sort().join();
export const WARNA_NAMA = (n: string) =>
  n === 'Persegi' ? BANGUN.persegi.warna : n === 'Persegi Panjang' ? '#7fb0e2' : n.startsWith('Segitiga') ? '#e88a78' : n === 'Trapesium' ? '#f2a65a' : n === 'Jajargenjang' ? '#7fbf8f' : n === 'Belah Ketupat' || n === 'Layang-layang' ? '#b79ad6' : '#cfc6b6';
export function pilihUrai(id: UraiId) {
  berhenti();
  pop();
  urai.set((s) => ({ id: { ...s.id, [subUrai()]: id }, cuts: [], pisah: false, gunting: null, pin: null }));
}
export function potong(a: G.Pt, b: G.Pt) {
  const s = urai.get();
  const id = uraiKini();
  if (s.gunting) return;
  urai.set({ pin: null });
  if (!G.bisaPotong(URAI[id].p, a, b)) return notify('Potong dari pin ke pin lewat bagian dalam bangun.');
  const n = potongan(id, s.cuts).length;
  const cuts = [...s.cuts, [a, b] as Potong];
  if (potongan(id, cuts).length === n) return notify('Bagian itu sudah terpotong.');
  if (potongan(id, cuts).length > 8) return notify('Potongannya sudah banyak. Simpan dulu cara ini.');
  tap();
  urai.set({ gunting: [a, b], pisah: false });
  later(750, () => {
    urai.set({ gunting: null, cuts, pisah: true });
    selesai(`${URAI[id].nama} terurai menjadi ${kalimatUrai(id, cuts).replace(/ \+ /g, ' dan ')}.`);
  });
}
export function pilihPin(i: number, pins: G.Pt[]) {
  const { pin } = urai.get();
  if (pin === null || pin === i) {
    tap();
    return urai.set({ pin: pin === i ? null : i });
  }
  potong(pins[pin], pins[i]);
}
export function urungPotong() {
  tap();
  urai.set((s) => ({ cuts: s.cuts.slice(0, -1), pisah: s.cuts.length > 1 && s.pisah }));
}
export const togglePisah = () => {
  tap();
  urai.set((s) => ({ pisah: !s.pisah, pin: null }));
};
export const toggleBantu = () => {
  tap();
  urai.set((s) => ({ bantu: !s.bantu }));
};
export function simpanUrai() {
  const id = uraiKini();
  const { cuts, koleksi } = urai.get();
  const ada = koleksi[id] ?? [];
  if (ada.some((c) => kunciUrai(id, c) === kunciUrai(id, cuts))) return notify('Hasil potongannya sama dengan cara yang tersimpan.');
  if (ada.length >= 3) return notify('Koleksi sudah berisi 3 cara.');
  pop();
  urai.set({ koleksi: { ...koleksi, [id]: [...ada, cuts] }, cuts: [], pisah: false, pin: null });
  const t = ada.length < 2 ? `Cara ${ada.length + 1} tersimpan. Potong dengan cara lain!` : 'Cara 3 tersimpan. Bandingkan caramu!';
  notify(t);
  sayText(t);
}
export function hapusUrai(i: number) {
  tap();
  const id = uraiKini();
  urai.set((s) => ({ koleksi: { ...s.koleksi, [id]: (s.koleksi[id] ?? []).filter((_, j) => j !== i) } }));
}

/* ------------------------------------------------- shared */
export function tinggalkan() {
  berhenti();
  galeri.set({ hitung: 0 });
  ciri.set({ lipat: false });
  geo.set({ pilih: null });
  susun.set({ letak: [], pilih: null });
  urai.set({ cuts: [], pisah: false, gunting: null, pin: null });
}
export function resetMeja() {
  const { activeModule: m, sub } = getUi();
  berhenti();
  pop();
  if (m === 'galeri') {
    if (sub.galeri === 'galeri') galeri.set({ rot: 0, hitung: 0 });
    else pilah.set((s) => ({ kartu: s.kartu.map((k) => ({ ...k, laci: null })), pilih: null }));
  } else if (m === 'ciri') {
    if (sub.ciri === 'inspektor') ciri.set({ rot: 0, sumbu: 0, lipat: false, lapis: { sisi: true, sejajar: false, sudut: true, simetri: false } });
    else geo.set((s) => ({ p: MULAI[s.dari].p, pilih: null }));
  } else if (m === 'susun') susun.set({ letak: [], rot: {}, balik: false, pilih: null });
  else urai.set({ cuts: [], pisah: false, gunting: null, pin: null });
  setPandang('iso');
}
export const toggleGrid = () => {
  tap();
  setUi((s) => ({ grid: !s.grid }));
};
