import { createStore } from './createStore';
import { getUi, notify, setPandang } from './uiStore';
import * as T from '../math/bentuk';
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

/* ------------------------------------------------- 1. shapes of things */
export interface Lensa { /** one or two things on the board */ isi: T.BendaId[]; dua: boolean; lensa: boolean; /** sides counted so far */ sisi: number; baca: { i: number; j: number } | null; putar: number; dikenal: T.BendaId[]; no: number }
export const lensaStore = createStore<Lensa>({ isi: ['buku'], dua: false, lensa: false, sisi: 0, baca: null, putar: 0, dikenal: [], no: 0 });
function padamkan() {
  clearTimeout(nanti);
  stopSpeech();
  lensaStore.set({ lensa: false, sisi: 0, baca: null });
}
/** Puts a thing on the board; with two places the older one makes room. */
export function periksa(b: T.BendaId, tempat?: number) {
  const s = lensaStore.get();
  if (s.isi.includes(b)) return s.lensa ? ucap(T.kalimatBenda(b)) : nyalakan();
  padamkan();
  sfx.angkat();
  const isi = !s.dua ? [b] : s.isi.length < 2 ? [...s.isi, b] : tempat === 0 ? [b, s.isi[1]] : tempat === 1 ? [s.isi[0], b] : [s.isi[1], b];
  lensaStore.set({ isi, putar: 0 });
  ucap(T.BENDA[b].nama, 420);
}
/** Takes a thing back to the cupboard. */
export function kembalikan(b: T.BendaId) {
  padamkan();
  sfx.balik();
  lensaStore.set((s) => ({ isi: s.isi.filter((x) => x !== b) }));
}
export function nyalakan() {
  const s = lensaStore.get();
  if (s.lensa) return padamkan();
  if (!s.isi.length) return ajak('Taruh satu benda di papan dulu, ya.');
  clearTimeout(nanti);
  sfx.kilau();
  const satu = s.isi.length === 1;
  lensaStore.set((v) => ({ lensa: true, sisi: satu ? 0 : 4, no: v.no + 1, dikenal: s.isi.reduce(tambah, v.dikenal) }));
  const [a, b] = s.isi;
  const j = T.BENDA[a].j;
  const kalimat = satu ? T.ucapLensa(a) : [T.kalimatBenda(a), T.kalimatBenda(b), T.banding(a, b)];
  bacaBersama(kalimat, (i, k) => {
    const n = T.sisiDihitung(j, i, k);
    if (satu && n > lensaStore.get().sisi) sfx.hitung(n);
    lensaStore.set((v) => ({ baca: { i, j: k }, sisi: satu ? Math.max(v.sisi, n) : 4 }));
  }, (tuntas) => lensaStore.set((v) => ({ baca: null, sisi: v.lensa || tuntas ? 4 : 0 })));
}
export function gantiDua(dua: boolean) {
  padamkan();
  sfx.pop();
  lensaStore.set((s) => ({ dua, putar: 0, isi: dua ? (s.isi.length === 1 ? [s.isi[0], s.isi[0] === 'jam' ? 'buku' : 'jam'] : s.isi) : s.isi.slice(0, 1) }));
  if (dua) ucap('Bandingkan dua benda. Apakah bentuknya sama?', 250);
}
const kalimatLensa = (s: Lensa) => (s.isi.length === 1 ? T.ucapLensa(s.isi[0]) : [T.kalimatBenda(s.isi[0]), T.kalimatBenda(s.isi[1]), T.banding(s.isi[0], s.isi[1])]);
export function kalimatBentuk(s: Lensa): Kalimat {
  if (!s.isi.length) return { judul: 'Pilih satu benda dari lemari. Apa bentuknya?' };
  if (s.baca) return { judul: kalimatLensa(s)[s.baca.i] ?? '', sorot: s.baca.j };
  if (s.lensa) return { judul: s.putar % 360 && s.isi.length === 1 ? `Walau diputar, bentuknya tetap ${T.sebut(T.BENDA[s.isi[0]].j)}.` : s.isi.length === 1 ? T.kalimatBenda(s.isi[0]) : T.banding(s.isi[0], s.isi[1]) };
  return { judul: s.isi.length === 1 ? (s.dua ? 'Pilih satu benda lagi untuk dibandingkan.' : `${T.besar(T.BENDA[s.isi[0]].nama.toLowerCase())}. Apa bentuknya, ya?`) : 'Apakah kedua benda ini berbentuk sama?' };
}

