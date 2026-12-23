import { createStore } from './createStore';
import { getUi, notify, setPandang, setUi } from './uiStore';
import * as N from '../math/napas';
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

/* ------------------------------------------------- 1. anatomy and breath */
export interface AnatomiS { mode: N.ModeNapas; otomatis: boolean; fase: N.Fase; organ: N.OrganId | null; zoom: boolean; dilihat: N.OrganId[]; no: number }
export const anatomiStore = createStore<AnatomiS>({ mode: 'perut', otomatis: true, fase: 'inspirasi', organ: null, zoom: false, dilihat: [], no: 0 }, 'napaslab_anatomi_v1', ({ dilihat, mode }) => ({ dilihat, mode }));
/** The breath itself, changed in every frame: `u` = moment, `v` = volume, `ke` = where the finger wants it. */
export const napas = { u: 0, v: 0, ke: 0 };
export function pilihOrgan(o: N.OrganId | null) {
  if (!o || o === anatomiStore.get().organ) { sfx.tap(); stopSpeech(); return anatomiStore.set({ organ: null }); }
  sfx.pop();
  anatomiStore.set((s) => ({ organ: o, zoom: false, dilihat: catat(s.dilihat, o), no: s.no + 1 }));
  setPandang('depan');
  ucap(`${N.ORGAN[o].nama}. ${N.ORGAN[o].fungsi}`, 200);
}
export function pilihMode(mode: N.ModeNapas) {
  if (anatomiStore.get().mode === mode) return;
  sfx.balik();
  anatomiStore.set({ mode });
  ucap(`${N.MODE[mode].nama}. ${N.MODE[mode].inspirasi[0]} ${N.MODE[mode].inspirasi[1]}`, 200);
}
export function gantiOtomatis() {
  const { otomatis, fase } = anatomiStore.get();
  sfx.tap();
  if (otomatis) napas.ke = napas.v;
  else napas.u = N.momen(napas.v, fase);
  anatomiStore.set({ otomatis: !otomatis });
}
/** The finger on the slider: to the right = breathing in. */
export function geserNapas(v: number) {
  const s = anatomiStore.get();
  const fase: N.Fase = v > napas.ke + 0.004 ? 'inspirasi' : v < napas.ke - 0.004 ? 'ekspirasi' : s.fase;
  napas.ke = v;
  if (s.otomatis || fase !== s.fase) anatomiStore.set({ otomatis: false, fase });
}
export function setFase(fase: N.Fase) { if (anatomiStore.get().fase !== fase) anatomiStore.set({ fase }); }
export function gantiZoom() {
  const zoom = !anatomiStore.get().zoom;
  sfx.lonceng();
  anatomiStore.set((s) => ({ zoom, organ: zoom ? null : s.organ, dilihat: zoom ? catat(s.dilihat, 'paru' as const) : s.dilihat }));
  setPandang('depan');
  if (zoom) ucap('Di alveolus, oksigen masuk ke darah dan karbon dioksida keluar dari darah.', 300);
  else stopSpeech();
}
export const bacaMekanisme = (i: number) => { const s = anatomiStore.get(); sfx.tap(); ucap(N.MODE[s.mode][s.fase][i]); };
export function kalimatAnatomi(s: AnatomiS) {
  if (s.zoom) return s.fase === 'inspirasi' ? 'Oksigen (O₂) masuk ke darah' : 'Karbon dioksida (CO₂) keluar dari darah';
  if (s.organ) return N.ORGAN[s.organ].fungsi;
  return N.MODE[s.mode].kalimat[s.fase];
}

/* ------------------------------------------------- 2. factors */
export interface Uji { faktor: N.Faktor; n: number }
export interface FaktorS { faktor: N.Faktor; uji: Uji[]; no: number }
export const faktorStore = createStore<FaktorS>({ faktor: N.FAKTOR_AWAL, uji: [], no: 0 }, 'napaslab_faktor_v1', ({ uji }) => ({ uji }));
export const MAKS_UJI = 5;
export function ubah(b: Partial<N.Faktor>) {
  const { faktor, pesan } = N.ubahFaktor(faktorStore.get().faktor, b);
  sfx.pop();
  faktorStore.set({ faktor });
  if (pesan) notify(pesan);
  const k = Object.keys(b)[0] as keyof N.Faktor;
  ucap(`${pesan ? `${pesan} ` : ''}${N.frekuensi(faktor)} napas per menit. ${N.alasanFaktor(k, faktor)}`, 350);
}
export function catatUji() {
  const { faktor, uji } = faktorStore.get();
  if (uji.some((u) => N.samaFaktor(u.faktor, faktor))) return notify('Keadaan ini sudah ada di catatan. Ubah satu faktor, yuk!');
  sfx.lonceng();
  const n = N.frekuensi(faktor);
  const lalu = uji[uji.length - 1];
  faktorStore.set((s) => ({ uji: [...s.uji, { faktor, n }].slice(-MAKS_UJI), no: s.no + 1 }));
  ucap(lalu ? bandingkan(lalu, { faktor, n }) : `Tercatat: ${n} napas per menit.`, 250);
}
export function bandingkan(a: Uji, b: Uji): string {
  const k = N.bedaSatu(a.faktor, b.faktor);
  const d = b.n - a.n;
  const t = d === 0 ? 'Frekuensinya sama' : `Frekuensinya ${Math.abs(d)} napas ${d > 0 ? 'lebih banyak' : 'lebih sedikit'}`;
  return k ? `${t}. ${N.alasanFaktor(k, b.faktor)}` : `${t}. Lebih dari satu faktor berubah, jadi belum tahu mana penyebabnya. Ubah satu saja, yuk!`;
}
export function hapusUji() { sfx.balik(); faktorStore.set({ uji: [] }); }
export const kalimatFaktor = (f: N.Faktor) => `${N.namaFaktor(f)}: ${N.frekuensi(f)} napas per menit`;

