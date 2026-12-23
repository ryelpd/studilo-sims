import { createStore } from './createStore';
import { getUi, notify, setPandang, setUi } from './uiStore';
import * as K from '../math/keluarga';
import * as sfx from '../math/sfx';
import { bacaBersama, sayText, stopSpeech, suaraPribadi } from '../math/speech';

/* ============================================================================
 * State and actions of the four modules. The child's own name, address and
 * story live in sessionStorage: on this device only, gone when the tab closes.
 * ========================================================================== */

export interface Kalimat { judul: string; sorot?: number }
/** sentence and word that are being read */
type Baca = { i: number; j: number } | null;

/* ------------------------------------------------- 1. two friends */
export interface Kenal { teman: K.TemanId; bagian: K.BagianId | null; dilihat: K.BagianId[]; no: number; baca: Baca }
export const kenalStore = createStore<Kenal>({ teman: 'budi', bagian: null, dilihat: [], no: 0, baca: null });
export function pilihTeman(teman: K.TemanId) {
  if (kenalStore.get().teman === teman) {
    sfx.pop();
    return sayText(`Halo! Aku ${K.TEMAN[teman].panggilan}.`);
  }
  stopSpeech();
  sfx.pop();
  kenalStore.set({ teman, bagian: null, dilihat: [] });
  sayText(`Halo! Aku ${K.TEMAN[teman].panggilan}. Ketuk benda di sekitarku untuk mengenalku.`);
}
export function ketukBagian(b: K.BagianId) {
  sfx.lonceng();
  const { teman } = kenalStore.get();
  sayText(`${K.BAGIAN[b].arti} ${K.kalimatBagian(b, K.TEMAN[teman])} ${K.BAGIAN[b].penting}`);
  kenalStore.set((s) => ({ bagian: b, no: s.no + 1, dilihat: s.dilihat.includes(b) ? s.dilihat : [...s.dilihat, b] }));
}
export function ucapkanTeman() {
  const { teman, baca } = kenalStore.get();
  if (baca) return stopSpeech();
  const d = K.TEMAN[teman];
  bacaBersama(
    K.perkenalan(d),
    (i, j) => kenalStore.set({ baca: { i, j }, bagian: K.bagianKalimat(d, i) }),
    (tuntas) => {
      if (tuntas) sfx.lonceng();
      kenalStore.set({ baca: null, bagian: null });
    },
  );
}
export function kalimatKenal(s: Kenal): Kalimat {
  const d = K.TEMAN[s.teman];
  if (s.baca) return { judul: K.perkenalan(d)[s.baca.i], sorot: s.baca.j };
  if (s.bagian) return { judul: K.kalimatBagian(s.bagian, d) };
  return { judul: `Halo! Aku ${d.panggilan}. Ketuk benda di sekitarku, ya!` };
}

