import { createStore } from './createStore';
import { getUi, notify, setPandang } from './uiStore';
import * as T from '../math/pola';
import * as sfx from '../math/sfx';
import { sayText, stopSpeech } from '../math/speech';

/* ============================================================================
 * State and actions of the four modules.
 * ========================================================================== */

export interface Kalimat { judul: string }

/* A sound comes first, the narrator speaks after it; a new touch cancels what was still to be said. */
let nanti = 0;
function ucap(teks: string, tunda = 0) {
  clearTimeout(nanti);
  stopSpeech();
  if (tunda) nanti = window.setTimeout(() => sayText(teks), tunda);
  else sayText(teks);
}
function ajak(teks: string) {
  sfx.tap();
  notify(teks);
  ucap(teks);
}

/* ------------------------------------------------- 1. picture patterns */
export interface Gambar { arah: T.Arah; ke: number; benda: T.BendaId; /** what the child put into the last two cabinets; null = not touched yet */ isi: [T.Suku, T.Suku]; pilih: number; lensa: boolean; no: number }
export const gambarStore = createStore<Gambar>({ arah: 'besar', ke: 0, benda: 'kelereng', isi: [null, null], pilih: 3, lensa: false, no: 0 });
export const polaGambar = (s: Gambar) => T.GAMBAR[s.arah][s.ke];
export const sukuGambar = (s: Gambar): T.Suku[] => { const p = polaGambar(s); return [...T.suku(p.mulai, p.langkah, T.DIBERI), ...s.isi]; };
export function pilihGambar(arah: T.Arah, ke = 0) {
  sfx.balik();
  gambarStore.set({ arah, ke, isi: [null, null], pilih: 3, lensa: false });
  ucap(arah === 'besar' ? 'Pola membesar. Apa yang berubah dari gambar ke gambar?' : 'Pola mengecil. Apa yang berubah dari gambar ke gambar?', 300);
}
export function gantiBenda(benda: T.BendaId) {
  sfx.pop();
  gambarStore.set({ benda });
}
/** Puts `n` things into cabinet `j` (3 or 4). */
export function isiRak(j: number, n: number) {
  const s = gambarStore.get();
  const v = T.jepit(n, 0, T.MAKS_RAK);
  const lama = s.isi[j - T.DIBERI];
  if (v === lama) return;
  const isi: Gambar['isi'] = [...s.isi];
  isi[j - T.DIBERI] = v;
  if (v > (lama ?? 0)) sfx.jatuh(v - (lama ?? 0));
  else sfx.balik();
  gambarStore.set({ isi, pilih: j });
  const { langkah } = polaGambar(s);
  const baru = sukuGambar(gambarStore.get());
  if (T.lengkap(baru, langkah)) {
    gambarStore.set((q) => ({ no: q.no + 1, lensa: true }));
    window.setTimeout(sfx.lonceng, 500);
    return ucap(`Polanya teratur! ${T.kalimatAturan(langkah)}`, 900);
  }
  // the narrator waits until the child stops adding
  ucap(`Gambar ${j + 1}, ${v} ${T.BENDA[s.benda].toLowerCase()}.`, 700);
}
export const tambahRak = (d: number) => { const s = gambarStore.get(); isiRak(s.pilih, (s.isi[s.pilih - T.DIBERI] ?? 0) + d); };
export function ketukRak(j: number) {
  const s = gambarStore.get();
  if (j < T.DIBERI) return ucap(`Gambar ${j + 1}, ${sukuGambar(s)[j]} ${T.BENDA[s.benda].toLowerCase()}.`);
  if (s.pilih !== j) {
    sfx.tap();
    return gambarStore.set({ pilih: j });
  }
  tambahRak(1);
}
/** Copies the picture before the chosen one: the child then only changes what the rule says. */
export function tiru() {
  const s = gambarStore.get();
  const lalu = sukuGambar(s)[s.pilih - 1];
  if (lalu === null) return ajak(`Isi Gambar ${s.pilih} dulu, ya.`);
  isiRak(s.pilih, lalu);
}
export function kalimatGambar(s: Gambar): Kalimat {
  const { langkah } = polaGambar(s);
  const suku = sukuGambar(s);
  const d = T.lompatan(suku);
  const beda = T.janggal(suku, langkah);
  if (T.lengkap(suku, langkah)) return { judul: `Polanya teratur! Setiap gambar ${langkah < 0 ? 'berkurang' : 'bertambah'} ${Math.abs(langkah)}.` };
  if (beda >= 0) return { judul: T.kalimatBeda(langkah, d[beda]!) };
  if (s.lensa) return { judul: s.isi[0] === null ? `Setiap gambar ${langkah < 0 ? 'berkurang' : 'bertambah'} ${Math.abs(langkah)}. Lanjutkan Gambar 4!` : `Bagus, ${T.tanda(langkah)} lagi! Lanjutkan Gambar 5!` };
  return { judul: s.isi[0] === null ? 'Apa yang berubah? Lanjutkan Gambar 4 dan 5!' : 'Lanjutkan polanya!' };
}

