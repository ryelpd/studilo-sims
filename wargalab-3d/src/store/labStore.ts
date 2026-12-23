import { createStore } from './createStore';
import { getUi, notify, setPandang, setUi } from './uiStore';
import * as W from '../math/warga';
import * as sfx from '../math/sfx';
import { sayText, stopSpeech } from '../math/speech';

/* ============================================================================
 * State and actions of the four modules. The setting (home, school, street) and
 * the child belong to all of them. What the child writes stays on this device
 * and is gone when the tab closes.
 * ========================================================================== */

/* A sound comes first, the narrator speaks after it; a new touch cancels what was still to be said. */
let nanti = 0;
function ucap(teks: string, tunda = 0) {
  clearTimeout(nanti);
  stopSpeech();
  if (tunda) nanti = window.setTimeout(() => sayText(teks), tunda);
  else sayText(teks);
}
const catat = <T,>(l: T[], x: T) => (l.includes(x) ? l : [...l, x]);

/* ------------------------------------------------- shared */
export interface Warga { di: W.LingkunganId; aku: W.AkuId }
export const wargaStore = createStore<Warga>({ di: 'rumah', aku: 'raka' }, 'wargalab_warga_v1');
export function gantiAku() {
  const aku: W.AkuId = wargaStore.get().aku === 'raka' ? 'nisa' : 'raka';
  sfx.pop();
  wargaStore.set({ aku });
  ucap(`Sekarang aku adalah ${W.AKU[aku]}.`);
}
export function pilihLingkungan(di: W.LingkunganId) {
  const lama = wargaStore.get().di;
  hentikanSorot();
  if (di === lama && getUi().activeModule !== 'interaksi') return;
  sfx.balik();
  wargaStore.set({ di });
  peranStore.set({ pilih: null });
  aturanStore.set({ pilih: null });
  setPandang('depan');
  const m = getUi().activeModule;
  if (m === 'interaksi') {
    interaksiStore.set({ jenis: null, pilih: null });
    return ucap(`Interaksi ${W.LINGKUNGAN[di].di}. Ketuk satu adegan.`, 200);
  }
  if (m === 'kartu') return kartuStore.set((s) => ({ slot: W.slotDi(di, W.bagiSlot(s.slot)[1]) }));
  ucap(m === 'aturan' ? W.RINGKAS[di][aturanStore.get().abai ? 'abai' : 'taat'] : `Ini lingkungan ${W.LINGKUNGAN[di].nama.toLowerCase()}. Ketuk tokohnya untuk melihat perannya.`, 200);
}
export const lingkunganBerikut = () => pilihLingkungan(W.sesudah(wargaStore.get().di));

/* ------------------------------------------------- 1. roles */
export interface PeranS { pilih: W.TokohId | null; dilihat: W.TokohId[]; /** the spotlight follows the child through the three settings; `usai` = the summary */ sorot: 'jalan' | 'usai' | null; no: number }
export const peranStore = createStore<PeranS>({ pilih: null, dilihat: [], sorot: null, no: 0 });
export function pilihTokoh(t: W.TokohId | null) {
  hentikanSorot();
  if (!t) { sfx.tap(); return peranStore.set({ pilih: null }); }
  sfx.lonceng();
  peranStore.set((s) => ({ pilih: t, dilihat: catat(s.dilihat, t), no: s.no + 1 }));
  const p = W.PERAN[t];
  ucap(`${p.nama}. ${p.kedudukan}. ${p.sedang}`, 250);
}
export function bacaTugas(t: W.TokohId, i: number) {
  sfx.pop();
  ucap(W.PERAN[t].tugas[i]);
}
let sorotNo = 0;
export function hentikanSorot() {
  clearTimeout(sorotNo);
  if (peranStore.get().sorot) peranStore.set({ sorot: null });
}
const LAMA_SOROT = 5200;
export function sorotPeranku() {
  if (peranStore.get().sorot === 'jalan') { hentikanSorot(); return stopSpeech(); }
  clearTimeout(sorotNo);
  const langkah = (i: number) => {
    if (i === 3) {
      sfx.kilau();
      peranStore.set((s) => ({ sorot: 'usai', no: s.no + 1 }));
      return ucap(`Aku anggota keluarga, warga sekolah, dan warga masyarakat. ${W.SATU_ANAK}`, 300);
    }
    const di = W.SEMUA_LINGKUNGAN[i];
    const t = W.akuDi(di);
    if (wargaStore.get().di !== di) { wargaStore.set({ di }); setPandang('depan'); }
    sfx.lonceng();
    peranStore.set((s) => ({ pilih: t, sorot: 'jalan', dilihat: catat(s.dilihat, t), no: s.no + 1 }));
    ucap(`${W.kalimatSorot(di)} ${W.PERAN[t].sedang}`, 350);
    sorotNo = window.setTimeout(() => langkah(i + 1), LAMA_SOROT);
  };
  langkah(0);
}
export function kalimatPeran(s: PeranS, di: W.LingkunganId) {
  if (s.sorot === 'usai') return W.SATU_ANAK;
  if (s.sorot) return W.kalimatSorot(di);
  if (s.pilih) return W.PERAN[s.pilih].sedang;
  return `Siapa saja ${W.LINGKUNGAN[di].di}? Ketuk tokohnya!`;
}