/* ------------------------------------------------- 2. my card */
export interface Kartu extends K.Identitas { avatar: K.AvatarId; bingkai: K.BingkaiId; stiker: Array<K.StikerId | null>; pilih: K.StikerId | null; no: number; baca: Baca }
export const kartuStore = createStore<Kartu>({ avatar: 'budi', lengkap: '', panggilan: '', umur: 7, alamat: '', bingkai: 'biru', stiker: [null, null, null], pilih: null, no: 0, baca: null }, 'keluargaceria_kartu_v1', ({ avatar, lengkap, panggilan, umur, alamat, bingkai, stiker }) => ({ avatar, lengkap, panggilan, umur, alamat, bingkai, stiker }), true);
export const MAKS_HURUF = { lengkap: 34, panggilan: 14, alamat: 44 };
export function pilihAvatar(avatar: K.AvatarId) {
  sfx.pop();
  kartuStore.set((s) => ({ avatar, no: s.no + 1 }));
}
export function pilihBingkai(bingkai: K.BingkaiId) {
  sfx.tap();
  kartuStore.set({ bingkai });
  sayText(`Bingkai ${K.BINGKAI[bingkai].nama.toLowerCase()}.`);
}
export function tulisKartu(b: 'lengkap' | 'panggilan' | 'alamat', t: string) {
  if (kartuStore.get().baca) stopSpeech();
  kartuStore.set({ [b]: t.slice(0, MAKS_HURUF[b]) });
}
export function ubahUmur(n: number) {
  const { umur, baca } = kartuStore.get();
  if (baca) stopSpeech();
  const u = K.jepitUmur(umur + n);
  if (u === umur) return;
  sfx.pop();
  kartuStore.set({ umur: u });
  sayText(`${u} tahun.`);
}
/** Opens the notebook and puts the cursor in the box of that part. */
export function tulisDi(b: K.BagianId) {
  sfx.tap();
  setUi({ inspectorOpen: true, showHud: true });
  sayText(b === 'umur' ? 'Berapa umurmu? Tekan tambah atau kurang.' : `Tulis ${K.BAGIAN[b].nama.toLowerCase()}mu di sini.`);
  if (b !== 'umur') setTimeout(() => document.getElementById(`isi-${b}`)?.focus(), 60);
}
export function ketukStiker(s: K.StikerId) {
  const { stiker } = kartuStore.get();
  if (stiker.includes(s)) {
    sfx.balik();
    return kartuStore.set({ stiker: K.lepasStiker(stiker, s) });
  }
  taruhStiker(s, null, true);
}
export function taruhStiker(s: K.StikerId, ke: string | null, ketuk = false) {
  const { stiker } = kartuStore.get();
  if (!ke && !ketuk) {
    if (stiker.includes(s)) sfx.balik();
    return kartuStore.set({ stiker: K.lepasStiker(stiker, s) });
  }
  const baru = K.tempelStiker(stiker, s, ke ? Number(ke) : undefined);
  if (baru === stiker) {
    const t = 'Kartumu sudah berisi tiga stiker. Lepas satu dulu, ya!';
    notify(t);
    return sayText(t);
  }
  sfx.lonceng();
  kartuStore.set((x) => ({ stiker: baru, no: x.no + 1 }));
  sayText(`Aku suka ${K.STIKER[s].suka}.`);
}
export function dengarkanKartu() {
  const s = kartuStore.get();
  if (s.baca) return stopSpeech();
  if (!getUi().muted && !suaraPribadi()) notify('Ayo baca bersama kata yang menyala!');
  bacaBersama(
    K.perkenalan(s),
    (i, j) => kartuStore.set({ baca: { i, j } }),
    (tuntas) => {
      if (tuntas) sfx.lonceng();
      kartuStore.set({ baca: null });
    },
    true,
  );
}
export function kalimatKartu(s: Kartu): Kalimat {
  if (s.baca) return { judul: K.perkenalan(s)[s.baca.i] ?? '', sorot: s.baca.j };
  const n = K.kosong(s);
  if (n.length === 3) return { judul: 'Ayo buat kartu pengenalmu sendiri!' };
  if (n.length) return { judul: `Sekarang tulis ${K.BAGIAN[n[0]].nama.toLowerCase()}mu.` };
  return { judul: s.stiker.some(Boolean) ? 'Kartumu sudah jadi. Dengarkan perkenalanmu!' : 'Hias kartumu dengan stiker kesukaanmu.' };
}

/* ------------------------------------------------- 3. the house */
export interface Rumah { ruang: K.RuangId | null; acuh: boolean; dilihat: string[]; no: number }
export const rumahStore = createStore<Rumah>({ ruang: null, acuh: false, dilihat: [], no: 0 });
const ceritakan = (ruang: K.RuangId, acuh: boolean) => {
  const r = K.RUANG[ruang];
  sayText(acuh ? `${r.acuh} Rasanya ${r.rasaAcuh.toLowerCase()}.` : `${r.sayang} Rasanya ${r.rasa.toLowerCase()}.`);
  const k = `${ruang}-${acuh ? 'acuh' : 'sayang'}`;
  rumahStore.set((s) => ({ no: s.no + 1, dilihat: s.dilihat.includes(k) ? s.dilihat : [...s.dilihat, k] }));
};
export function pilihRuang(ruang: K.RuangId | null) {
  sfx.pop();
  const lama = rumahStore.get();
  rumahStore.set({ ruang });
  if (ruang !== lama.ruang) setPandang('depan');
  if (ruang) ceritakan(ruang, lama.acuh);
  else stopSpeech();
}
export function gantiSuasana(acuh: boolean) {
  const { ruang, acuh: lama } = rumahStore.get();
  if (acuh === lama) return;
  if (acuh) sfx.balik();
  else sfx.lonceng();
  rumahStore.set({ acuh });
  if (ruang) ceritakan(ruang, acuh);
  else sayText(acuh ? 'Kalau keluarga bertengkar atau acuh, rumah terasa sedih dan sepi.' : K.PENTING);
}
export function kalimatRumah(s: Rumah): Kalimat {
  if (s.ruang) return { judul: s.acuh ? K.RUANG[s.ruang].acuh : K.RUANG[s.ruang].sayang };
  return { judul: s.acuh ? 'Rumah terasa sedih dan sepi. Lihat wajah mereka!' : s.dilihat.length ? K.PENTING : 'Ketuk satu ruangan. Lihat bagaimana mereka saling menyayangi!' };
}