/* ------------------------------------------------- 2. number patterns */
export interface Bilangan { arah: T.Arah; ke: number; n: number; isi: Record<number, T.Suku>; pilih: number | null; lensa: boolean; papan: boolean; /** changes when the ball starts jumping */ main: number; no: number }
const awalBilangan = (arah: T.Arah, ke: number) => { const p = T.BILANGAN[arah][ke]; return { arah, ke, n: T.UBIN_MIN, isi: Object.fromEntries(T.kosongAwal(p).map((i) => [i, null])) as Record<number, T.Suku>, pilih: T.kosongAwal(p)[0] }; };
export const bilanganStore = createStore<Bilangan>({ ...awalBilangan('besar', 0), lensa: true, papan: false, main: 0, no: 0 });
export const polaBilangan = (s: Bilangan) => T.BILANGAN[s.arah][s.ke];
export const sukuBilangan = (s: Bilangan): T.Suku[] => { const p = polaBilangan(s); return T.suku(p.mulai, p.langkah, s.n).map((v, i) => (i in s.isi ? s.isi[i] : v)); };
export function pilihBilangan(arah: T.Arah, ke = 0) {
  sfx.balik();
  bilanganStore.set({ ...awalBilangan(arah, ke), main: 0 });
  ucap(arah === 'besar' ? 'Pola membesar. Bilangan berapa berikutnya?' : 'Pola mengecil. Bilangan berapa berikutnya?', 300);
}
export function isiUbin(i: number, v: T.Suku) {
  const s = bilanganStore.get();
  if (!(i in s.isi) || s.isi[i] === v) return;
  const isi = { ...s.isi, [i]: v };
  const { langkah } = polaBilangan(s);
  if (v === null) sfx.balik(); else sfx.klik();
  const suku = sukuBilangan({ ...s, isi });
  bilanganStore.set({ isi, pilih: i, main: 0 });
  if (v === null) return;
  if (T.lengkap(suku, langkah)) {
    bilanganStore.set((q) => ({ no: q.no + 1, pilih: null }));
    window.setTimeout(sfx.lonceng, 300);
    return ucap(`Polanya teratur! ${T.kalimatAturan(langkah)}`, 800);
  }
  ucap(String(v), 500);
}
/** The steppers begin with the number before the gap. */
export function geserUbin(d: number) {
  const s = bilanganStore.get();
  if (s.pilih === null) return ajak('Ketuk ubin yang ingin diisi dulu, ya.');
  const suku = sukuBilangan(s);
  const dasar = suku[s.pilih] ?? [...suku.slice(0, s.pilih)].reverse().find((v) => v !== null) ?? 0;
  isiUbin(s.pilih, T.jepit(dasar + d));
}
export function ketukUbin(i: number) {
  const s = bilanganStore.get();
  if (!(i in s.isi)) return ucap(String(sukuBilangan(s)[i]));
  sfx.tap();
  bilanganStore.set({ pilih: i });
}
/** A loose tile, or a number on the chart, goes into the chosen gap. */
export function pakaiBilangan(v: number) {
  const s = bilanganStore.get();
  const di = Object.keys(s.isi).map(Number).find((i) => s.isi[i] === v);
  if (di !== undefined) return ketukUbin(di);
  const kosong = Object.keys(s.isi).map(Number).sort((a, b) => a - b).find((i) => s.isi[i] === null);
  const ke = s.pilih !== null && s.isi[s.pilih] === null ? s.pilih : (kosong ?? s.pilih);
  if (ke === null || ke === undefined) return ucap(String(v));
  isiUbin(ke, v);
}
/** Loose tile `v` was carried to gap `ke`, or away from the row (null). */
export function taruhUbin(v: number, ke: number | null) {
  const { isi } = bilanganStore.get();
  const dari = Object.keys(isi).map(Number).find((i) => isi[i] === v);
  if (dari === ke) return;
  if (dari !== undefined) isiUbin(dari, null);
  if (ke !== null) isiUbin(ke, v);
}
export function panjangkan() {
  const s = bilanganStore.get();
  if (s.n >= T.panjangMaks(polaBilangan(s))) return;
  sfx.pop();
  bilanganStore.set({ n: s.n + 1, isi: { ...s.isi, [s.n]: null }, pilih: s.n, main: 0 });
  ucap('Lanjutkan polanya!', 250);
}
/** The ball jumps over all tiles that are filled without a gap. */
export function mainkan() {
  const s = bilanganStore.get();
  const suku = sukuBilangan(s);
  const n = suku.indexOf(null) < 0 ? suku.length : suku.indexOf(null);
  bilanganStore.set({ main: s.main + 1 });
  ucap(suku.slice(0, n).join(', '));
}
export function kalimatBilangan(s: Bilangan): Kalimat {
  const { langkah } = polaBilangan(s);
  const suku = sukuBilangan(s);
  const beda = T.janggal(suku, langkah);
  if (beda >= 0) return { judul: T.kalimatBeda(langkah, T.lompatan(suku)[beda]!) };
  if (T.lengkap(suku, langkah)) return { judul: s.papan ? T.jejak(langkah) : `Polanya teratur! Setiap langkah ${langkah < 0 ? 'berkurang' : 'bertambah'} ${Math.abs(langkah)}.` };
  if (s.papan) return { judul: 'Bilangan mana yang mengikuti jejak ini?' };
  return { judul: s.pilih !== null && s.pilih < 4 ? 'Bilangan apa yang ada di antaranya?' : 'Bilangan berapa berikutnya?' };
}

