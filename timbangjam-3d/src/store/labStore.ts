import { createStore } from './createStore';
import { getUi, notify } from './uiStore';
import { sayText, stopSpeech } from '../math/speech';
import { angkat, balik, lonceng, nada, pop, siul, tap } from '../math/sfx';
import { BARANG, SATUAN, URUT, banding, besar, kalimatBerat, kalimatUkur, kecil, persediaan, salahUrut, type BarangId, type SatuanId, type SetId, type UrutId } from '../math/berat';
import { KEGIATAN, URUT_LAMA, bagianHari, cocok, digital, jarum, kalimatLama, kata, kePas, lamanya, putarHari, sebut, sedang, type KegiatanId, type UrutLamaId } from '../math/jam';

/* What stands on the table in every activity, and every action on it. `tenang` is false while the
   balance still swings: the sentence and the narrator wait until it shows the answer. */

export type Kalimat = { judul: string; suara: string };
const sama = (t: string): Kalimat => ({ judul: t, suara: t });

/** One thing per place; what stood there goes to where the new one came from. */
export type Letak = Record<string, string | null>;
function pindahLetak(l: Letak, id: string, ke: string | null): Letak {
  const isi = ke && Object.keys(l).find((k) => l[k] === ke && k !== id);
  return { ...l, ...(isi ? { [isi]: l[id] } : {}), [id]: ke };
}
const TANGGA = ['t0', 't1', 't2'];
const kosong = (l: Letak, p: string[]) => p.find((t) => !Object.values(l).includes(t));
/** The three in the order of the steps, once all of them stand there. */
export const diTangga = (l: Letak): string[] | null => {
  const n = TANGGA.map((t) => Object.keys(l).find((k) => l[k] === t));
  return n.every(Boolean) ? (n as string[]) : null;
};
const rumah = (isi: string[]): Letak => Object.fromEntries(isi.map((k) => [k, null]));

/* --- Modul 1a: two pans ------------------------------------------------------- */
interface TimbangState { set: SetId; kiri: BarangId[]; kanan: BarangId[]; tenang: boolean }
const TIMBANG0: TimbangState = { set: 'buah', kiri: ['semangka'], kanan: ['stroberi'], tenang: true };
export const MUAT = 2;
export const timbangStore = createStore<TimbangState>(TIMBANG0, 'timbangjam_timbang_v1', (s) => ({ set: s.set, kiri: s.kiri, kanan: s.kanan }));
export const useTimbang = timbangStore.use;
export const kalimatTimbang = (s: TimbangState): Kalimat => (s.tenang || !(s.kiri.length + s.kanan.length) ? sama(kalimatBerat(s.kiri, s.kanan)) : { judul: 'Lihat, piring mana yang turun?', suara: '' });
export const pilihSet = (set: SetId) => {
  tap();
  timbangStore.set({ set, kiri: [], kanan: [], tenang: true });
  sayText(kalimatBerat([], []));
};
export function pindahTimbang(id: BarangId, ke: string | null) {
  const s = timbangStore.get();
  const dari = s.kiri.includes(id) ? 'kiri' : s.kanan.includes(id) ? 'kanan' : null;
  if (ke === dari) return;
  if (ke && s[ke as 'kiri'].length >= MUAT) return notify('Piring ini sudah penuh. Ambil satu dulu.');
  const buang = (l: BarangId[]) => l.filter((x) => x !== id);
  if (ke) angkat();
  else balik();
  stopSpeech();
  timbangStore.set({ kiri: ke === 'kiri' ? [...buang(s.kiri), id] : buang(s.kiri), kanan: ke === 'kanan' ? [...buang(s.kanan), id] : buang(s.kanan), tenang: false });
}
export function ketukTimbang(id: BarangId) {
  const s = timbangStore.get();
  if (s.kiri.includes(id) || s.kanan.includes(id)) return pindahTimbang(id, null);
  pindahTimbang(id, s.kiri.length > s.kanan.length ? 'kanan' : 'kiri');
}
export const kosongkanTimbang = () => {
  balik();
  stopSpeech();
  timbangStore.set({ kiri: [], kanan: [], tenang: false });
};
export function tenangTimbang() {
  const s = timbangStore.get();
  if (s.tenang) return;
  timbangStore.set({ tenang: true });
  if (!s.kiri.length && !s.kanan.length) return;
  if (banding(s.kiri, s.kanan) === 'sama') lonceng();
  sayText(kalimatTimbang(timbangStore.get()).suara);
}