/* ------------------------------------------------- 2. rules */
export interface AturanS { pilih: W.AturanId | null; abai: boolean; dilihat: string[]; no: number }
export const aturanStore = createStore<AturanS>({ pilih: null, abai: false, dilihat: [], no: 0 });
const ceritaAturan = (a: W.AturanId, abai: boolean, tunda = 250) => {
  const q = W.ATURAN[a][abai ? 'abai' : 'taat'];
  aturanStore.set((s) => ({ dilihat: catat(s.dilihat, `${a}-${abai ? 'abai' : 'taat'}`), no: s.no + 1 }));
  ucap(`${q.sebab} Akibatnya, ${q.akibat[0].toLowerCase()}${q.akibat.slice(1)}`, tunda);
};
export function pilihAturan(a: W.AturanId | null) {
  sfx.pop();
  aturanStore.set({ pilih: a });
  if (a) ceritaAturan(a, aturanStore.get().abai);
  else stopSpeech();
}
export function gantiAbai(abai: boolean) {
  const s = aturanStore.get();
  if (s.abai === abai) return;
  if (abai) sfx.balik();
  else sfx.lonceng();
  aturanStore.set({ abai });
  if (s.pilih) ceritaAturan(s.pilih, abai, 900);
  else ucap(W.RINGKAS[wargaStore.get().di][abai ? 'abai' : 'taat'], 900);
}
export function kalimatAturan(s: AturanS, di: W.LingkunganId) {
  const k = s.abai ? 'abai' : 'taat';
  return s.pilih ? W.ATURAN[s.pilih][k].akibat : s.dilihat.length || s.abai ? W.RINGKAS[di][k] : 'Ketuk satu aturan. Apa sebab dan akibatnya?';
}

/* ------------------------------------------------- 3. interaction */
export interface InteraksiS { /** null = all kinds of one setting */ jenis: W.JenisId | null; pilih: W.InteraksiId | null; selisih: boolean; /** steps towards peace that were already taken */ damai: number; dilihat: W.InteraksiId[]; no: number }
export const interaksiStore = createStore<InteraksiS>({ jenis: null, pilih: null, selisih: false, damai: 0, dilihat: [], no: 0 });
const ceritaInteraksi = (i: W.InteraksiId, selisih: boolean, tunda = 250) => {
  const q = W.INTERAKSI[i];
  interaksiStore.set((s) => ({ dilihat: catat(s.dilihat, i), no: s.no + 1 }));
  ucap(selisih ? `${q.selisih} ${q.dampakSelisih}` : `${W.JENIS[W.jenisDari(i)].nama}. ${q.rukun} ${q.dampak}`, tunda);
};
export function pilihJenis(jenis: W.JenisId | null) {
  sfx.balik();
  interaksiStore.set({ jenis, pilih: null, damai: 0 });
  setPandang('depan');
  ucap(jenis ? `${W.JENIS[jenis].nama}. ${W.JENIS[jenis].arti}` : 'Semua jenis interaksi.', 200);
}
export function pilihInteraksi(i: W.InteraksiId | null) {
  sfx.pop();
  interaksiStore.set({ pilih: i, damai: 0 });
  if (i) ceritaInteraksi(i, interaksiStore.get().selisih);
  else stopSpeech();
}
export function gantiSelisih(selisih: boolean) {
  const s = interaksiStore.get();
  if (s.selisih === selisih) return;
  if (selisih) sfx.balik();
  else sfx.lonceng();
  interaksiStore.set({ selisih, damai: 0 });
  if (s.pilih) ceritaInteraksi(s.pilih, selisih, 800);
  else ucap(selisih ? 'Perselisihan membuat hubungan renggang. Pilih satu adegan, lalu damaikan.' : 'Hubungan yang rukun membuat semua orang nyaman.', 800);
}
/** One step of the solution card; after the third everybody is friends again. */
export function langkahDamai() {
  const s = interaksiStore.get();
  if (!s.pilih || !s.selisih) return;
  const l = W.INTERAKSI[s.pilih].solusi;
  const n = s.damai + 1;
  if (n < l.length) {
    sfx.klik();
    interaksiStore.set({ damai: n });
    return ucap(l[s.damai]);
  }
  sfx.kilau();
  interaksiStore.set({ damai: 0, selisih: false });
  const q = W.INTERAKSI[s.pilih];
  interaksiStore.set((x) => ({ no: x.no + 1 }));
  notify('Sekarang mereka rukun kembali!');
  ucap(`${l[s.damai]}. Sekarang mereka rukun kembali. ${q.dampak}`, 500);
}
export function kalimatInteraksi(s: InteraksiS) {
  if (!s.pilih) return s.selisih ? 'Ada perselisihan. Pilih satu adegan dan damaikan!' : 'Siapa berhubungan dengan siapa? Ketuk satu adegan!';
  const q = W.INTERAKSI[s.pilih];
  if (s.selisih && s.damai) return `${q.solusi[s.damai - 1]}.`;
  return s.selisih ? q.selisih : q.rukun;
}

