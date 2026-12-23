import { createStore } from './createStore';
import { getUi, notify, setPandang, setUi } from './uiStore';
import * as R from '../math/rumah';
import * as sfx from '../math/sfx';
import { bacaBersama, sayText, stopSpeech } from '../math/speech';

/* ============================================================================
 * State and actions of the four modules. The map of where a child lives stays
 * in sessionStorage: on this device only, gone when the tab closes.
 * ========================================================================== */

export interface Kalimat { judul: string; baris?: string[]; sorot?: number }
type Baca = { i: number; j: number } | null;

/* ------------------------------------------------- 1. two houses */
export interface Banding { titik: R.TitikId | null; dilihat: R.TitikId[]; no: number }
export const bandingStore = createStore<Banding>({ titik: null, dilihat: [], no: 0 });
/** `sehat`: which house was touched; without it both are described. */
export function ketukTitik(t: R.TitikId, sehat?: boolean) {
  sfx.lonceng();
  const k = R.TITIK[t];
  sayText(`${sehat === undefined ? `${k.sehat} ${k.tidak}` : sehat ? k.sehat : k.tidak} ${k.rawat} ${k.untuk}`);
  bandingStore.set((s) => ({ titik: t, no: s.no + 1, dilihat: s.dilihat.includes(t) ? s.dilihat : [...s.dilihat, t] }));
}
export function semuaRumah() {
  sfx.pop();
  bandingStore.set({ titik: null });
  sayText('Rumah sehat itu bersih, rapi, dan segar. Rumah tidak sehat itu kotor dan berantakan.');
}
export function kalimatBanding(s: Banding): Kalimat {
  if (!s.titik) return { judul: s.dilihat.length === R.SEMUA_TITIK.length ? 'Ayo rawat rumah kita setiap hari!' : 'Ketuk bagian rumah. Apa bedanya?' };
  const k = R.TITIK[s.titik];
  return { judul: k.rawat, baris: [k.sehat, k.tidak] };
}

/* ------------------------------------------------- 2. caring */
export interface Rawat { alat: R.AlatId | null; beres: Record<R.AreaId, string[]>; pesan: string; akhir: string | null; no: number; jendela: boolean }
export const rawatStore = createStore<Rawat>({ alat: null, beres: { ruang: [], halaman: [] }, pesan: '', akhir: null, no: 0, jendela: false });
export const areaKini = () => getUi().sub.rawat as R.AreaId;
export function pilihAlat(alat: R.AlatId) {
  sfx.pop();
  const a = areaKini();
  if (rawatStore.get().alat === alat) return rawatStore.set({ alat: null, pesan: '' });
  const k = R.AREA[a].alat[alat];
  const pesan = R.sisa(a, rawatStore.get().beres[a], alat).length ? k.bantu : k.beres;
  rawatStore.set({ alat, pesan });
  sayText(pesan);
}
/** One thing is done: swept away, thrown away, put away or watered. */
export function bereskan(id: string) {
  const a = areaKini();
  const s = rawatStore.get();
  const k = R.KOTORAN[a].find((x) => x.id === id);
  if (!k || s.beres[a].includes(id)) return;
  const baru = [...s.beres[a], id];
  const habis = !R.sisa(a, baru).length;
  const alatHabis = !R.sisa(a, baru, k.alat).length;
  if (k.alat === 'sapu') sfx.sapu();
  else if (k.alat === 'tong') sfx.tuk();
  else if (k.jenis === 'mejadebu') sfx.sapu();
  else if (k.alat === 'rak') sfx.pop();
  const teks = habis ? R.AREA[a].hebat : alatHabis ? R.AREA[a].alat[k.alat].beres : s.alat === k.alat && s.pesan ? s.pesan : R.AREA[a].alat[k.alat].bantu;
  if (alatHabis) sfx.lonceng();
  if (alatHabis || teks !== s.pesan) sayText(teks);
  rawatStore.set({ beres: { ...s.beres, [a]: baru }, pesan: teks, akhir: id, alat: alatHabis ? null : k.alat, no: s.no + 1 });
}
/** Tapped with the wrong tool in the hand: says kindly which one helps. `true`: go ahead. */
export function bolehPakai(alat: R.AlatId): boolean {
  const s = rawatStore.get();
  if (s.alat === alat) return true;
  const pesan = R.AREA[areaKini()].alat[alat].bantu;
  if (!s.alat) {
    rawatStore.set({ alat, pesan });
    sayText(pesan);
    return true;
  }
  sfx.balik();
  notify(pesan);
  sayText(pesan);
  return false;
}
export function gantiJendela() {
  const jendela = !rawatStore.get().jendela;
  sfx.balik();
  rawatStore.set({ jendela });
  sayText(jendela ? 'Jendela terbuka. Udara segar dan cahaya matahari masuk.' : 'Jendela tertutup.');
}
export function urungRawat() {
  const a = areaKini();
  const s = rawatStore.get();
  if (!s.beres[a].length) return;
  sfx.balik();
  rawatStore.set({ beres: { ...s.beres, [a]: s.beres[a].slice(0, -1) }, akhir: null, pesan: '' });
}
export function kalimatRawat(s: Rawat, a: R.AreaId): Kalimat {
  if (!R.sisa(a, s.beres[a]).length) return { judul: R.AREA[a].hebat };
  return { judul: s.pesan || R.AREA[a].mulai };
}