/* --- Modul 1b: from light to heavy ------------------------------------------------- */
interface UrutState { set: UrutId; letak: Letak; tenang: boolean }
export const urutStore = createStore<UrutState>({ set: 'buah', letak: rumah(URUT.buah.isi), tenang: true }, 'timbangjam_urut_v1', (s) => ({ set: s.set, letak: s.letak }));
export const useUrut = urutStore.use;
export const diPiring = (l: Letak, p: 'kiri' | 'kanan') => Object.keys(l).filter((k) => l[k] === p) as BarangId[];
export function kalimatUrut(s: UrutState): Kalimat & { benar?: boolean } {
  const u = diTangga(s.letak) as BarangId[] | null;
  if (u) {
    const x = salahUrut(u.map((k) => BARANG[k].w));
    return x ? { ...sama(`Coba timbang lagi ${kecil(u[x[0]])} dan ${kecil(u[x[1]])}.`), benar: false } : { ...sama(`Teringan ${kecil(u[0])}, lalu ${kecil(u[1])}, terberat ${kecil(u[2])}.`), benar: true };
  }
  const [a, b] = [diPiring(s.letak, 'kiri'), diPiring(s.letak, 'kanan')];
  if (a.length && b.length) return s.tenang ? sama(kalimatBerat(a, b)) : { judul: 'Lihat, piring mana yang turun?', suara: '' };
  return { judul: 'Timbang dua-dua, lalu urutkan di tangga.', suara: 'Timbang dua-dua, lalu urutkan di tangga, dari yang teringan sampai yang terberat.' };
}
export const pilihUrut = (set: UrutId) => {
  tap();
  urutStore.set({ set, letak: rumah(URUT[set].isi), tenang: true });
  sayText(kalimatUrut(urutStore.get()).suara);
};
export function pindahUrut(id: string, ke: string | null) {
  const s = urutStore.get();
  if (s.letak[id] === ke) return;
  if (ke) angkat();
  else balik();
  stopSpeech();
  const letak = pindahLetak(s.letak, id, ke);
  urutStore.set({ letak, tenang: false });
}
export function ketukUrut(id: string) {
  const { letak } = urutStore.get();
  const di = letak[id];
  if (di && TANGGA.includes(di)) return pindahUrut(id, null);
  pindahUrut(id, (di ? undefined : kosong(letak, ['kiri', 'kanan'])) ?? kosong(letak, TANGGA) ?? null);
}
export function tenangUrut() {
  const s = urutStore.get();
  if (s.tenang) return;
  urutStore.set({ tenang: true });
  const k = kalimatUrut(urutStore.get());
  if (k.benar) lonceng();
  if (k.benar !== undefined || (diPiring(s.letak, 'kiri').length && diPiring(s.letak, 'kanan').length)) sayText(k.suara);
}

