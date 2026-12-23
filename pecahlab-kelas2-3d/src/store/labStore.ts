import { createStore } from './createStore';
import { getUi, notify } from './uiStore';
import { sayText, stopSpeech } from '../math/speech';
import { angkat, balik, lonceng, nada, pop, potongan, tap } from '../math/sfx';
import { ANGKA, BACA, BENDA, JENIS, SEBUT, adil, besar, caraEmpat, diNampan, garisPotong, giliran, jepit, kalimatBagi, muatPiring, pindah, potong, samaBesar, type Arah, type Bagi, type BendaId, type Cara, type Garis, type JenisId } from '../math/pecahan';

/* What lies on the table in each of the four modules, and every action on it. */

const nama = (b: BendaId) => BENDA[b].nama.toLowerCase();

/* --- Modul 1: is it fair? ---------------------------------------------------- */
/** utuh → iris (the knife comes down) → potong → tumpuk (one piece flies) → cek (it lies on the other) */
interface AdilState { benda: BendaId; c: number; fase: 'utuh' | 'iris' | 'potong' | 'tumpuk' | 'cek' }
const ADIL0: AdilState = { benda: 'tart', c: -0.9, fase: 'utuh' };
export const adilStore = createStore<AdilState>(ADIL0, 'pecahlabk2_adil_v1', (s) => ({ benda: s.benda, c: s.c, fase: s.fase === 'iris' ? 'utuh' : s.fase === 'tumpuk' ? 'potong' : s.fase }));
export const useAdil = adilStore.use;
export const dua1 = (s: Pick<AdilState, 'benda' | 'c'>) => potong(s.benda, [{ a: 0, d: s.c }]);
export const sama1 = (s: Pick<AdilState, 'benda' | 'c'>) => samaBesar(dua1(s));
export function kalimat1(s: AdilState): { judul: string; suara: string } {
  if (s.fase === 'cek')
    return sama1(s)
      ? { judul: 'Sama besar! Setiap potong adalah setengah.', suara: `Sama besar! Ini adalah pecahan. Setiap potong adalah ${BACA[2]}.` }
      : { judul: 'Belum sama besar, jadi belum disebut setengah.', suara: 'Belum sama besar, jadi belum disebut setengah. Satukan kembali, lalu geser pisaunya.' };
  if (s.fase === 'potong') return { judul: 'Apakah kedua potongan sama besar?', suara: 'Apakah kedua potongan sama besar? Tekan Cek Sama Besar.' };
  if (s.fase === 'tumpuk') return { judul: 'Tumpuk, lalu lihat tepinya…', suara: 'Kita tumpuk, lalu lihat tepinya.' };
  return { judul: `Geser pisau, lalu potong ${nama(s.benda)}.`, suara: `Geser pisau, lalu potong ${nama(s.benda)}.` };
}
const ucap1 = () => sayText(kalimat1(adilStore.get()).suara);
export const pilih1 = (benda: BendaId) => {
  tap();
  adilStore.set({ benda, c: jepit(benda, adilStore.get().c || -0.9), fase: 'utuh' });
  sayText(BENDA[benda].nama);
};
export const geser1 = (x: number) => {
  const s = adilStore.get();
  const c = jepit(s.benda, x);
  if (s.fase !== 'utuh' || c === s.c) return;
  if (c === 0) tap();
  adilStore.set({ c });
};
export function langkah1(k: -1 | 1) {
  const s = adilStore.get();
  // from beside the middle one step lands on the middle, and from the middle well beside it
  const maju = s.c + k * 0.3;
  geser1(s.c && Math.sign(maju) !== Math.sign(s.c) ? 0 : maju);
  tap();
}
export const potong1 = () => {
  stopSpeech();
  adilStore.set({ fase: 'iris' });
};
export const terbelah1 = () => {
  potongan();
  adilStore.set({ fase: 'potong' });
  ucap1();
};
export const cek1 = () => {
  angkat();
  adilStore.set({ fase: 'tumpuk' });
};
export const mendarat1 = () => {
  if (adilStore.get().fase !== 'tumpuk') return;
  adilStore.set({ fase: 'cek' });
  if (sama1(adilStore.get())) lonceng();
  else pop();
  ucap1();
};
export const satukan1 = () => {
  balik();
  adilStore.set({ fase: 'utuh' });
};

