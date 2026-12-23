import { createStore } from './createStore';
import { getUi, notify } from './uiStore';
import * as E from '../math/gaya';
import { desir, dung, klik, lonceng, pop, tap } from '../math/sfx';
import { sayText } from '../math/speech';

/* State and actions of the four modules. Nothing is scored: a wrong try only gives a hint.
   A run goes siap → gerak → selesai; the scene moves the things and reports when they rest. */

export type Fase = 'siap' | 'gerak' | 'selesai';
type Lari = { fase: Fase };
interface Toko<T> { get: () => T; set: (p: Partial<T>) => void }
export const mulai = <T extends Lari>(s: Toko<T>) => {
  if (s.get().fase === 'gerak') return;
  klik();
  s.set({ fase: 'gerak' } as Partial<T>);
};
export const ulang = <T extends Lari>(s: Toko<T>) => {
  tap();
  s.set({ fase: 'siap' } as Partial<T>);
};

/* ------------------------------------------------- Modul 1 */
export const otot = createStore<Lari & { alat: 'gerobak' | 'kotak'; arah: 'dorong' | 'tarik'; kuat: number; pindah: number }>({ alat: 'gerobak', arah: 'dorong', kuat: 3, fase: 'siap', pindah: 0 });
export const BEBAN = { gerobak: { nama: 'Gerobak', massa: 1.6, mu: 0.22 }, kotak: { nama: 'Kotak mainan', massa: 2.2, mu: 0.3 } } as const;
export const gayaOtot = (kuat: number) => 2 + 1.6 * kuat;
export function ototSelesai(cm: number) {
  otot.set({ fase: 'selesai', pindah: cm });
  const { alat, arah } = otot.get();
  sayText(cm < 1 ? `${BEBAN[alat].nama} belum bergerak. Gaya gesek lantai masih lebih kuat. Tambah tenagamu.` : `${arah === 'dorong' ? 'Dorongan' : 'Tarikan'} otot membuat ${BEBAN[alat].nama.toLowerCase()} berpindah ${cm} sentimeter.`);
}

export const gesek = createStore<Lari & { kuat: 1 | 2; hasil: [number, number] | null }>({ kuat: 2, fase: 'siap', hasil: null });
export function gesekSelesai(a: number, b: number) {
  gesek.set({ fase: 'selesai', hasil: [a, b] });
  sayText('Di lantai kasar, gaya geseknya lebih besar. Kotaknya lebih cepat berhenti.');
}

export const paku = createStore<{ jarak: number; lekat: number; ulang: number }>({ jarak: 10, lekat: 0, ulang: 0 });
export function pakuLekat(n: number) {
  if (n === paku.get().lekat) return;
  const pertama = paku.get().lekat === 0 && n > 0;
  if (n > 0) klik();
  paku.set({ lekat: n });
  if (pertama) sayText('Paku tertarik sebelum disentuh. Gaya magnet bekerja tanpa menyentuh.');
}

export type JatuhId = 'apel' | 'bola' | 'bulu';
export const JATUH: Record<JatuhId, { nama: string; udara: number }> = { apel: { nama: 'Apel', udara: 30 }, bola: { nama: 'Bola', udara: 17 }, bulu: { nama: 'Bulu', udara: 1.7 } };
export const jatuhan = createStore<Lari & { udara: boolean; waktu: Partial<Record<JatuhId, number>> }>({ udara: true, fase: 'siap', waktu: {} });
export function jatuhSampai(id: JatuhId, t: number) {
  if (id !== 'bulu') dung();
  jatuhan.set((s) => ({ waktu: { ...s.waktu, [id]: t } }));
}
export function jatuhSelesai() {
  jatuhan.set({ fase: 'selesai' });
  sayText(jatuhan.get().udara ? 'Semua ditarik Bumi ke bawah. Bulu jatuh paling lambat karena ditahan udara.' : 'Tanpa udara, apel, bola, dan bulu jatuh bersamaan.');
}