/* --- Modul 2: how many units ----------------------------------------------------------- */
interface UkurState { benda: BarangId; satuan: SatuanId; /** units on the right pan, in the order they came */ di: number[]; tenang: boolean; hasil: Partial<Record<BarangId, Partial<Record<SatuanId, number>>>> }
export const ukurStore = createStore<UkurState>({ benda: 'semangka', satuan: 'kubus', di: [], tenang: true, hasil: {} }, 'timbangjam_ukur_v1', (s) => ({ benda: s.benda, satuan: s.satuan, di: s.di, hasil: s.hasil }));
export const useUkur = ukurStore.use;
export function kalimatUkuran(s: UkurState): Kalimat & { pas: boolean } {
  const k = kalimatUkur(s.benda, s.satuan, s.di.length);
  if (!s.tenang && s.di.length) return { judul: `${s.di.length} ${SATUAN[s.satuan].nama}…`, suara: '', pas: false };
  return { judul: k.judul, pas: k.pas, suara: k.pas ? `Seimbang! Berat ${kecil(s.benda)} sama dengan ${kata(s.di.length)} ${SATUAN[s.satuan].nama}.` : k.judul.replace(/\d+/g, (n) => kata(+n)) };
}
export function aturUkur(p: Partial<Pick<UkurState, 'benda' | 'satuan'>>) {
  tap();
  ukurStore.set({ ...p, di: [], tenang: false });
  sayText(kalimatUkuran({ ...ukurStore.get(), tenang: true }).suara);
}
export function pindahSatuan(i: number, ke: string | null) {
  const s = ukurStore.get();
  if (s.di.includes(i) === !!ke) return;
  stopSpeech();
  if (ke) angkat();
  else balik();
  ukurStore.set({ di: ke ? [...s.di, i] : s.di.filter((x) => x !== i), tenang: false });
}
export const ketukSatuan = (i: number) => pindahSatuan(i, ukurStore.get().di.includes(i) ? null : 'kanan');
export function tambahSatuan() {
  const s = ukurStore.get();
  const i = Array.from({ length: persediaan(s.benda, s.satuan) }, (_, k) => k).find((k) => !s.di.includes(k));
  if (i === undefined) return notify('Semua sudah di piring.');
  pindahSatuan(i, 'kanan');
}
export const ambilSatuan = () => {
  const { di } = ukurStore.get();
  if (di.length) pindahSatuan(di[di.length - 1], null);
};
export function tenangUkur() {
  const s = ukurStore.get();
  if (s.tenang) return;
  ukurStore.set({ tenang: true });
  if (!s.di.length) return;
  const k = kalimatUkuran(ukurStore.get());
  if (k.pas) {
    lonceng();
    ukurStore.set({ hasil: { ...s.hasil, [s.benda]: { ...s.hasil[s.benda], [s.satuan]: s.di.length } } });
  }
  sayText(k.suara);
}

/* --- Modul 3a: turning the hands ---------------------------------------------------------- */
export type Langkah = 60 | 30 | 5;
interface JamState { t: number; langkah: Langkah; main: boolean }
export const jamStore = createStore<JamState>({ t: 420, langkah: 30, main: false }, 'timbangjam_jam_v1', (s) => ({ t: s.t, langkah: s.langkah }));
export const useJam = jamStore.use;
/** While a whole day runs past, only the part of the day and what the child does then. */
export const kalimatJam = (s: Pick<JamState, 't' | 'main'>): Kalimat => (s.main ? { judul: `${besar(bagianHari(s.t))}: ${KEGIATAN[sedang(s.t)].nama.toLowerCase()}`, suara: '' } : sama(besar(sebut(s.t))));
const ucapJam = () => sayText(kalimatJam(jamStore.get()).suara);
export const berhentiJam = () => {
  if (!jamStore.get().main) return;
  jamStore.set((s) => ({ main: false, t: kePas(s.t, s.langkah) }));
  ucapJam();
};
export function geserJam(d: number) {
  tap();
  jamStore.set((s) => ({ main: false, t: putarHari(s.t + d) }));
  ucapJam();
}
/** From the finger on the clock: no words until it lets go. */
export const seretJam = (t: number) => {
  const s = jamStore.get();
  const v = kePas(t, s.langkah);
  if (v !== s.t || s.main) jamStore.set({ t: v, main: false });
};
export const lepasJam = ucapJam;
export const langkahJam = (langkah: Langkah) => {
  tap();
  jamStore.set((s) => ({ langkah, t: kePas(s.t, langkah), main: false }));
};
export const keKegiatan = (k: KegiatanId) => {
  siul();
  jamStore.set({ t: KEGIATAN[k].mulai, main: false });
  sayText(`${KEGIATAN[k].nama}, ${sebut(KEGIATAN[k].mulai)}.`);
};
export const putarSehari = () => {
  if (jamStore.get().main) return berhentiJam();
  stopSpeech();
  siul();
  jamStore.set({ main: true });
};