/* --- Modul 2: one whole, halves and quarters ---------------------------------- */
interface UtuhState { benda: BendaId; arah: Arah; cara: Cara; /** parts that were asked for */ bagi: 1 | Bagi; /** cuts that the knife has made */ jadi: number; pilih: string | null; coba: string[] }
const UTUH0: UtuhState = { benda: 'pizza', arah: 'tegak', cara: 'silang', bagi: 1, jadi: 0, pilih: null, coba: [] };
export const utuhStore = createStore<UtuhState>(UTUH0, 'pecahlabk2_utuh_v1', (s) => ({ benda: s.benda, arah: s.arah, cara: s.cara, coba: s.coba, bagi: s.bagi, jadi: s.bagi === 1 ? 0 : garis2(s).length, pilih: s.pilih }));
export const useUtuh = utuhStore.use;
export const garis2 = (s: Pick<UtuhState, 'benda' | 'arah' | 'cara' | 'bagi'>): Garis[] => (s.bagi === 1 ? [] : garisPotong(s.benda, s.arah, s.bagi, s.cara));
export const memotong2 = (s: UtuhState) => s.jadi < garis2(s).length;
export function kalimat2(s: UtuhState): { judul: string; suara: string } {
  if (memotong2(s)) return { judul: 'Pisau memotong tepat sama besar…', suara: '' };
  if (s.bagi === 1) return { judul: `Ini satu ${nama(s.benda)} utuh.`, suara: `Ini satu ${nama(s.benda)} utuh.` };
  if (s.pilih) return { judul: `Satu bagian dari ${ANGKA[s.bagi]} bagian sama besar: ${SEBUT[s.bagi]}.`, suara: `${besar(BACA[s.bagi])}. Satu bagian dari ${ANGKA[s.bagi]} bagian sama besar.` };
  return { judul: `Dibagi ${ANGKA[s.bagi]} sama besar. Ketuk satu potong!`, suara: `Satu ${nama(s.benda)} dibagi ${ANGKA[s.bagi]} sama besar. Setiap potong adalah ${BACA[s.bagi]}. Ketuk satu potong.` };
}
const ucap2 = () => sayText(kalimat2(utuhStore.get()).suara);
export const pilihBenda2 = (benda: BendaId) => {
  tap();
  utuhStore.set((s) => ({ benda, bagi: 1, jadi: 0, pilih: null, cara: caraEmpat(benda, s.arah).includes(s.cara) ? s.cara : 'silang' }));
  ucap2();
};
export const arah2 = (arah: Arah) => {
  tap();
  // another direction starts again from the whole
  utuhStore.set({ arah, cara: 'silang', bagi: 1, jadi: 0, pilih: null });
};
export const cara2 = (cara: Cara) => {
  tap();
  utuhStore.set((s) => (s.bagi === 4 ? { cara, bagi: 2, jadi: 1, pilih: null } : { cara }));
};
export function potong2() {
  const s = utuhStore.get();
  if (memotong2(s)) return;
  if (s.bagi === 2 && !caraEmpat(s.benda, s.arah).length) {
    const t = `${BENDA[s.benda].nama} miring sulit dibagi empat. Satukan, lalu coba Tegak atau Mendatar.`;
    notify(t);
    return sayText(t);
  }
  stopSpeech();
  utuhStore.set({ bagi: s.bagi === 1 ? 2 : 4, pilih: null });
}
export function terbelah2() {
  potongan();
  utuhStore.set((s) => ({ jadi: s.jadi + 1 }));
  const s = utuhStore.get();
  if (memotong2(s)) return;
  const cara = `${s.benda}:${s.bagi}:${s.bagi === 2 ? s.arah : `${s.arah}-${s.cara}`}`;
  if (!s.coba.includes(cara)) utuhStore.set({ coba: [...s.coba, cara] });
  ucap2();
}
export const ketuk2 = (id: string) => {
  const s = utuhStore.get();
  if (s.bagi === 1 || memotong2(s)) return;
  if (s.pilih === id) {
    balik();
    return utuhStore.set({ pilih: null });
  }
  angkat();
  utuhStore.set({ pilih: id });
  ucap2();
};
export const satukan2 = () => {
  balik();
  utuhStore.set({ bagi: 1, jadi: 0, pilih: null });
};