/* ------------------------------------------------- 3. clinic */
export interface KlinikS { kasus: N.GangguanId; /** the lens stands here */ tempat: N.TempatId | null; banding: boolean; jawab: N.GangguanId | null; selesai: N.GangguanId[]; no: number }
export const klinikStore = createStore<KlinikS>({ kasus: 'asma', tempat: null, banding: false, jawab: null, selesai: [], no: 0 }, 'napaslab_klinik_v1', ({ selesai }) => ({ selesai }));
export function pilihKasus(kasus: N.GangguanId) {
  sfx.pop();
  klinikStore.set({ kasus, tempat: null, banding: false, jawab: null });
  setPandang('depan');
  const g = N.GANGGUAN[kasus];
  ucap(`${g.pasien}, ${g.umur} tahun. ${g.keluhan}`, 250);
}
export const kasusBerikut = () => { const { kasus, selesai } = klinikStore.get(); const l = N.SEMUA_GANGGUAN; const i = l.indexOf(kasus); const q = [...l.slice(i + 1), ...l.slice(0, i)]; pilihKasus(q.find((k) => !selesai.includes(k)) ?? q[0]); };
export function pindai(tempat: N.TempatId | null) {
  const s = klinikStore.get();
  if (tempat === s.tempat) return;
  if (!tempat) return klinikStore.set({ tempat: null, banding: false });
  const g = N.GANGGUAN[s.kasus];
  const kena = g.tempat === tempat;
  // the names to choose from are in the notebook
  if (kena) { sfx.lonceng(); if (s.jawab !== s.kasus) setUi({ inspectorOpen: true }); } else sfx.tap();
  klinikStore.set({ tempat, banding: false });
  ucap(kena ? `Amati! ${g.terlihat}` : `${N.TEMPAT[tempat]} ${g.pasien} tampak sehat. Geser lensanya ke tempat lain.`, 300);
}
export function gantiBanding() {
  const s = klinikStore.get();
  sfx.balik();
  klinikStore.set({ banding: !s.banding });
  ucap(s.banding ? N.GANGGUAN[s.kasus].terlihat : `Yang sehat: ${N.GANGGUAN[s.kasus].sehat}`, 250);
}
export function jawabKasus(jawab: N.GangguanId) {
  const s = klinikStore.get();
  const g = N.GANGGUAN[s.kasus];
  if (s.tempat !== g.tempat) { sfx.tap(); const t = 'Pindai dulu tubuh pasien sampai lensanya menemukan sesuatu.'; notify(t); return ucap(t); }
  const t = N.tanggapan(s.kasus, jawab);
  const cocok = jawab === s.kasus;
  if (cocok) sfx.kilau();
  else sfx.balik();
  klinikStore.set((q) => ({ jawab, banding: false, selesai: cocok ? catat(q.selesai, s.kasus) : q.selesai, no: cocok ? q.no + 1 : q.no }));
  ucap(cocok ? `${t} Penyebabnya: ${g.penyebab}` : t, 350);
}
export function kalimatKlinik(s: KlinikS) {
  const g = N.GANGGUAN[s.kasus];
  if (s.jawab === s.kasus) return `${g.pasien} mengalami ${g.nama}`;
  if (!s.tempat) return `${g.pasien}: “${g.keluhan}”`;
  if (s.tempat !== g.tempat) return `${N.TEMPAT[s.tempat]} tampak sehat. Pindai tempat lain!`;
  return s.banding ? `Sehat: ${g.sehat}` : g.terlihat;
}

/* ------------------------------------------------- 4. habits */
export interface SehatS { aktif: N.KebiasaanId[]; pilih: N.KebiasaanId | null; no: number }
export const sehatStore = createStore<SehatS>({ aktif: [], pilih: null, no: 0 });
export function gantiKebiasaan(k: N.KebiasaanId) {
  const on = !sehatStore.get().aktif.includes(k);
  if (on) sfx.lonceng();
  else sfx.balik();
  sehatStore.set((s) => ({ aktif: on ? [...s.aktif, k] : s.aktif.filter((x) => x !== k), pilih: k, no: on ? s.no + 1 : s.no }));
  const q = N.KEBIASAAN[k];
  const penuh = sehatStore.get().aktif.length === N.SEMUA_KEBIASAAN.length;
  // the button that saves the report is in the notebook
  if (penuh) setUi({ inspectorOpen: true });
  ucap(`${on ? q.nama : q.risiko}. ${on ? q.dampak : q.dampakRisiko}${penuh ? ' Semua kebiasaan sehat sudah aktif!' : ''}`, 300);
}
export function kalimatSehat(s: SehatS) {
  if (s.aktif.length === N.SEMUA_KEBIASAAN.length) return 'Paru-paru segar dan lapang. Simpan laporanmu!';
  if (!s.pilih) return 'Ketuk sebuah kebiasaan. Apa yang terjadi pada paru-paru?';
  const q = N.KEBIASAAN[s.pilih];
  return s.aktif.includes(s.pilih) ? q.dampak : q.dampakRisiko;
}

/* ------------------------------------------------- all of them */
export function resetMeja() {
  tinggalkan();
  sfx.balik();
  const m = getUi().activeModule;
  if (m === 'anatomi') { anatomiStore.reset(); Object.assign(napas, { u: 0, v: 0, ke: 0 }); }
  else if (m === 'faktor') faktorStore.reset();
  else if (m === 'klinik') klinikStore.reset();
  else sehatStore.reset();
  setPandang('depan');
}
/** The child goes to another activity: nothing keeps talking. */
export function tinggalkan() { clearTimeout(nanti); stopSpeech(); }