/* --- Modul 3b: writing the time -------------------------------------------------------------- */
const SOAL = [420, 510, 900, 330, 720, 1170, 600, 990, 1200, 690];
interface TulisState { no: number; j: number; m: number; cek: 'belum' | 'cocok' | 'beda' }
export const tulisStore = createStore<TulisState>({ no: 0, j: 12, m: 0, cek: 'belum' }, 'timbangjam_tulis_v1', (s) => ({ no: s.no, j: s.j, m: s.m, cek: s.cek }));
export const useTulis = tulisStore.use;
export const soal = (s: Pick<TulisState, 'no'>) => SOAL[s.no % SOAL.length];
export const tulisan = (s: Pick<TulisState, 'j' | 'm'>) => digital((s.j % 24) * 60 + s.m);
export function kalimatTulis(s: TulisState): Kalimat {
  const t = soal(s);
  if (s.cek === 'cocok') return { judul: `Cocok! ${tulisan(s)}, ${sebut(t)}.`, suara: `Cocok! ${besar(sebut(t))}.` };
  if (s.cek === 'beda') {
    const h = Math.floor(jarum(t).pendek / 30) || 12;
    if (h !== s.j % 12 && !(h === 12 && s.j === 12)) return sama(t % 60 ? `Jarum pendek sudah lewat angka ${h}.` : `Lihat jarum pendek merah: tepat di angka ${h}.`);
    return sama(t % 60 ? 'Jarum panjang di angka 6, artinya 30 menit.' : 'Jarum panjang di angka 12, artinya 00 menit.');
  }
  return { judul: 'Lihat jarumnya, lalu tulis waktunya.', suara: 'Lihat jarumnya, lalu tulis waktunya.' };
}
export const ubahTulis = (dj: number, dm: number) => {
  tap();
  tulisStore.set((s) => ({ j: ((s.j - 1 + dj + 12) % 12) + 1, m: (s.m + dm + 60) % 60, cek: 'belum' }));
};
export const cekTulis = () => {
  const s = tulisStore.get();
  const ok = cocok(soal(s), (s.j % 12) * 60 + s.m);
  tulisStore.set({ cek: ok ? 'cocok' : 'beda' });
  if (ok) lonceng();
  else pop();
  sayText(kalimatTulis(tulisStore.get()).suara);
};
export const jamLain = () => {
  siul();
  tulisStore.set((s) => ({ no: (s.no + 1) % SOAL.length, j: 12, m: 0, cek: 'belum' }));
  sayText(kalimatTulis(tulisStore.get()).suara);
};