/* ------------------------------------------------- 3. around my home */
export interface Peta { lensa: 'letak' | 'alam'; tempat: R.TempatId | null; letak: R.TempatId[]; alam: R.TempatId[]; no: number }
export const petaStore = createStore<Peta>({ lensa: 'letak', tempat: null, letak: [], alam: [], no: 0 });
export function pilihLensa(lensa: Peta['lensa']) {
  if (petaStore.get().lensa === lensa) return;
  sfx.pop();
  petaStore.set({ lensa, tempat: null });
  sayText(lensa === 'letak' ? 'Ketuk satu tempat. Di sebelah mana rumahku?' : 'Hijau untuk lingkungan alami. Biru untuk lingkungan buatan manusia.');
}
export function ketukTempat(t: R.TempatId) {
  const { lensa } = petaStore.get();
  sfx.lonceng();
  sayText(lensa === 'letak' ? R.kalimatTempat(t) : `${R.kalimatAlam(t)} ${R.TEMPAT[t].sebab}`);
  petaStore.set((s) => ({ tempat: t, no: s.no + 1, [lensa]: s[lensa].includes(t) ? s[lensa] : [...s[lensa], t] }));
}
export function kalimatPeta(s: Peta): Kalimat {
  if (!s.tempat) return { judul: s.lensa === 'letak' ? 'Ketuk satu tempat. Di sebelah mana rumahku?' : 'Mana yang alami? Mana yang buatan manusia?' };
  return s.lensa === 'letak' ? { judul: R.kalimatTempat(s.tempat) } : { judul: R.kalimatAlam(s.tempat), baris: [R.TEMPAT[s.tempat].sebab] };
}