/** A wooden shape tells what it is. */
export function sebutBentuk(j: T.JenisId) {
  sfx.pop();
  ucap(T.JENIS[j].ciri, 150);
}

/* ------------------------------------------------- 2. sorting */
export interface Pilah { aturan: T.AturanId; isi: Record<string, string>; pilih: string | null; pesan: { judul: string; ajak: string } | null; akhir: string | null; putar: number; no: number }
export const pilahStore = createStore<Pilah>({ aturan: 'bentuk', isi: {}, pilih: null, pesan: null, akhir: null, putar: 0, no: 0 });
export function gantiAturan(aturan: T.AturanId) {
  sfx.balik();
  pilahStore.set({ aturan, isi: {}, pilih: null, pesan: null, akhir: null });
  ucap(`Pilah menurut ${T.ATURAN[aturan].nama.toLowerCase()}!`, 300);
}
export function letakkan(id: string, k: string | null) {
  const s = pilahStore.get();
  if (!k) return pilahStore.set({ pilih: null });
  if (T.sifat(id, s.aturan) !== k) {
    sfx.boing();
    const pesan = T.ajakPilah(id, s.aturan);
    pilahStore.set({ pilih: null, pesan, akhir: null });
    return ucap(`${pesan.judul} ${pesan.ajak}`, 250);
  }
  const isi = { ...s.isi, [id]: k };
  pilahStore.set({ isi, pilih: null, pesan: null, akhir: id, no: s.no + 1 });
  window.setTimeout(sfx.tuk, 420);
  const penuh = Object.keys(isi).length === T.PILAHAN.length;
  if (penuh) window.setTimeout(sfx.lonceng, 800);
  ucap(penuh ? kalimatPilah(pilahStore.get()).judul : T.ucapPilah(id, s.aturan), penuh ? 1200 : 480);
}
export function pilihKeping(id: string) {
  const s = pilahStore.get();
  if (s.isi[id]) return ucap(T.ucapPilah(id, s.aturan));
  if (s.pilih === id) return letakkan(id, T.sifat(id, s.aturan));
  sfx.angkat();
  pilahStore.set({ pilih: id, pesan: null });
  const p = T.pilahan(id);
  ucap(`${T.JENIS[p.bentuk].nama} ${p.warna}, ${p.ukuran}.`);
}
export function ketukKeranjang(k: string) {
  const s = pilahStore.get();
  if (s.pilih) return letakkan(s.pilih, k);
  ucap(`Keranjang ${T.namaKeranjang(k).toLowerCase()}.`);
}
export function kalimatPilah(s: Pilah): Kalimat {
  const a = T.ATURAN[s.aturan].nama.toLowerCase();
  if (s.pesan) return { judul: s.pesan.judul, baris: [s.pesan.ajak] };
  if (s.pilih) return { judul: 'Masuk ke keranjang yang mana, ya?' };
  const n = Object.keys(s.isi).length;
  if (n === T.PILAHAN.length) return { judul: `Semua keping sudah terpilah menurut ${a}. Coba aturan lain!` };
  return { judul: n && s.akhir ? T.ucapPilah(s.akhir, s.aturan) : `Pilah keping menurut ${a}. Seret atau ketuk!` };
}

