import { createStore } from './createStore';
import { getUi, notify, setPandang, setUi } from './uiStore';
import * as D from '../math/darah';
import * as sfx from '../math/sfx';
import { sayText, stopSpeech } from '../math/speech';

/* State and actions of the four modules. Everything stays on this device. */

/* A sound comes first, the narrator speaks after it; a new touch cancels what was still to be said. */
let nanti = 0;
function ucap(teks: string, tunda = 0) {
  clearTimeout(nanti);
  stopSpeech();
  if (tunda) nanti = window.setTimeout(() => sayText(teks), tunda);
  else sayText(teks);
}
const catat = <T,>(l: T[], x: T) => (l.includes(x) ? l : [...l, x]);
export function gantiLabel() { sfx.tap(); setUi((s) => ({ label: !s.label })); }
export function gantiAliran() { sfx.tap(); setUi((s) => ({ jalan: !s.jalan })); }
/** Beats that have passed since the module was opened; changed in every frame. */
export const waktu = { n: 0.62 };

/* ------------------------------------------------- 1. heart and vessels */
export interface AnatomiS { bagian: D.BagianId | null; pembuluh: D.PembuluhId | null; fase: 0 | 1 | 2; dilihat: D.BagianId[]; lensa: D.PembuluhId[] }
export const anatomiStore = createStore<AnatomiS>({ bagian: null, pembuluh: null, fase: 2, dilihat: [], lensa: [] }, 'darahlab_anatomi_v1', ({ dilihat, lensa }) => ({ dilihat, lensa }));
/** The beat is shown slowly, so that the valves can be followed. */
export const BPM_LAMBAT = 34;
export const FASE = ['Serambi mendorong darah ke bilik. Katup di antaranya terbuka.', 'Bilik memompa darah keluar. Katup serambi menutup.', 'Jantung mengendur dan terisi darah lagi.'];
export function lihatSemua() { sfx.tap(); stopSpeech(); anatomiStore.set({ bagian: null, pembuluh: null }); setPandang('depan'); }
export function pilihBagian(b: D.BagianId) {
  if (anatomiStore.get().bagian === b) return lihatSemua();
  sfx.pop();
  anatomiStore.set((s) => ({ bagian: b, pembuluh: null, dilihat: catat(s.dilihat, b) }));
  setPandang('depan');
  ucap(`${D.BAGIAN[b].nama}. ${D.BAGIAN[b].fungsi}`, 200);
}
export function pilihPembuluh(p: D.PembuluhId) {
  if (anatomiStore.get().pembuluh === p) return lihatSemua();
  sfx.lonceng();
  anatomiStore.set((s) => ({ pembuluh: p, bagian: null, lensa: catat(s.lensa, p) }));
  setPandang('depan');
  const q = D.PEMBULUH[p];
  ucap(`${q.nama}, atau ${q.lain.toLowerCase()}. ${q.dinding}. ${q.khas}.`, 250);
}
export function setFase(fase: 0 | 1 | 2) { if (anatomiStore.get().fase !== fase) anatomiStore.set({ fase }); }
export const bacaFase = (i: number) => { sfx.tap(); ucap(FASE[i]); };
export function kalimatAnatomi(s: AnatomiS) {
  if (s.bagian) return D.BAGIAN[s.bagian].fungsi;
  if (s.pembuluh) return D.PEMBULUH[s.pembuluh].kalimat;
  return 'Jantung memompa darah ke paru-paru dan ke seluruh tubuh';
}