/* ------------------------------------------------- 3. the mystery box */
export interface Misteri { soal: T.Misteri; nilai: number; maks: 20 | 100; lensa: boolean; /** the box has been opened once: the family of facts is shown */ buka: boolean; no: number }
export const misteriStore = createStore<Misteri>({ soal: T.SOAL[0], nilai: 4, maks: 20, lensa: false, buka: false, no: 0 });
/** The bar begins clearly too short. */
const nilaiAwal = (m: T.Misteri) => Math.max(1, Math.floor(T.jawab(m) * 0.45));
export function pakaiSoal(soal: T.Misteri) {
  sfx.balik();
  misteriStore.set({ soal, nilai: nilaiAwal(soal), buka: false, maks: soal.a + soal.b <= 20 ? 20 : 100 });
  ucap(`${T.tulisMisteri(soal, null)}?`, 300);
}
export const soalBaru = () => { const { maks, soal } = misteriStore.get(); let m = T.soalBaru(maks); while (m.a === soal.a) m = T.soalBaru(maks); pakaiSoal(m); };
export function gantiMaks(maks: 20 | 100) {
  if (misteriStore.get().maks === maks) return;
  misteriStore.set({ maks });
  soalBaru();
}
let ujung = 0;
export function setNilai(v: number, seret = false) {
  const s = misteriStore.get();
  const nilai = T.jepit(v, 0, 100);
  if (nilai === s.nilai) return;
  if (performance.now() - ujung > 45) { sfx.tap(); ujung = performance.now(); }
  misteriStore.set({ nilai });
  if (!seret) cekNilai();
}
/** Called when the finger lets go: does the bar fit? */
export function cekNilai() {
  const s = misteriStore.get();
  if (s.nilai !== T.jawab(s.soal)) return ucap(String(s.nilai), 600);
  misteriStore.set({ buka: true, no: s.no + 1 });
  sfx.buka();
  ucap(`Pas! ${T.tulisMisteri(s.soal, s.nilai)}.`, 700);
}
export const geserNilai = (d: number) => setNilai(misteriStore.get().nilai + d);
export function balikOperasi() {
  const s = misteriStore.get();
  const soal = T.kebalikan(s.soal);
  sfx.angkat();
  misteriStore.set({ soal });
  ucap(`${T.tulisMisteri(soal, s.nilai === T.jawab(soal) ? s.nilai : null)}. Batangnya tetap sama!`, 700);
}
export const pasMisteri = (s: Misteri) => s.nilai === T.jawab(s.soal);
export function kalimatMisteri(s: Misteri): Kalimat {
  const d = T.selisihBatang(s.soal, s.nilai);
  if (!d) return { judul: `Pas! ${T.tulisMisteri(s.soal, s.nilai)}` };
  if (s.lensa) return { judul: d > 0 ? `Batang ungu masih kurang ${d}.` : `Batang ungu kelebihan ${-d}.` };
  return { judul: d > 0 ? 'Batang ungu terlalu pendek. Panjangkan!' : 'Batang ungu terlalu panjang. Pendekkan!' };
}