/* ------------------------------------------------- 3. putting together */
export interface Pola { pola: T.PolaId; /** piece → shadow */ letak: Partial<Record<T.PolaId, Record<number, number>>>; pilih: number | null; pesan: string | null; akhir: number | null; putar: number; no: number }
export const polaStore = createStore<Pola>({ pola: 'rumah', letak: {}, pilih: null, pesan: null, akhir: null, putar: 0, no: 0 }, 'bentukceria_pola_v1', ({ pola, letak }) => ({ pola, letak }), true);
export const letakKini = (s: Pola) => s.letak[s.pola] ?? {};
export const polaJadi = (s: Pola) => Object.keys(letakKini(s)).length === T.POLA[s.pola].isi.length;
export function pilihPola(pola: T.PolaId) {
  sfx.balik();
  polaStore.set({ pola, pilih: null, pesan: null, akhir: null, putar: 0 });
  ucap(`Ayo susun ${T.POLA[pola].nama.toLowerCase()}!`, 250);
}
export function pilihPotong(i: number) {
  const s = polaStore.get();
  const { isi } = T.POLA[s.pola];
  if (i in letakKini(s)) return ucap(T.JENIS[T.JENIS_DARI[isi[i].b]].nama);
  if (s.pilih === i) {
    const isiBayang = Object.values(letakKini(s));
    const j = isi.findIndex((q, k) => !isiBayang.includes(k) && T.cap(q) === T.cap(isi[i]));
    return pasang(i, j < 0 ? null : j);
  }
  sfx.angkat();
  polaStore.set({ pilih: i, pesan: null });
  ucap(`${T.JENIS[T.JENIS_DARI[isi[i].b]].nama}.`);
}
export function pasang(i: number, j: number | null) {
  const s = polaStore.get();
  const { isi, nama } = T.POLA[s.pola];
  if (j === null || Object.values(letakKini(s)).includes(j)) return polaStore.set({ pilih: null });
  if (T.cap(isi[i]) !== T.cap(isi[j])) {
    sfx.boing();
    const pesan = T.ajakSusun(isi[i], isi[j]);
    polaStore.set({ pilih: null, pesan, akhir: null });
    return ucap(pesan, 250);
  }
  const letak = { ...letakKini(s), [i]: j };
  polaStore.set({ letak: { ...s.letak, [s.pola]: letak }, pilih: null, pesan: null, akhir: i, no: s.no + 1 });
  window.setTimeout(sfx.klik, 380);
  if (Object.keys(letak).length < isi.length) return ucap(T.JENIS[T.JENIS_DARI[isi[i].b]].nama, 500);
  window.setTimeout(sfx.lonceng, 750);
  ucap(`Hore, ${nama.toLowerCase()} sudah jadi! Tersusun dari ${T.sebutHitung(T.jenisPola(s.pola))}.`, 1100);
}
export function ketukBayang(j: number) {
  const s = polaStore.get();
  if (s.pilih !== null) return pasang(s.pilih, j);
  ucap(`Bayangan ${T.sebut(T.JENIS_DARI[T.POLA[s.pola].isi[j].b])}.`);
}
export function kalimatPola(s: Pola): Kalimat {
  const { nama, isi } = T.POLA[s.pola];
  if (s.pesan) return { judul: s.pesan };
  if (polaJadi(s)) return { judul: `${nama} tersusun dari ${T.sebutHitung(isi.map((q) => T.JENIS_DARI[q.b]))}.` };
  if (s.pilih !== null) return { judul: 'Cocok di bayangan yang mana, ya?' };
  return { judul: Object.keys(letakKini(s)).length ? 'Bagus! Pasang keping berikutnya.' : `Susun ${nama.toLowerCase()} di atas bayangannya!` };
}

