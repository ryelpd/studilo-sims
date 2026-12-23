import { createStore } from './createStore';
import { getUi, notify } from './uiStore';
import { AMAT, BENTUK, KEGIATAN, LANGIT, LENSA, SEMUA_WAKTU, WAKTU, cocok, lensaSelesai, pilihanWaktu, putar24, saran, tampak, waktuDari, waktuKegiatan, type AmatId, type Bentuk, type KegiatanId, type LangitId, type LensaId, type Waktu } from '../math/langit';
import { sayText, stopSpeech } from '../math/speech';
import * as sfx from '../math/sfx';

/* What lies on the table, per activity: state, what the child can do, and the sentence of the moment. */

export interface Kalimat { judul: string; baris?: string[] }
const suasana = (w: Waktu) => (w === 'malam' ? sfx.jangkrik() : w === 'pagi' ? sfx.kicau() : undefined);

/* ------------------------------------------------- 1 · the sky in 24 hours */
/** `jam` keeps counting past 24, so that time only turns back when the finger does. */
export const langitStore = createStore({ jam: 7, waktu: 'pagi' as Waktu, main: false, bentuk: 'sabit' as Bentuk, ketuk: null as LangitId | null, no: 0 });
/** The hour on the sky board right now; it changes in every frame, so it is no state. */
export const kini = { jam: 7 };
let narasi = 0;
function kabarWaktu(w: Waktu) {
  const s = langitStore.get();
  if (s.waktu === w) return;
  langitStore.set({ waktu: w, ketuk: null });
  suasana(w);
  clearTimeout(narasi);
  // while the finger still slides, wait with the sentence
  narasi = window.setTimeout(() => sayText(WAKTU[w].kalimat), 450);
}
/** The hour the sky shows right now (the scene calls this while time flows). */
export function jamTampil(j: number) {
  kini.jam = j;
  kabarWaktu(waktuDari(j));
}
/** Where time starts from: the day that is running, or the hour that was asked for last. */
const dasar = () => (langitStore.get().main ? kini.jam : langitStore.get().jam);
export function geserJam(j: number) {
  const jam = dasar();
  let d = putar24(j) - putar24(jam);
  d -= Math.round(d / 24) * 24;
  langitStore.set({ jam: jam + d, main: false });
}
/** To a part of the day; time always runs forwards. */
export function keWaktu(w: Waktu) {
  const { waktu } = langitStore.get();
  const jam = dasar();
  sfx.tap();
  if (waktu === w && Math.abs(putar24(jam) - WAKTU[w].jam) < 0.1) return sayText(WAKTU[w].kalimat);
  langitStore.set({ jam: jam + putar24(WAKTU[w].jam - jam), main: false });
}
export function putarHari() {
  const { main } = langitStore.get();
  langitStore.set({ main: !main, jam: main ? kini.jam : langitStore.get().jam });
  if (main) stopSpeech();
}
export function ketukLangit(id: LangitId) {
  sfx.lonceng();
  langitStore.set((s) => ({ ketuk: id, no: s.no + 1 }));
  clearTimeout(narasi);
  sayText(LANGIT[id].kalimat);
}
export function pilihBentuk(bentuk: Bentuk) {
  sfx.pop();
  langitStore.set((s) => ({ bentuk, ketuk: 'bulan', no: s.no + 1 }));
  sayText(BENTUK[bentuk].kalimat);
}
export function kalimatLangit(s = langitStore.get()): Kalimat {
  if (s.ketuk && tampak(kini.jam).includes(s.ketuk)) return { judul: LANGIT[s.ketuk].kalimat };
  return { judul: WAKTU[s.waktu].kalimat };
}

/* ------------------------------------------------- 2 · day beside night */
export const bandingStore = createStore({ lensa: 'benda' as LensaId, dilihat: [] as AmatId[], akhir: null as AmatId | null, no: 0 });
export function pilihLensa(lensa: LensaId) {
  sfx.tap();
  bandingStore.set({ lensa, akhir: null });
  sayText(LENSA[lensa].ajak);
}
export function amati(id: AmatId) {
  const { dilihat, lensa } = bandingStore.get();
  const baru = dilihat.includes(id) ? dilihat : [...dilihat, id];
  const tuntas = baru !== dilihat && lensaSelesai(lensa, baru);
  sfx.lonceng();
  bandingStore.set((s) => ({ dilihat: baru, akhir: id, no: s.no + 1 }));
  sayText(tuntas ? `${AMAT[id].kalimat} ${LENSA[lensa].simpulan}` : AMAT[id].kalimat);
}
export function kalimatBanding(s = bandingStore.get()): Kalimat {
  if (s.akhir) return { judul: AMAT[s.akhir].kalimat };
  return { judul: lensaSelesai(s.lensa, s.dilihat) ? LENSA[s.lensa].simpulan : LENSA[s.lensa].ajak };
}