/* --- Modul 4a: which one takes longer ------------------------------------------------------------ */
export type Fase = 'siap' | 'jalan' | 'selesai';
interface LamaState { a: KegiatanId; b: KegiatanId; fase: Fase }
export const lamaStore = createStore<LamaState>({ a: 'membaca', b: 'bola', fase: 'siap' }, 'timbangjam_lama_v1', (s) => ({ a: s.a, b: s.b, fase: s.fase === 'jalan' ? 'siap' : s.fase }));
export const useLama = lamaStore.use;
export function kalimatLamanya(s: LamaState): Kalimat {
  const [x, y] = [KEGIATAN[s.a], KEGIATAN[s.b]];
  if (s.fase === 'jalan') return { judul: 'Pasir siapa yang habis lebih dulu?', suara: '' };
  if (s.fase === 'siap') return sama(`Mana yang lebih lama: ${x.nama.toLowerCase()} atau ${y.nama.toLowerCase()}?`);
  return { judul: kalimatLama(s.a, s.b), suara: `${x.nama} ${lamanya(x.lama, true)}. ${y.nama} ${lamanya(y.lama, true)}. ${kalimatLama(s.a, s.b)}` };
}
export const pilihLama = (p: Partial<Pick<LamaState, 'a' | 'b'>>) => {
  tap();
  const s = lamaStore.get();
  const n = { ...s, ...p };
  // the same activity on both sides: they change places
  if (n.a === n.b) Object.assign(n, p.a ? { b: s.a } : { a: s.b });
  lamaStore.set({ a: n.a, b: n.b, fase: 'siap' });
  sayText(kalimatLamanya(lamaStore.get()).suara);
};
export const putarLama = () => {
  stopSpeech();
  siul();
  lamaStore.set({ fase: 'jalan' });
};
export const selesaiLama = () => {
  if (lamaStore.get().fase !== 'jalan') return;
  lamaStore.set({ fase: 'selesai' });
  lonceng();
  sayText(kalimatLamanya(lamaStore.get()).suara);
};
export const ulangLama = () => {
  balik();
  lamaStore.set({ fase: 'siap' });
};

/* --- Modul 4b: from short to long ------------------------------------------------------------------- */
interface UrutLamaState { set: UrutLamaId; letak: Letak; fase: Fase }
export const urutLamaStore = createStore<UrutLamaState>({ set: 'pagi', letak: rumah(URUT_LAMA.pagi.isi), fase: 'siap' }, 'timbangjam_urutlama_v1', (s) => ({ set: s.set, letak: s.letak, fase: s.fase === 'jalan' ? 'siap' : s.fase }));
export const useUrutLama = urutLamaStore.use;
export function kalimatUrutLama(s: UrutLamaState): Kalimat & { benar?: boolean } {
  if (s.fase === 'jalan') return { judul: 'Pasir siapa yang habis lebih dulu?', suara: '' };
  const u = diTangga(s.letak) as KegiatanId[] | null;
  const n = (k: KegiatanId) => KEGIATAN[k].nama.toLowerCase();
  if (u) {
    const x = salahUrut(u.map((k) => KEGIATAN[k].lama));
    return x ? { ...sama(`Lihat pasirnya lagi: ${n(u[x[0]])} dan ${n(u[x[1]])}.`), benar: false } : { ...sama(`Tersebentar ${n(u[0])}, lalu ${n(u[1])}, terlama ${n(u[2])}.`), benar: true };
  }
  return s.fase === 'siap' ? sama('Putar waktu, lalu urutkan di tangga.') : { judul: 'Urutkan dari yang tersebentar.', suara: 'Sekarang urutkan di tangga, dari yang tersebentar sampai yang terlama.' };
}
export const pilihUrutLama = (set: UrutLamaId) => {
  tap();
  urutLamaStore.set({ set, letak: rumah(URUT_LAMA[set].isi), fase: 'siap' });
  sayText(kalimatUrutLama(urutLamaStore.get()).suara);
};
export function pindahUrutLama(id: string, ke: string | null) {
  const s = urutLamaStore.get();
  if (s.letak[id] === ke) return;
  if (ke) nada(+ke[1]);
  else balik();
  urutLamaStore.set({ letak: pindahLetak(s.letak, id, ke) });
  const k = kalimatUrutLama(urutLamaStore.get());
  if (k.benar === undefined) return;
  if (k.benar) window.setTimeout(lonceng, 450);
  sayText(k.suara);
}
export const ketukUrutLama = (id: string) => {
  const { letak } = urutLamaStore.get();
  pindahUrutLama(id, letak[id] ? null : (kosong(letak, TANGGA) ?? null));
};
export const putarUrutLama = () => {
  stopSpeech();
  siul();
  urutLamaStore.set({ fase: 'jalan' });
};
export const selesaiUrutLama = () => {
  if (urutLamaStore.get().fase !== 'jalan') return;
  urutLamaStore.set({ fase: 'selesai' });
  lonceng();
  sayText(kalimatUrutLama(urutLamaStore.get()).suara);
};