/* ------------------------------------------------- 4. my story */
export interface CeritaS extends K.Cerita { langkah: K.Panel; presentasi: boolean; besar: K.Panel | null; no: number; baca: Baca }
export const ceritaStore = createStore<CeritaS>({ anggota: [], momen: null, rasa: null, kalimat: '', langkah: 1, presentasi: false, besar: null, no: 0, baca: null }, 'keluargaceria_cerita_v1', ({ anggota, momen, rasa, kalimat, langkah }) => ({ anggota, momen, rasa, kalimat, langkah }), true);
export const MAKS_KALIMAT = 70;
const TANYA: Record<K.Panel, string> = { 1: 'Siapa yang menyayangimu di rumah?', 2: 'Apa yang kalian lakukan bersama?', 3: 'Bagaimana perasaanmu?' };
export function keLangkah(langkah: K.Panel) {
  const s = ceritaStore.get();
  if (s.presentasi) return perbesar(langkah);
  sfx.tap();
  ceritaStore.set({ langkah });
  sayText(K.kalimatPanel(langkah, s) && s.langkah === langkah ? K.kalimatPanel(langkah, s) : TANYA[langkah]);
}
/** A picture from the tray goes into the panel that is being made; a member that is already there leaves again. */
export function pakaiGambar(id: string) {
  const s = ceritaStore.get();
  if (s.baca) stopSpeech();
  if (s.langkah === 1) {
    const a = K.gantiAnggota(s.anggota, id as K.AnggotaId);
    if (a === s.anggota) {
      const t = 'Panelmu sudah berisi tiga orang. Ketuk satu untuk melepasnya.';
      notify(t);
      return sayText(t);
    }
    (a.length > s.anggota.length ? sfx.lonceng : sfx.balik)();
    ceritaStore.set({ anggota: a, no: s.no + 1 });
  } else {
    sfx.lonceng();
    ceritaStore.set(s.langkah === 2 ? { momen: id as K.MomenId, no: s.no + 1 } : { rasa: id as K.RasaId, no: s.no + 1 });
  }
  const n = ceritaStore.get();
  sayText(K.kalimatPanel(n.langkah, n) || TANYA[n.langkah]);
}
export function tulisCerita(t: string) {
  if (ceritaStore.get().baca) stopSpeech();
  ceritaStore.set({ kalimat: t.slice(0, MAKS_KALIMAT) });
}
const panelKe = (c: K.Cerita, i: number) => (([1, 2, 3] as K.Panel[]).filter((p) => K.kalimatPanel(p, c))[i] ?? 3) as K.Panel;
export function bacakanCerita() {
  const s = ceritaStore.get();
  if (s.baca) return stopSpeech();
  const isi = K.ceritaUtuh(s);
  if (!isi.length) {
    const t = 'Pilih dulu siapa yang ada di ceritamu.';
    notify(t);
    return sayText(t);
  }
  const lama = s.besar;
  // only the child's own sentence is private; the others are made of our words
  bacaBersama(
    isi,
    (i, j) => ceritaStore.set((x) => ({ baca: { i, j }, besar: x.presentasi ? panelKe(x, i) : null })),
    () => ceritaStore.set((x) => ({ baca: null, besar: x.presentasi ? lama : null })),
    !!s.kalimat.trim(),
  );
}
export function perbesar(p: K.Panel | null) {
  sfx.pop();
  if (ceritaStore.get().baca) stopSpeech();
  ceritaStore.set((s) => ({ besar: s.besar === p ? null : p }));
}
export function mulaiPresentasi() {
  stopSpeech();
  sfx.lonceng();
  ceritaStore.set({ presentasi: true, besar: null });
  setUi({ showHud: false, notice: null });
  setPandang('depan');
  void document.documentElement.requestFullscreen?.().catch(() => undefined);
}
export function selesaiPresentasi() {
  if (!ceritaStore.get().presentasi) return;
  stopSpeech();
  ceritaStore.set({ presentasi: false, besar: null });
  setUi({ showHud: true });
  setPandang('depan');
  if (document.fullscreenElement) void document.exitFullscreen().catch(() => undefined);
}
export function kalimatCerita(s: CeritaS): Kalimat {
  if (s.baca) return { judul: K.ceritaUtuh(s)[s.baca.i] ?? '', sorot: s.baca.j };
  return { judul: K.kalimatPanel(s.langkah, s) || TANYA[s.langkah] };
}

/* ------------------------------------------------- all of them */
export function resetMeja() {
  tinggalkan();
  sfx.balik();
  const m = getUi().activeModule;
  ({ identitas: kenalStore, kartu: kartuStore, rumah: rumahStore, cerita: ceritaStore })[m].reset();
  setPandang('depan');
}
/** The child goes to another activity: nothing keeps talking or running. */
export function tinggalkan() {
  stopSpeech();
  selesaiPresentasi();
}