/* ------------------------------------------------- 2. the way of the blood */
export interface JalurS { jalur: D.JalurId; aktivitas: D.AktivitasId; /** stop of the cell that is followed */ singgah: number }
export const jalurStore = createStore<JalurS>({ jalur: 'kecil', aktivitas: 'duduk', singgah: 0 });
export function pilihJalur(jalur: D.JalurId) {
  if (jalurStore.get().jalur === jalur) return;
  sfx.balik();
  jalurStore.set({ jalur, singgah: 0 });
  ucap(`${D.JALUR[jalur].nama}. ${D.JALUR[jalur].ringkas.replaceAll('→', 'ke')}.`, 200);
}
export function pilihAktivitas(aktivitas: D.AktivitasId) {
  if (jalurStore.get().aktivitas === aktivitas) return;
  sfx.pop();
  jalurStore.set({ aktivitas });
  const a = D.AKTIVITAS[aktivitas];
  ucap(`${a.nama}: ${a.bpm} detak per menit. ${a.alasan}`, 250);
}
export function setSinggah(singgah: number) { if (jalurStore.get().singgah !== singgah) jalurStore.set({ singgah }); }
export const bacaSinggah = (j: 'kecil' | 'besar', i: number) => { sfx.tap(); const q = D.SINGGAH[j][i]; ucap(`${q.nama}. ${q.ket}.`); };
export const kalimatJalur = (s: JalurS) => D.JALUR[s.jalur].kalimat;

/* ------------------------------------------------- 3. clinic */
export interface KlinikS { kasus: D.GangguanId; alat: D.AlatId | null; /** tools already used on this patient */ dipakai: D.AlatId[]; /** the cuff is filling: no number yet */ ukur: boolean; banding: boolean; jawab: D.GangguanId | null; selesai: D.GangguanId[]; no: number }
export const klinikStore = createStore<KlinikS>({ kasus: 'anemia', alat: null, dipakai: [], ukur: false, banding: false, jawab: null, selesai: [], no: 0 }, 'darahlab_klinik_v1', ({ selesai }) => ({ selesai }));
let pompa = 0;
export function pilihKasus(kasus: D.GangguanId) {
  sfx.pop();
  clearTimeout(pompa);
  klinikStore.set({ kasus, alat: null, dipakai: [], ukur: false, banding: false, jawab: null });
  setPandang('depan');
  const g = D.GANGGUAN[kasus];
  ucap(`${g.pasien}, ${g.umur} tahun. ${g.keluhan}`, 250);
}
export const kasusBerikut = () => { const { kasus, selesai } = klinikStore.get(); const l = D.SEMUA_GANGGUAN; const i = l.indexOf(kasus); const q = [...l.slice(i + 1), ...l.slice(0, i)]; pilihKasus(q.find((k) => !selesai.includes(k)) ?? q[0]); };
/** The cuff needs a moment to fill before it shows a number. */
export const LAMA_TENSI = 2.6;
export function pakaiAlat(alat: D.AlatId) {
  const s = klinikStore.get();
  if (s.alat === alat) return;
  clearTimeout(pompa);
  const g = D.GANGGUAN[s.kasus];
  const selesai = () => {
    klinikStore.set((q) => ({ ukur: false, dipakai: catat(q.dipakai, alat) }));
    // the names to choose from are in the notebook
    if (g.alat === alat && klinikStore.get().jawab !== s.kasus) setUi({ inspectorOpen: true });
    ucap(`${alat === 'tensi' ? `Tekanan darah ${g.tensi[0]} per ${g.tensi[1]}. ` : ''}${g.hasil[alat]}`, 250);
  };
  const baru = alat === 'tensi' && !s.dipakai.includes('tensi');
  klinikStore.set({ alat, banding: false, ukur: baru });
  stopSpeech();
  if (baru) { sfx.klik(); pompa = window.setTimeout(() => { sfx.lonceng(); selesai(); }, LAMA_TENSI * 1000); } else { sfx.lonceng(); selesai(); }
}
const HASIL_SEHAT: Record<D.AlatId, string> = { tensi: 'Tekanan darah normal, sekitar 115/75 mmHg.', darah: 'Sel darah merahnya banyak dan rapat.', pembuluh: 'Alirannya lancar dan dindingnya elastis.' };
export function gantiBanding() {
  const s = klinikStore.get();
  if (!s.alat || s.ukur) return;
  sfx.balik();
  klinikStore.set({ banding: !s.banding });
  ucap(s.banding ? D.GANGGUAN[s.kasus].hasil[s.alat] : `Yang sehat: ${HASIL_SEHAT[s.alat]}`, 250);
}
export function jawabKasus(jawab: D.GangguanId) {
  const s = klinikStore.get();
  const g = D.GANGGUAN[s.kasus];
  if (!s.dipakai.includes(g.alat)) { sfx.tap(); const t = s.dipakai.length ? 'Coba juga alat yang lain, supaya datanya lengkap.' : 'Periksa dulu pasiennya dengan alat di bawah.'; notify(t); return ucap(t); }
  const t = D.tanggapan(s.kasus, jawab);
  const cocok = jawab === s.kasus;
  if (cocok) sfx.kilau(); else sfx.balik();
  klinikStore.set((q) => ({ jawab, banding: false, alat: cocok ? g.alat : q.alat, selesai: cocok ? catat(q.selesai, s.kasus) : q.selesai, no: cocok ? q.no + 1 : q.no }));
  ucap(cocok ? `${t} Penyebabnya: ${g.penyebab}` : t, 350);
}
export function kalimatKlinik(s: KlinikS) {
  const g = D.GANGGUAN[s.kasus];
  if (s.jawab === s.kasus) return `${g.pasien} mengalami ${g.nama}`;
  if (!s.alat) return `${g.pasien}: “${g.keluhan}”`;
  if (s.ukur) return 'Mansetnya mengembang. Tunggu sebentar, ya!';
  return s.banding ? `Yang sehat: ${HASIL_SEHAT[s.alat]}` : g.hasil[s.alat];
}