/* ------------------------------------------------- 4. my card */
export interface KartuS { isi: W.Kartu; slot: W.SlotId; nama: string; no: number }
export const kartuStore = createStore<KartuS>({ isi: W.kartuKosong(), slot: 'rumah-peran', nama: '', no: 0 }, 'wargalab_kartu_v1', ({ isi, slot, nama }) => ({ isi, slot, nama }), true);
export const MAKS_TULIS = 48;
export function pilihSlot(slot: W.SlotId) {
  sfx.tap();
  const [di, b] = W.bagiSlot(slot);
  wargaStore.set({ di });
  kartuStore.set({ slot });
  const t = W.teksSlot(kartuStore.get().isi[slot]);
  // what the child wrote is not sent to a voice that may live on a server
  ucap(kartuStore.get().isi[slot].tulis.trim() ? BARIS_SUARA(slot) : t || `${W.BARIS[b].tanya} ${W.LINGKUNGAN[di].di}?`);
}
const BARIS_SUARA = (s: W.SlotId) => { const [di, b] = W.bagiSlot(s); return `${W.BARIS[b].nama} ${W.LINGKUNGAN[di].di}.`; };
export function pakaiAksi(aksi: W.AksiId, ke?: W.SlotId) {
  const slot = W.AKSI[aksi].slot;
  if (ke && ke !== slot) {
    const [di, b] = W.bagiSlot(slot);
    sfx.balik();
    const t = `Stiker ini cocok untuk ${W.BARIS[b].nama} ${W.LINGKUNGAN[di].di}.`;
    notify(t);
    return ucap(t);
  }
  sfx.lonceng();
  kartuStore.set((s) => ({ isi: { ...s.isi, [slot]: { aksi, tulis: '' } }, slot, no: s.no + 1 }));
  const penuh = W.terisi(kartuStore.get().isi) === 6;
  // the button that saves the card is in the notebook
  if (penuh) setUi({ inspectorOpen: true });
  ucap(`${W.AKSI[aksi].teks}.${penuh ? ' Kartumu sudah lengkap!' : ''}`, 250);
}
export function tulisSlot(tulis: string) {
  kartuStore.set((s) => ({ isi: { ...s.isi, [s.slot]: { ...s.isi[s.slot], tulis: tulis.slice(0, MAKS_TULIS) } } }));
}
export const tulisNama = (nama: string) => kartuStore.set({ nama: nama.slice(0, 28) });
export function kosongkanSlot() {
  sfx.balik();
  kartuStore.set((s) => ({ isi: { ...s.isi, [s.slot]: { aksi: null, tulis: '' } } }));
}
export const slotBerikut = () => pilihSlot(W.slotKosong(kartuStore.get().isi, kartuStore.get().slot));
export function kalimatKartu(s: KartuS) {
  const [di, b] = W.bagiSlot(s.slot);
  const n = W.terisi(s.isi);
  if (n === 6) return 'Kartu Warga Cilik sudah lengkap. Simpan kartumu!';
  return `${W.BARIS[b].tanya} ${W.LINGKUNGAN[di].di}?`;
}

/* ------------------------------------------------- all of them */
export function resetMeja() {
  tinggalkan();
  sfx.balik();
  const m = getUi().activeModule;
  if (m === 'peran') peranStore.reset();
  else if (m === 'aturan') aturanStore.reset();
  else if (m === 'interaksi') interaksiStore.reset();
  else kartuStore.set({ isi: W.kartuKosong(), slot: 'rumah-peran', nama: '' });
  wargaStore.set({ di: 'rumah' });
  setPandang('depan');
}
/** The child goes to another activity: nothing keeps talking or running. */
export function tinggalkan() {
  clearTimeout(nanti);
  hentikanSorot();
  stopSpeech();
}