export interface Karya { id: number; k: T.Keping }
export interface Bebas { isi: Karya[]; pilih: number | null; warna: T.WarnaId | null; dari: { id: number; x: number; y: number } | null; no: number }
export const bebasStore = createStore<Bebas>({ isi: [], pilih: null, warna: null, dari: null, no: 0 }, 'bentukceria_karya_v1', ({ isi, no }) => ({ isi, no }), true);
const lainnya = (s: Bebas, id: number) => s.isi.filter((q) => q.id !== id).map((q) => q.k);
const rapi = (s: Bebas, id: number, k: T.Keping) => T.muatkan(T.tempel(T.muatkan(k), lainnya(s, id)));
/** Takes piece `i` out of the box and puts it at (x, y), or on a free spot of the board. */
export function ambil(i: number, x?: number, y?: number) {
  const s = bebasStore.get();
  if (s.isi.length >= T.PAPAN_BEBAS.muat) return ajak('Papanmu sudah penuh. Hebat!');
  const { nama, ...q } = T.KOTAK[i];
  if (x === undefined || y === undefined) {
    // the middle first, then outwards in rows
    const bebas = [0, -2.4, 2.4, -4.6, 4.6].flatMap((a) => [0.9, -1.6].map((b): T.Pt => [a, b])).find(([a, b]) => !s.isi.some((o) => T.menutupi(T.titik(o.k), T.titik({ ...q, x: a, y: b, r: 0 }))));
    [x, y] = bebas ?? [((s.no * 1.7) % 8) - 4, ((s.no * 1.1) % 4) - 2];
  }
  const id = s.no + 1;
  const k = rapi(s, id, { ...q, x, y, r: 0, warna: s.warna ?? q.warna });
  sfx.klik();
  bebasStore.set({ isi: [...s.isi, { id, k }], pilih: id, no: id, dari: { id, x, y } });
  ucap(nama, 150);
}
export function pindahkan(id: number, x: number, y: number) {
  const s = bebasStore.get();
  if (Math.abs(x) > T.PAPAN_BEBAS.x + 0.5 || Math.abs(y) > T.PAPAN_BEBAS.y + 0.5) return hapus(id);
  sfx.klik();
  // the piece that was moved last lies on top
  const o = s.isi.find((q) => q.id === id)!;
  bebasStore.set({ isi: [...s.isi.filter((q) => q.id !== id), { id, k: rapi(s, id, { ...o.k, x, y }) }], pilih: id });
}
export function pilihKarya(id: number) {
  const s = bebasStore.get();
  sfx.pop();
  bebasStore.set({ pilih: s.pilih === id ? null : id });
  if (s.pilih !== id) ucap(`${T.JENIS[T.JENIS_DARI[s.isi.find((q) => q.id === id)!.k.b]].nama}.`);
}
export function hapus(id: number | null) {
  if (id === null) return;
  sfx.balik();
  bebasStore.set((s) => ({ isi: s.isi.filter((q) => q.id !== id), pilih: null }));
}
export function warnai(warna: T.WarnaId) {
  sfx.pop();
  bebasStore.set((s) => ({ warna, isi: s.isi.map((q) => (q.id === s.pilih ? { ...q, k: { ...q.k, warna } } : q)) }));
  ucap(T.WARNA[warna].nama);
}
export const kalimatKarya = (js: T.JenisId[]) => `Karyamu tersusun dari ${T.sebutHitung(js)}.`;
export const jenisKarya = (s: Bebas) => s.isi.map((q) => T.JENIS_DARI[q.k.b]);
export const kalimatBebas = (s: Bebas): Kalimat => ({ judul: s.isi.length ? kalimatKarya(jenisKarya(s)) : 'Papan kosong! Ayo buat gambar dari keping bentuk.' });