export const pegas = createStore<Lari & { alat: 'trampolin' | 'ketapel'; tinggi: number; tarik: number; pantul: number; catat: Array<{ tarik: number; cm: number }> }>({ alat: 'trampolin', tinggi: 2, tarik: 3, fase: 'siap', pantul: 0, catat: [] });
export function pegasSelesai() {
  const { alat, tarik, catat } = pegas.get();
  if (alat === 'ketapel') {
    const cm = E.jarakKetapel(tarik);
    dung();
    pegas.set({ fase: 'selesai', catat: [...catat.filter((c) => c.tarik !== tarik), { tarik, cm }].sort((a, b) => a.tarik - b.tarik) });
    sayText(`Karet ditarik ${tarik} sentimeter, bola terlempar ${cm} sentimeter.`);
  } else {
    pegas.set({ fase: 'selesai' });
    sayText('Kain trampolin meregang lalu mendorong bola ke atas. Itu gaya pegas.');
  }
}

/* ------------------------------------------------- Modul 2 */
export interface Foto { awal: string; akhir: string }
export const aksi = createStore<Lari & { henti: 'rem' | 'bantal'; ubah: 'plastisin' | 'botol' | 'kaleng'; kuat: 1 | 2 | 3; /** press 0…100 */ tekan: number; /** deepest press so far */ dalam: number; rem: boolean; foto: Foto | null }>({ henti: 'rem', ubah: 'plastisin', kuat: 2, tekan: 0, dalam: 0, rem: false, fase: 'siap', foto: null });
export const cobaKini = (): E.Coba | null => {
  const { activeModule, sub } = getUi();
  if (activeModule !== 'pengaruh') return null;
  const a = aksi.get();
  return ({ gerak: 'tendang', henti: a.henti, arah: 'raket', ubah: a.ubah } as Record<string, E.Coba>)[sub.pengaruh];
};
export const bersih = () => aksi.set({ fase: 'siap', tekan: 0, dalam: 0, rem: false, foto: null });
export function aksiSelesai(foto: Foto) {
  aksi.set({ fase: 'selesai', foto });
  const c = cobaKini();
  if (c) sayText(E.COBA[c].simpul);
}

export interface Catatan { id: number; coba: E.Coba; foto: Foto; nama: string; gaya: E.Jenis[]; awal: string; akhir: string; simpul: string }
export const laporan = createStore<{ penulis: string; pilih: number | null; isi: Catatan[] }>({ penulis: '', pilih: null, isi: [] }, 'gayalab3d_laporan_v1');
export const MAKS_CATAT = 6;
export function catat() {
  const { foto } = aksi.get();
  const coba = cobaKini();
  if (!coba || !foto) return notify('Lakukan percobaannya dulu, ya.');
  const c = E.COBA[coba];
  const { isi } = laporan.get();
  const lama = isi.find((q) => q.coba === coba);
  if (!lama && isi.length >= MAKS_CATAT) return notify(`Laporan sudah berisi ${MAKS_CATAT} percobaan. Hapus satu dulu.`);
  const baru: Catatan = lama ? { ...lama, foto } : { id: Date.now(), coba, foto, nama: c.nama, gaya: c.gaya, awal: c.awal, akhir: c.akhir, simpul: '' };
  laporan.set({ isi: lama ? isi.map((q) => (q === lama ? baru : q)) : [...isi, baru], pilih: baru.id });
  lonceng();
  notify(lama ? 'Foto di laporanmu sudah diganti.' : 'Sudah dicatat ke laporanmu.');
}
export const kiniLaporan = (s: { pilih: number | null; isi: Catatan[] }) => s.isi.find((q) => q.id === s.pilih) ?? s.isi[0] ?? null;
export const tulisLaporan = (id: number, p: Partial<Catatan>) => laporan.set((s) => ({ isi: s.isi.map((q) => (q.id === id ? { ...q, ...p } : q)) }));
export const hapusLaporan = (id: number) => {
  tap();
  laporan.set((s) => ({ isi: s.isi.filter((q) => q.id !== id), pilih: null }));
};