/* ------------------------------------------------- 4. an own pattern */
export interface Kreasi { mulai: number; langkah: number; arah: T.Arah; benda: T.BendaId; tutup: number[]; lensa: boolean; papan: boolean }
export const kreasiStore = createStore<Kreasi>({ mulai: 3, langkah: 2, arah: 'besar', benda: 'bintang', tutup: [], lensa: true, papan: false }, 'polabilanglab_kreasi_v1', ({ mulai, langkah, arah, benda }) => ({ mulai, langkah, arah, benda }));
export const langkahKreasi = (s: Kreasi) => (s.arah === 'besar' ? s.langkah : -s.langkah);
export const sukuKreasi = (s: Kreasi) => T.suku(s.mulai, langkahKreasi(s), T.N_KREASI);
function ubahKreasi(p: Partial<Kreasi>) {
  const s = { ...kreasiStore.get(), ...p };
  const mulai = T.jepitMulai(s.mulai, s.arah);
  const langkah = Math.min(s.langkah, T.langkahMaks(mulai, s.arah));
  if (langkah < s.langkah) notify(`Supaya tetap di 0 sampai 100, aturannya menjadi ${s.arah === 'besar' ? '+' : '−'}${langkah}.`);
  kreasiStore.set({ ...s, mulai, langkah, tutup: [] });
  const baru = kreasiStore.get();
  ucap(sukuKreasi(baru).join(', '), 800);
}
export const geserMulai = (d: number) => { sfx.tap(); ubahKreasi({ mulai: kreasiStore.get().mulai + d }); };
export const setLangkah = (langkah: number) => { sfx.pop(); ubahKreasi({ langkah }); };
export function setArah(arah: T.Arah) {
  const s = kreasiStore.get();
  if (s.arah === arah) return;
  sfx.balik();
  // a small first number leaves no room to shrink: begin where the pattern ended
  const ujungnya = sukuKreasi(s)[T.N_KREASI - 1];
  ubahKreasi({ arah, mulai: (arah === 'kecil' ? s.mulai : 100 - s.mulai) < s.langkah * (T.N_KREASI - 1) ? ujungnya : s.mulai });
}
export const setBendaKreasi = (benda: T.BendaId) => { sfx.pop(); kreasiStore.set({ benda }); };
/** Hides a term behind a sheet of paper, at most two; a tap on the sheet lifts it. */
export function tutupSuku(i: number) {
  const s = kreasiStore.get();
  if (s.tutup.includes(i)) {
    sfx.buka();
    kreasiStore.set({ tutup: s.tutup.filter((q) => q !== i) });
    return ucap(String(sukuKreasi(s)[i]), 400);
  }
  if (s.tutup.length >= 2) return ajak('Cukup dua kotak rahasia. Buka satu dulu, ya.');
  sfx.angkat();
  kreasiStore.set({ tutup: [...s.tutup, i] });
}
export function kalimatKreasi(s: Kreasi): Kalimat {
  if (s.tutup.length) return { judul: 'Ajak temanmu menebak kotak rahasia!' };
  if (s.papan) return { judul: T.jejak(s.langkah) };
  return { judul: `Polaku: ${s.arah === 'besar' ? 'bertambah' : 'berkurang'} ${s.langkah} setiap langkah.` };
}

/* ------------------------------------------------- top right */
export const lensaMenyala = () => { const m = getUi().activeModule; return (m === 'gambar' ? gambarStore : m === 'bilangan' ? bilanganStore : m === 'misteri' ? misteriStore : kreasiStore).get().lensa; };
export function gantiLensa() {
  const m = getUi().activeModule;
  const lensa = !lensaMenyala();
  if (lensa) sfx.kilau(); else sfx.pop();
  if (m === 'gambar') { gambarStore.set({ lensa }); if (lensa) ucap(T.kalimatAturan(polaGambar(gambarStore.get()).langkah), 400); }
  else if (m === 'bilangan') { bilanganStore.set({ lensa }); if (lensa) ucap(T.kalimatAturan(polaBilangan(bilanganStore.get()).langkah), 400); }
  else if (m === 'misteri') { misteriStore.set({ lensa }); if (lensa) ucap(kalimatMisteri(misteriStore.get()).judul, 400); }
  else kreasiStore.set({ lensa });
}
export function gantiPapan() {
  const s = getUi().activeModule === 'kreasi' ? kreasiStore : bilanganStore;
  const papan = !s.get().papan;
  sfx.angkat();
  if (s === kreasiStore) kreasiStore.set({ papan }); else bilanganStore.set({ papan });
  if (papan) ucap('Papan bilangan 1 sampai 100.', 400);
}
export function resetMeja() {
  tinggalkan();
  sfx.balik();
  const m = getUi().activeModule;
  if (m === 'gambar') gambarStore.set({ isi: [null, null], pilih: 3, lensa: false });
  else if (m === 'bilangan') bilanganStore.set((s) => ({ ...awalBilangan(s.arah, s.ke), papan: false }));
  else if (m === 'misteri') misteriStore.set((s) => ({ nilai: nilaiAwal(s.soal), buka: false, lensa: false }));
  else kreasiStore.set({ mulai: 3, langkah: 2, arah: 'besar', tutup: [], papan: false, lensa: true });
  setPandang('depan');
}
/** The child goes to another activity: nothing keeps talking or playing. */
export function tinggalkan() {
  clearTimeout(nanti);
  stopSpeech();
  bilanganStore.set({ main: 0 });
}