/* ------------------------------------------------- 4. my own map */
export interface DenahS extends R.Denah { kuas: R.KuasId | null; /** kind of sticker that is held */ stempel: R.StempelId | null; /** sticker on the paper that is chosen */ pilih: number | null; ibadah: R.IbadahId; lama: R.Denah[]; urut: number; presentasi: boolean; baca: Baca; no: number }
export const denahStore = createStore<DenahS>({ ...R.DENAH_AWAL, kuas: null, stempel: null, pilih: null, ibadah: 'masjid', lama: [], urut: 1, presentasi: false, baca: null, no: 0 }, 'rumahceria_denah_v1', ({ garis, tempel, ibadah, urut }) => ({ garis, tempel, ibadah, urut }), true);
const ingat = (s: DenahS) => [...s.lama.slice(-39), { garis: s.garis, tempel: s.tempel }];
const hentiBaca = () => denahStore.get().baca && stopSpeech();
export function pilihKuas(kuas: R.KuasId) {
  hentiBaca();
  sfx.tap();
  const mati = denahStore.get().kuas === kuas;
  denahStore.set({ kuas: mati ? null : kuas, stempel: null, pilih: null });
  if (!mati) sayText(`Kuas ${R.KUAS[kuas].sebut}. Gambar dengan jarimu di kertas.`);
}
export function tambahGaris(kuas: R.KuasId, t: R.Titik[]) {
  if (t.length < 2) return;
  hentiBaca();
  denahStore.set((s) => ({ lama: ingat(s), garis: [...s.garis, { kuas, t }] }));
  sfx.pop();
}
export function pilihIbadah(ibadah: R.IbadahId) {
  denahStore.set({ ibadah });
  pilihStempel(ibadah, true);
}
export function pilihStempel(id: R.StempelId, pasti = false) {
  hentiBaca();
  sfx.pop();
  const mati = !pasti && denahStore.get().stempel === id;
  denahStore.set({ stempel: mati ? null : id, kuas: null, pilih: null });
  if (!mati) sayText(`${R.STEMPEL[id].nama}. Ketuk tempatnya di kertas.`);
}
const letakkan = (no: number) => {
  const s = denahStore.get();
  const [t, r] = [s.tempel.find((x) => x.no === no)!, s.tempel.find((x) => x.id === 'rumahku')!];
  if (t !== r) sayText(R.kalimatLetak(R.STEMPEL[t.id].sebut, R.arah(t.p[0] - r.p[0], t.p[1] - r.p[1])));
  else sayText('Ini rumahku.');
};
export function tempelkan(id: R.StempelId, p: R.Titik) {
  hentiBaca();
  const s = denahStore.get();
  if (s.tempel.length >= R.MAKS_TEMPEL) {
    const t = 'Kertasmu sudah penuh. Lepas satu gambar dulu, ya!';
    notify(t);
    return sayText(t);
  }
  sfx.tuk();
  denahStore.set({ lama: ingat(s), tempel: [...s.tempel, { no: s.urut, id, p: R.tempatBebas(p, id, s.tempel) }], urut: s.urut + 1, no: s.no + 1, pilih: null, kuas: null });
  letakkan(s.urut);
}
/** Moves a sticker; off the paper it goes away (home always stays). */
export function pindahkan(no: number, p: R.Titik | null) {
  hentiBaca();
  const s = denahStore.get();
  const t = s.tempel.find((x) => x.no === no);
  if (!t) return;
  const luar = !p || !R.diKertas(p);
  if (luar && t.id === 'rumahku') return denahStore.set({ pilih: null, no: s.no + 1 });
  if (luar) return lepaskan(no);
  sfx.tuk();
  denahStore.set({ lama: ingat(s), tempel: s.tempel.map((x) => (x === t ? { ...x, p: R.tempatBebas(p, t.id, s.tempel.filter((y) => y !== t)) } : x)), pilih: null, no: s.no + 1 });
  letakkan(no);
}
export function lepaskan(no: number) {
  const s = denahStore.get();
  if (s.tempel.find((x) => x.no === no)?.id === 'rumahku') return;
  sfx.balik();
  denahStore.set({ lama: ingat(s), tempel: s.tempel.filter((x) => x.no !== no), pilih: null });
}
export function ketukTempel(no: number) {
  hentiBaca();
  sfx.pop();
  denahStore.set((s) => ({ pilih: s.pilih === no ? null : no, stempel: null }));
  letakkan(no);
}
export function urungDenah() {
  const { lama } = denahStore.get();
  if (!lama.length) return;
  hentiBaca();
  sfx.balik();
  denahStore.set({ ...lama[lama.length - 1], lama: lama.slice(0, -1), pilih: null });
}
export function ceritakanDenah() {
  const s = denahStore.get();
  if (s.baca) return stopSpeech();
  const isi = R.ceritaDenah(s);
  if (!isi.length) {
    const t = 'Tempel dulu satu gambar di sekitar rumahmu.';
    notify(t);
    return sayText(t);
  }
  denahStore.set({ kuas: null, stempel: null, pilih: null });
  bacaBersama(isi, (i, j) => denahStore.set({ baca: { i, j } }), (tuntas) => {
    if (tuntas) sfx.lonceng();
    denahStore.set({ baca: null });
  });
}
export function mulaiPresentasi() {
  stopSpeech();
  sfx.lonceng();
  denahStore.set({ presentasi: true, kuas: null, stempel: null, pilih: null });
  setUi({ showHud: false, notice: null });
  setPandang('depan');
  void document.documentElement.requestFullscreen?.().catch(() => undefined);
}
export function selesaiPresentasi() {
  if (!denahStore.get().presentasi) return;
  stopSpeech();
  denahStore.set({ presentasi: false });
  setUi({ showHud: true });
  setPandang('depan');
  if (document.fullscreenElement) void document.exitFullscreen().catch(() => undefined);
}
export function kalimatDenah(s: DenahS): Kalimat {
  if (s.baca) return { judul: R.ceritaDenah(s)[s.baca.i] ?? '', sorot: s.baca.j };
  if (s.presentasi) return { judul: 'Ini denah rumahku.' };
  if (s.kuas) return { judul: `Gambar ${R.KUAS[s.kuas].sebut} dengan jarimu.` };
  if (s.stempel) return { judul: `Ketuk kertas untuk menaruh ${R.STEMPEL[s.stempel].sebut}.` };
  const t = s.tempel.find((x) => x.no === (s.pilih ?? s.tempel[s.tempel.length - 1].no));
  const r = s.tempel.find((x) => x.id === 'rumahku');
  if (t && r && t !== r) return { judul: R.kalimatLetak(R.STEMPEL[t.id].sebut, R.arah(t.p[0] - r.p[0], t.p[1] - r.p[1])) };
  return { judul: 'Ini rumahku. Ada apa di sekitarnya?' };
}

/* ------------------------------------------------- all of them */
export function urung() {
  if (getUi().activeModule === 'denah') urungDenah();
  else if (getUi().activeModule === 'rawat') urungRawat();
}
export function resetMeja() {
  tinggalkan();
  sfx.balik();
  const m = getUi().activeModule;
  if (m === 'rawat') rawatStore.set((s) => ({ alat: null, pesan: '', akhir: null, jendela: false, beres: { ...s.beres, [areaKini()]: [] } }));
  // the drawing can be brought back with "Urungkan"
  else if (m === 'denah') denahStore.set((s) => ({ ...R.DENAH_AWAL, lama: ingat(s), kuas: null, stempel: null, pilih: null }));
  else (m === 'peta' ? petaStore : bandingStore).reset();
  setPandang('depan');
}
/** The child goes to another activity: nothing keeps talking, and no tool stays in the hand. */
export function tinggalkan() {
  stopSpeech();
  selesaiPresentasi();
  rawatStore.set({ alat: null, pesan: '' });
  denahStore.set({ kuas: null, stempel: null, pilih: null });
}