/* --- all ----------------------------------------------------------------------------------------------- */
/** Sentence of the open activity, and the few words that are printed large on the card. */
export function ringkasan(): { judul: string; besar: string[] } {
  const u = getUi();
  const sub = u.sub[u.activeModule];
  if (sub === 'timbang') {
    const s = timbangStore.get();
    const b = banding(s.kiri, s.kanan);
    return { judul: kalimatTimbang({ ...s, tenang: true }).judul, besar: b === 'sama' ? ['sama', 'berat'] : b === 'kiri' || b === 'kanan' ? ['lebih berat:', (b === 'kiri' ? s.kiri : s.kanan).map(kecil).join(' + ')] : [] };
  }
  if (sub === 'urutberat') {
    const s = urutStore.get();
    const k = kalimatUrut({ ...s, tenang: true });
    return { judul: k.judul, besar: k.benar ? (diTangga(s.letak) as BarangId[]).map((x, i) => `${i + 1}. ${kecil(x)}`) : [] };
  }
  if (sub === 'ukur') {
    const s = ukurStore.get();
    return { judul: kalimatUkuran({ ...s, tenang: true }).judul, besar: s.di.length ? [String(s.di.length), SATUAN[s.satuan].nama] : [] };
  }
  if (sub === 'putar') return { judul: besar(sebut(jamStore.get().t)), besar: [digital(jamStore.get().t)] };
  if (sub === 'tulis') return { judul: kalimatTulis(tulisStore.get()).judul, besar: [tulisan(tulisStore.get())] };
  if (sub === 'banding') {
    const s = lamaStore.get();
    return { judul: kalimatLamanya(s).judul, besar: s.fase === 'selesai' ? [s.a, s.b].flatMap((k) => [`${KEGIATAN[k].nama}:`, lamanya(KEGIATAN[k].lama)]) : [] };
  }
  const s = urutLamaStore.get();
  const k = kalimatUrutLama(s);
  return { judul: k.judul, besar: k.benar ? (diTangga(s.letak) as KegiatanId[]).map((x, i) => `${i + 1}. ${KEGIATAN[x].nama.toLowerCase()}`) : [] };
}
export function resetMeja() {
  stopSpeech();
  const u = getUi();
  const sub = u.sub[u.activeModule];
  if (sub === 'timbang') return kosongkanTimbang();
  balik();
  if (sub === 'urutberat') urutStore.set((s) => ({ letak: rumah(URUT[s.set].isi), tenang: false }));
  else if (sub === 'ukur') ukurStore.set({ di: [], tenang: false });
  else if (sub === 'putar') jamStore.set({ t: 420, main: false });
  else if (sub === 'tulis') tulisStore.set({ j: 12, m: 0, cek: 'belum' });
  else if (sub === 'banding') lamaStore.set({ fase: 'siap' });
  else urutLamaStore.set((s) => ({ letak: rumah(URUT_LAMA[s.set].isi), fase: 'siap' }));
}
/** Leaving an activity: nothing keeps moving. */
export function tinggalkan() {
  stopSpeech();
  timbangStore.set({ tenang: true });
  urutStore.set({ tenang: true });
  ukurStore.set({ tenang: true });
  if (jamStore.get().main) jamStore.set((s) => ({ main: false, t: kePas(s.t, s.langkah) }));
  if (lamaStore.get().fase === 'jalan') lamaStore.set({ fase: 'siap' });
  if (urutLamaStore.get().fase === 'jalan') urutLamaStore.set({ fase: 'siap' });
}