/* ------------------------------------------------- 3 · what we do when */
export const MUAT = 6;
export const kegiatanStore = createStore({ di: {} as Partial<Record<KegiatanId, Waktu>>, akhir: null as KegiatanId | null, saran: null as { k: KegiatanId; w: Waktu } | null, pilih: null as KegiatanId | null, no: 0 });
export const isiJendela = (w: Waktu, di = kegiatanStore.get().di) => (Object.keys(di) as KegiatanId[]).filter((k) => di[k] === w);
export function taruhKegiatan(k: KegiatanId, w: Waktu | null) {
  const { di } = kegiatanStore.get();
  const lain = { ...di };
  delete lain[k];
  if (!w) {
    sfx.balik();
    return kegiatanStore.set({ di: lain, akhir: null, saran: null, pilih: null });
  }
  if (!cocok(k, w)) {
    sfx.balik();
    kegiatanStore.set({ di: lain, akhir: null, saran: { k, w }, pilih: null });
    return sayText(saran(k, w));
  }
  if (isiJendela(w, lain).length >= MUAT) {
    kegiatanStore.set({ di: lain, akhir: null, saran: null, pilih: null });
    return notify(`Jendela ${WAKTU[w].nama.toLowerCase()} sudah penuh.`);
  }
  sfx.lonceng();
  kegiatanStore.set((s) => ({ di: { ...lain, [k]: w }, akhir: k, saran: null, pilih: null, no: s.no + 1 }));
  sayText(KEGIATAN[k].kalimat[w]!);
}
/** A tap picks an activity up; the next tap on a window puts it there. */
export function ketukKegiatan(k: KegiatanId) {
  const { pilih, di } = kegiatanStore.get();
  if (pilih === k) return kegiatanStore.set({ pilih: null });
  sfx.angkat();
  kegiatanStore.set({ pilih: k, saran: null, akhir: null });
  sayText(di[k] ? KEGIATAN[k].kalimat[di[k]!]! : `${KEGIATAN[k].nama}. Kapan kita melakukannya?`);
}
export function ketukJendela(w: Waktu) {
  const { pilih } = kegiatanStore.get();
  if (pilih) return taruhKegiatan(pilih, w);
  sfx.pop();
  const n = isiJendela(w);
  sayText(n.length ? `${WAKTU[w].nama} hari: ${n.map((k) => KEGIATAN[k].kerja).join(', ')}.` : WAKTU[w].kalimat);
}
/** One thing goes to its usual window by itself. */
export function bantuKegiatan() {
  const { di, pilih } = kegiatanStore.get();
  const k = pilih && !di[pilih] ? pilih : (Object.keys(KEGIATAN) as KegiatanId[]).find((x) => !di[x]);
  if (k) taruhKegiatan(k, waktuKegiatan(k)[0]);
}
export function kalimatKegiatan(s = kegiatanStore.get()): Kalimat {
  if (s.saran) return { judul: `${KEGIATAN[s.saran.k].nama} biasanya pada ${waktuKegiatan(s.saran.k).join(' atau ')} hari. Yuk, pindahkan!` };
  if (s.pilih) return { judul: `${KEGIATAN[s.pilih].nama}. Kapan kita melakukannya?` };
  if (s.akhir && s.di[s.akhir]) return { judul: KEGIATAN[s.akhir].kalimat[s.di[s.akhir]!]! };
  return { judul: Object.keys(s.di).length === 12 ? 'Semua kegiatan sudah ada di jendelanya.' : 'Pilih kegiatan, lalu taruh di jendela waktunya.' };
}

/* ------------------------------------------------- 4 · my day */
export const harikuStore = createStore({ pilih: {} as Partial<Record<Waktu, KegiatanId>>, main: -1, akhir: null as Waktu | null, no: 0 });
export const lengkap = (p = harikuStore.get().pilih) => SEMUA_WAKTU.every((w) => p[w]);
export function pilihHariku(w: Waktu, k: KegiatanId) {
  hentikanHariku();
  sfx.lonceng();
  harikuStore.set((s) => ({ pilih: { ...s.pilih, [w]: k }, akhir: w, no: s.no + 1 }));
  sayText(KEGIATAN[k].kalimat[w]!);
}
/** A tap on a stand shows the next activity for that part of the day. */
export function gantiHariku(w: Waktu) {
  const daftar = pilihanWaktu(w);
  const kini = harikuStore.get().pilih[w];
  pilihHariku(w, daftar[(kini ? daftar.indexOf(kini) + 1 : 0) % daftar.length]);
}
let jadwal = 0;
export function hentikanHariku() {
  clearTimeout(jadwal);
  if (harikuStore.get().main < 0) return;
  stopSpeech();
  harikuStore.set({ main: -1 });
}
export function putarHariku() {
  const { pilih, main } = harikuStore.get();
  if (main >= 0) return hentikanHariku();
  const kosong = SEMUA_WAKTU.find((w) => !pilih[w]);
  if (kosong) {
    const t = `Pilih dulu kegiatan untuk ${WAKTU[kosong].nama.toLowerCase()} hari.`;
    notify(t);
    return sayText(t);
  }
  const langkah = (i: number) => {
    if (i > 3) {
      harikuStore.set({ main: -1 });
      sfx.lonceng();
      return sayText('Itulah hariku, dari pagi sampai malam!');
    }
    const w = SEMUA_WAKTU[i];
    harikuStore.set((s) => ({ main: i, akhir: w, no: s.no + 1 }));
    suasana(w);
    sayText(KEGIATAN[pilih[w]!].kalimat[w]!);
    jadwal = window.setTimeout(() => langkah(i + 1), 6800);
  };
  langkah(0);
}
export function kalimatHariku(s = harikuStore.get()): Kalimat {
  if (s.akhir && s.pilih[s.akhir]) return { judul: KEGIATAN[s.pilih[s.akhir]!].kalimat[s.akhir]! };
  return { judul: 'Pilih satu kegiatan untuk setiap waktu.' };
}

/* ------------------------------------------------- all of them */
export function resetMeja() {
  sfx.balik();
  stopSpeech();
  const m = getUi().activeModule;
  if (m === 'langit') langitStore.reset();
  if (m === 'banding') bandingStore.reset();
  if (m === 'kegiatan') kegiatanStore.reset();
  if (m === 'hariku') {
    hentikanHariku();
    harikuStore.reset();
  }
}
/** The child goes to another activity: nothing keeps talking or running. */
export function tinggalkan() {
  clearTimeout(narasi);
  stopSpeech();
  if (langitStore.get().main) langitStore.set({ main: false, jam: kini.jam });
  hentikanHariku();
}