/* ------------------------------------------------- Modul 3 */
export interface HasilLuncur { p: E.Permukaan; benda: E.Luncur; tinggi: number; cm: number }
export const lintasan = createStore<Lari & { permukaan: E.Permukaan; benda: E.Luncur; tinggi: number; catat: HasilLuncur[] }>({ permukaan: 'es', benda: 'mobil', tinggi: 3, fase: 'siap', catat: [] });
/** Flags may only be compared when everything but the surface stayed the same. */
export const setLintasan = (p: { benda?: E.Luncur; tinggi?: number }) => lintasan.set({ ...p, catat: [], fase: 'siap' });
export function luncurSelesai() {
  const { permukaan: p, benda, tinggi, catat: c } = lintasan.get();
  const cm = E.jarakLuncur(p, tinggi, benda);
  pop();
  lintasan.set({ fase: 'selesai', catat: [...c.filter((x) => x.p !== p), { p, benda, tinggi, cm }] });
  sayText(`Di ${E.LINTASAN[p].nama} ${benda} berhenti setelah ${cm} sentimeter. Gaya geseknya ${E.LINTASAN[p].kata}.`);
}

export interface HasilRem { ban: E.Ban; jalan: E.Jalan; cm: number }
export const rem = createStore<Lari & { ban: E.Ban; jalan: E.Jalan; catat: HasilRem[] }>({ ban: 'alur', jalan: 'basah', fase: 'siap', catat: [] });
export function remSelesai() {
  const { ban, jalan, catat: c } = rem.get();
  pop();
  rem.set({ fase: 'selesai', catat: [...c.filter((x) => x.ban !== ban || x.jalan !== jalan), { ban, jalan, cm: E.jarakRem(ban, jalan) }] });
  sayText(`Mobil berhenti setelah ${E.jarakRem(ban, jalan)} sentimeter. ${E.kataRem(ban, jalan)}`);
}

export const uji = createStore<{ kini: E.UjiId | null; hasil: E.UjiId[] }>({ kini: null, hasil: [] }, 'gayalab3d_uji_v1', (s) => ({ hasil: s.hasil }));
export function ujikan(id: E.UjiId) {
  const { kini, hasil } = uji.get();
  if (kini) return;
  tap();
  uji.set({ kini: id, hasil: hasil.filter((x) => x !== id) });
}
export function ujiSelesai(id: E.UjiId) {
  uji.set((s) => ({ kini: null, hasil: [...s.hasil.filter((x) => x !== id), id] }));
  notify(E.kalimatUji(id));
  sayText(E.kalimatUji(id));
}

export const kutub = createStore<{ a: E.Kutub; b: E.Kutub; garis: boolean; dekat: number; keadaan: 'jauh' | 'menempel' | 'terdorong' }>({ a: 'S', b: 'U', garis: true, dekat: 0, keadaan: 'jauh' });
export function balik(k: 'a' | 'b') {
  desir(0.3, 500, 900, 0.05);
  kutub.set((s) => ({ [k]: E.lawan(s[k]), keadaan: 'jauh' }));
}
export function dekatkan() {
  tap();
  kutub.set((s) => ({ dekat: s.dekat + 1, keadaan: 'jauh' }));
}
export function kutubHasil(keadaan: 'menempel' | 'terdorong') {
  if (kutub.get().keadaan === keadaan) return;
  if (keadaan === 'menempel') klik();
  kutub.set({ keadaan });
  const { a, b } = kutub.get();
  sayText(keadaan === 'menempel' ? 'Kutub berbeda, tarik-menarik.' : `Kutub ${a === 'U' ? 'utara' : 'selatan'} bertemu kutub ${b === 'U' ? 'utara' : 'selatan'}. Kutub sama, tolak-menolak.`);
}