/* --- Modul 3: sharing a set ----------------------------------------------------- */
interface KumpulState { jenis: JenisId; n: number; piring: Bagi; isi: number[][]; otomatis: boolean }
const kosongkan = (p: Bagi): number[][] => Array.from({ length: p }, () => []);
const KUMPUL0: KumpulState = { jenis: 'donat', n: 8, piring: 2, isi: kosongkan(2), otomatis: false };
export const kumpulStore = createStore<KumpulState>(KUMPUL0, 'pecahlabk2_kumpul_v1', (s) => ({ jenis: s.jenis, n: s.n, piring: s.piring, isi: s.isi }));
export const useKumpul = kumpulStore.use;
export function kalimat3(s: KumpulState): { judul: string; suara: string; adil: boolean } {
  const j = JENIS[s.jenis].nama;
  const sisa = diNampan(s.isi, s.n).length;
  if (adil(s.isi, s.n)) return { judul: kalimatBagi(s.n, s.piring, s.jenis), suara: `Sama banyak! ${kalimatBagi(s.n, s.piring, s.jenis)}`, adil: true };
  if (!sisa) {
    const t = s.n % s.piring ? `${s.n} ${j} belum bisa dibagi rata ke ${s.piring} piring.` : 'Belum sama banyak. Ayo pindahkan!';
    return { judul: t, suara: t, adil: false };
  }
  return { judul: sisa === s.n ? `Bagikan ${s.n} ${j} ke ${s.piring} piring sama banyak.` : `Masih ada ${sisa} ${j} di nampan.`, suara: `Bagikan ${s.n} ${j} ke ${s.piring} piring sama banyak.`, adil: false };
}
const ucap3 = () => sayText(kalimat3(kumpulStore.get()).suara);
let jam3 = 0;
const berhenti3 = () => {
  clearTimeout(jam3);
  if (kumpulStore.get().otomatis) kumpulStore.set({ otomatis: false });
};
export function atur3(p: Partial<Pick<KumpulState, 'jenis' | 'n' | 'piring'>>) {
  berhenti3();
  tap();
  const s = { ...kumpulStore.get(), ...p };
  kumpulStore.set({ ...p, isi: kosongkan(s.piring) });
  ucap3();
}
/** Moves thing `i` to a plate (`null`: back to the tray). */
export function pindah3(i: number, ke: number | null) {
  const s = kumpulStore.get();
  if (ke !== null && !s.isi[ke].includes(i) && s.isi[ke].length >= muatPiring(s.piring)) return notify('Piring ini sudah penuh.');
  const isi = pindah(s.isi, i, ke);
  kumpulStore.set({ isi });
  if (ke === null) return balik();
  nada(isi[ke].length - 1);
  if (diNampan(isi, s.n).length) return;
  if (adil(isi, s.n)) window.setTimeout(lonceng, 450);
  ucap3();
}
export function ketuk3(i: number) {
  berhenti3();
  const s = kumpulStore.get();
  pindah3(i, s.isi.some((p) => p.includes(i)) ? null : giliran(s.isi));
}
/** One for each plate in turn, until the tray is empty. */
export function bagikan3() {
  const s = kumpulStore.get();
  if (s.otomatis) return berhenti3();
  if (!diNampan(s.isi, s.n).length) kumpulStore.set({ isi: kosongkan(s.piring) });
  stopSpeech();
  kumpulStore.set({ otomatis: true });
  const satu = () => {
    const v = kumpulStore.get();
    const sisa = diNampan(v.isi, v.n);
    if (!v.otomatis || !sisa.length) return kumpulStore.set({ otomatis: false });
    pindah3(sisa[0], giliran(v.isi));
    if (sisa.length === 1) kumpulStore.set({ otomatis: false });
    else jam3 = window.setTimeout(satu, 430);
  };
  jam3 = window.setTimeout(satu, 120);
}