/* ------------------------------------------------- 4. cutting */
export interface Urai { bahan: T.BahanId; /** the line where the scissors wait */ cara: number; sudah: number[]; /** the scissors cut by themselves */ jalan: boolean; putar: number; no: number }
export const uraiStore = createStore<Urai>({ bahan: 'persegi', cara: 0, sudah: [], jalan: false, putar: 0, no: 0 });
export function pilihBahan(bahan: T.BahanId) {
  sfx.balik();
  uraiStore.set({ bahan, cara: 0, sudah: [], jalan: false, putar: 0 });
  ucap(`${T.BAHAN[bahan].nama}. Ayo diurai!`, 250);
}
export function pilihCara(cara: number) {
  const s = uraiStore.get();
  if (s.jalan) return;
  sfx.pop();
  if (T.tunggal(s.bahan) && s.sudah.length) uraiStore.set({ sudah: [], cara });
  else if (!s.sudah.includes(cara)) uraiStore.set({ cara });
}
export function gunting(cara = uraiStore.get().cara) {
  const s = uraiStore.get();
  if (s.jalan || T.selesaiUrai(s.bahan, s.sudah)) return;
  clearTimeout(nanti);
  stopSpeech();
  uraiStore.set({ cara, jalan: true });
}
/** The scissors have reached the end of their line. */
export function terpotong() {
  const s = uraiStore.get();
  if (s.sudah.includes(s.cara)) return;
  const sudah = [...s.sudah, s.cara];
  const sisa = T.BAHAN[s.bahan].cara.findIndex((_, i) => !sudah.includes(i));
  sfx.kres();
  uraiStore.set({ sudah, jalan: false, cara: T.tunggal(s.bahan) || sisa < 0 ? s.cara : sisa, no: s.no + 1 });
  if (!T.selesaiUrai(s.bahan, sudah)) return ucap('Kres! Potong garis berikutnya.', 350);
  window.setTimeout(sfx.lonceng, 500);
  ucap(T.kalimatUrai(s.bahan, sudah), 850);
}
export function satukan() {
  sfx.balik();
  clearTimeout(nanti);
  stopSpeech();
  uraiStore.set({ sudah: [], cara: 0, jalan: false });
}
export function kalimatGunting(s: Urai): Kalimat {
  if (s.jalan) return { judul: 'Kres, kres, kres!' };
  if (T.selesaiUrai(s.bahan, s.sudah)) return { judul: T.kalimatUrai(s.bahan, s.sudah) };
  return { judul: s.sudah.length ? 'Bagus! Potong garis berikutnya.' : 'Gunting mengikuti garis putus-putus!' };
}

/* ------------------------------------------------- all of them */
function ajak(t: string) {
  ucap(t);
  notify(t);
}
/** Turns what is on the table; the shape stays the same. */
export function putarBentuk() {
  const { activeModule: m, sub } = getUi();
  sfx.pop();
  if (m === 'bentuk') {
    const s = lensaStore.get();
    if (!s.isi.length) return ajak('Taruh satu benda di papan dulu, ya.');
    lensaStore.set({ putar: s.putar + 45 });
    if (s.lensa && !s.baca) ucap((s.putar + 45) % 360 ? 'Diputar pun, bentuknya tetap sama!' : 'Kembali tegak!', 200);
  } else if (m === 'pilah') {
    pilahStore.set((s) => ({ putar: s.putar + 45 }));
    ucap('Diputar pun, bentuknya tetap sama!', 200);
  } else if (m === 'urai') uraiStore.set((s) => (s.jalan ? {} : { putar: s.putar + 90 }));
  else if (sub.susun === 'pola') polaStore.set((s) => ({ putar: s.putar + 45 }));
  else {
    const s = bebasStore.get();
    if (s.pilih === null) return ajak('Ketuk satu keping dulu, lalu putar.');
    bebasStore.set({ isi: s.isi.map((q) => (q.id === s.pilih ? { ...q, k: T.muatkan({ ...q.k, r: q.k.r + 45 }) } : q)) });
  }
}
export function resetMeja() {
  tinggalkan();
  sfx.balik();
  const { activeModule: m, sub } = getUi();
  if (m === 'bentuk') lensaStore.set({ isi: [], putar: 0 });
  else if (m === 'pilah') pilahStore.set({ isi: {}, akhir: null, putar: 0 });
  else if (m === 'urai') uraiStore.set({ sudah: [], cara: 0, putar: 0 });
  else if (sub.susun === 'pola') polaStore.set((s) => ({ letak: { ...s.letak, [s.pola]: {} }, akhir: null, putar: 0 }));
  else bebasStore.set({ isi: [], warna: null });
  setPandang('depan');
}
/** The child goes to another activity: nothing keeps talking or playing. */
export function tinggalkan() {
  clearTimeout(nanti);
  stopSpeech();
  lensaStore.set({ lensa: false, sisi: 0, baca: null });
  pilahStore.set({ pilih: null, pesan: null });
  polaStore.set({ pilih: null, pesan: null });
  bebasStore.set({ pilih: null });
  uraiStore.set({ jalan: false });
}