export type HarianId = 'kompas' | 'kulkas' | 'pensil';
export const HARIAN: Record<HarianId, { nama: string; kata: string; tanya: string }> = {
  kompas: { nama: 'Kompas', kata: 'Jarum kompas adalah magnet kecil. Ujung merahnya selalu mencari arah utara Bumi.', tanya: 'Dekatkan magnet batang. Ke mana jarumnya berputar?' },
  kulkas: { nama: 'Pintu Kulkas', kata: 'Di dalam karet pintu ada magnet panjang. Magnet itu menarik badan kulkas, jadi pintunya rapat.', tanya: 'Dorong pintunya sedikit. Apa yang terjadi di ujungnya?' },
  pensil: { nama: 'Tempat Pensil', kata: 'Magnet kecil di tutup dan badan kotak saling menarik, jadi pensil tidak tumpah.', tanya: 'Tutup kotaknya. Kapan tutupnya tertarik sendiri?' },
};
export const harian = createStore<{ id: HarianId; tutup: boolean }>({ id: 'kompas', tutup: false });
export function gantiHarian() {
  const { id, tutup } = harian.get();
  tap();
  harian.set({ tutup: !tutup });
  if (!tutup) sayText(HARIAN[id].kata);
}

/* ------------------------------------------------- Modul 4 */
export const pilah = createStore<{ letak: Partial<Record<E.SituasiId, E.Sisi>>; pilih: E.SituasiId | null; solusi: E.SituasiId[]; kata: string }>({ letak: {}, pilih: null, solusi: [], kata: '' }, 'gayalab3d_pilah_v1', (s) => ({ letak: s.letak, solusi: s.solusi }));
export function pilihKartu(id: E.SituasiId) {
  tap();
  pilah.set((s) => ({ pilih: s.pilih === id ? null : id }));
  if (pilah.get().pilih) sayText(E.SITUASI[id].teks);
}
export function taruhKartu(id: E.SituasiId, sisi: E.Sisi) {
  const s = E.SITUASI[id];
  if (s.sisi !== sisi) {
    tap();
    pilah.set({ kata: s.tanya, pilih: id });
    notify(s.tanya);
    return sayText(s.tanya);
  }
  pop();
  const letak = { ...pilah.get().letak, [id]: sisi };
  const kata = `${s.teks}: ${sisi === 'manfaat' ? 'gaya ini membantu kita.' : 'gaya ini merugikan. Cari solusinya!'}`;
  pilah.set({ letak, kata, pilih: sisi === 'rugi' ? id : null });
  sayText(kata);
  if (Object.keys(letak).length === E.SITUASI_ID.length) {
    lonceng();
    notify('Semua kartu sudah terpilah. Hebat!');
  }
}
export function beriSolusi(id: E.SituasiId) {
  const s = E.SITUASI[id];
  if (!s.solusi) return;
  pop();
  pilah.set((q) => ({ pilih: id, solusi: q.solusi.includes(id) ? q.solusi : [...q.solusi, id], kata: s.solusi! }));
  sayText(s.solusi);
}

/** "Reset Meja": only the activity that is open. */
const TOKO: Record<string, () => void> = {
  otot: otot.reset, gesek: gesek.reset, gravitasi: jatuhan.reset, lintasan: lintasan.reset, rem: rem.reset, uji: uji.reset, kutub: kutub.reset, harian: harian.reset, pilah: pilah.reset,
  magnet: () => paku.set({ jarak: 10, lekat: 0, ulang: paku.get().ulang + 1 }),
  pegas: () => pegas.set({ tinggi: 2, tarik: 3, fase: 'siap', pantul: 0, catat: [] }),
};
export function resetMeja() {
  const { activeModule: m, sub } = getUi();
  if (sub[m] === 'tulis') return notify('Laporanmu tetap aman. Hapus satu per satu di buku catatan.');
  if (m === 'pengaruh') bersih();
  else TOKO[sub[m]]?.();
  notify('Meja sudah rapi lagi.');
}
/** Leaving an activity puts its things back. */
export function tinggalkan() {
  otot.set({ fase: 'siap' });
  gesek.set({ fase: 'siap' });
  jatuhan.set({ fase: 'siap', waktu: {} });
  pegas.set({ fase: 'siap' });
  paku.set({ jarak: 10, lekat: 0 });
  lintasan.set({ fase: 'siap' });
  rem.set({ fase: 'siap' });
  uji.set({ kini: null });
  kutub.set({ keadaan: 'jauh' });
  harian.set({ tutup: false });
  pilah.set({ pilih: null });
  bersih();
}