/* --- Modul 4: 1/2 next to 1/4 ----------------------------------------------------- */
interface BandingState { benda: BendaId; /** quarters that lie on the half */ atas: 0 | 1 | 2; /** the last one is still in the air */ terbang: boolean }
const BANDING0: BandingState = { benda: 'tart', atas: 0, terbang: false };
export const bandingStore = createStore<BandingState>(BANDING0, 'pecahlabk2_banding_v1', (s) => ({ benda: s.benda, atas: s.terbang ? 0 : s.atas }));
export const useBanding = bandingStore.use;
export function kalimat4(s: BandingState): { judul: string; suara: string } {
  if (s.terbang) return { judul: 'Seperempat ditumpuk di atas setengah…', suara: '' };
  if (s.atas === 0) return { judul: 'Mana yang lebih besar: setengah atau seperempat?', suara: 'Mana yang lebih besar, setengah atau seperempat? Tekan Tumpuk Bandingkan.' };
  if (s.atas === 1) return { judul: 'Setengah lebih besar daripada seperempat.', suara: 'Setengah lebih besar daripada seperempat. Lihat, masih ada bagian yang belum tertutup.' };
  return { judul: 'Dua potong seperempat sama besar dengan setengah!', suara: 'Dua potong seperempat sama besar dengan setengah!' };
}
const ucap4 = () => sayText(kalimat4(bandingStore.get()).suara);
export const pilih4 = (benda: BendaId) => {
  tap();
  bandingStore.set({ benda, atas: 0, terbang: false });
  sayText(BENDA[benda].nama);
};
export const tumpuk4 = () => {
  const s = bandingStore.get();
  if (s.terbang || s.atas === 2) return;
  stopSpeech();
  angkat();
  bandingStore.set({ atas: (s.atas + 1) as 1 | 2, terbang: true });
};
export const mendarat4 = () => {
  if (!bandingStore.get().terbang) return;
  bandingStore.set({ terbang: false });
  if (bandingStore.get().atas === 2) lonceng();
  else pop();
  ucap4();
};
export const kembali4 = () => {
  balik();
  bandingStore.set({ atas: 0, terbang: false });
};

/* --- all --------------------------------------------------------------------------- */
/** Sentence of the open module, and the fraction it is about. */
export function ringkasan(): { judul: string; pecah: Bagi[] } {
  const m = getUi().activeModule;
  if (m === 'adil') {
    const s = adilStore.get();
    return { judul: kalimat1(s).judul, pecah: s.fase === 'cek' && sama1(s) ? [2] : [] };
  }
  if (m === 'utuh') {
    const s = utuhStore.get();
    return { judul: kalimat2(s).judul, pecah: s.bagi === 1 || memotong2(s) ? [] : [s.bagi] };
  }
  if (m === 'kumpulan') {
    const k = kalimat3(kumpulStore.get());
    return { judul: k.judul, pecah: k.adil ? [kumpulStore.get().piring] : [] };
  }
  return { judul: kalimat4(bandingStore.get()).judul, pecah: [2, 4] };
}
export function resetMeja() {
  stopSpeech();
  const m = getUi().activeModule;
  if (m === 'adil') satukan1();
  else if (m === 'utuh') satukan2();
  else if (m === 'kumpulan') {
    berhenti3();
    kumpulStore.set((s) => ({ isi: kosongkan(s.piring) }));
    balik();
  } else kembali4();
}
/** Leaving an activity: nothing keeps moving. */
export function tinggalkan() {
  stopSpeech();
  berhenti3();
  const a = adilStore.get().fase;
  if (a === 'iris' || a === 'tumpuk') adilStore.set({ fase: a === 'iris' ? 'utuh' : 'potong' });
  const u = utuhStore.get();
  if (memotong2(u)) utuhStore.set({ bagi: 1, jadi: 0 });
  if (bandingStore.get().terbang) bandingStore.set({ atas: 0, terbang: false });
}