/* ------------------------------------------------- 4. habits */
export interface SehatS { aktif: D.KebiasaanId[]; pilih: D.KebiasaanId | null; no: number }
export const sehatStore = createStore<SehatS>({ aktif: [], pilih: null, no: 0 });
export function gantiKebiasaan(k: D.KebiasaanId) {
  const s = sehatStore.get();
  const { aktif, lepas } = D.gantiAktif(s.aktif, k);
  const on = aktif.includes(k);
  const q = D.KEBIASAAN[k];
  if (on && q.sehat) sfx.lonceng(); else sfx.balik();
  sehatStore.set({ aktif, pilih: k, no: on ? s.no + 1 : s.no });
  if (lepas) notify(`${D.KEBIASAAN[lepas].pendek} dilepas, karena berlawanan dengan ${q.pendek.toLowerCase()}.`);
  const n = D.kesehatan(aktif);
  // the button that saves the report is in the notebook
  if (n === 100) setUi({ inspectorOpen: true });
  ucap(on ? `${q.nama}. ${q.dampak} Kesehatan jantung ${n} persen.` : `${q.nama} dilepas. Kesehatan jantung ${n} persen.`, 300);
}
export function kalimatSehat(s: SehatS) {
  if (!s.pilih) return 'Pilih sebuah kebiasaan. Apa yang terjadi pada pembuluh darah?';
  if (s.aktif.includes(s.pilih)) return D.KEBIASAAN[s.pilih].dampak;
  return D.sebutan(D.kesehatan(s.aktif));
}

/* ------------------------------------------------- all of them */
export function resetMeja() {
  tinggalkan();
  sfx.balik();
  const m = getUi().activeModule;
  if (m === 'anatomi') anatomiStore.reset();
  else if (m === 'jalur') jalurStore.reset();
  else if (m === 'klinik') klinikStore.reset();
  else sehatStore.reset();
  setUi({ jalan: true });
  setPandang('depan');
}
/** The child goes to another activity: nothing keeps talking. */
export function tinggalkan() {
  clearTimeout(nanti);
  clearTimeout(pompa);
  stopSpeech();
  if (klinikStore.get().ukur) klinikStore.set({ ukur: false, alat: null });
}
