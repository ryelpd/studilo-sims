import { createStore } from './createStore';
import { getUi, notify, setPandang, setUi, uiStore, type ModuleId, type Pandang } from './uiStore';
import { sayText, stopSpeech } from '../math/speech';
import * as sfx from '../math/sfx';
import * as K from '../math/kubus';
import * as P from '../math/peta';

/* State of the four modules and everything a child can do in them. */

let nanti = 0;
/** Speaks a moment later, so that the thing itself is seen first. */
const ucap = (t: string, ms = 250) => { clearTimeout(nanti); nanti = window.setTimeout(() => sayText(t), ms); };
const titik = (ks: K.Kubus[]) => ks.map((k) => k.p);
export type Alat = 'pasang' | 'hapus';

/* ------------------------------------------------- 1. building and taking apart */
export interface SusunState { ks: K.Kubus[]; alat: Alat; warna: K.WarnaId; bentuk: K.BentukId | null; /** 0 together … 1 apart */ urai: number; cara: number; no: number }
export const susunStore = createStore<SusunState>({ ks: K.buat('hurufL'), alat: 'pasang', warna: 'biru', bentuk: 'hurufL', urai: 0, cara: 0, no: 0 }, 'kubuslab_susun_v1', (s) => ({ ks: s.ks, warna: s.warna, bentuk: s.bentuk }));
K.lanjutNomor(susunStore.get().ks);
export const caraKini = (s: SusunState) => { const c = K.caraUrai(titik(s.ks)); return { semua: c, kini: c[Math.min(s.cara, c.length - 1)] as K.Cara | undefined }; };
export function pilihBentuk(bentuk: K.BentukId) {
  sfx.jatuh(6);
  susunStore.set({ ks: K.buat(bentuk), bentuk, urai: 0, cara: 0, alat: 'pasang' });
  ucap(`${K.sebutBangun(K.titikBentuk(bentuk)).replace(/×/g, 'kali')}. ${K.titikBentuk(bentuk).length} kubus satuan.`, 500);
}
export function kosongkan() {
  sfx.balik();
  susunStore.set({ ks: [], bentuk: null, urai: 0, cara: 0, alat: 'pasang' });
}
export const setAlat = (alat: Alat) => { sfx.tap(); susunStore.set({ alat, urai: 0 }); };
export const setWarna = (warna: K.WarnaId) => { sfx.pop(); susunStore.set({ warna, alat: 'pasang' }); };
export function setUrai(urai: number) {
  const s = susunStore.get();
  if (urai > 0 && !caraKini(s).kini) return notify('Tambah kubus dulu, lalu uraikan.');
  susunStore.set({ urai });
}
/** Speaks once the slider rests. */
export function bacaUrai() {
  const s = susunStore.get();
  const c = caraKini(s).kini;
  if (!c || s.urai < 0.05) return;
  ucap(`${c.nama}: ${c.bagian.map((k, i) => `${K.jenis(k)} ${K.huruf(i)}, ${K.volume(k)} kubus`).join('. ')}. Jumlahnya tetap ${s.ks.length} kubus satuan.`, 100);
}
export function pilihCara(cara: number) {
  sfx.balik();
  susunStore.set((s) => ({ cara, urai: s.urai < 0.3 ? 0.7 : s.urai }));
  bacaUrai();
}
/** Tap on a face (`n` points outwards) or on the board. */
function sentuh(st: { get: () => { ks: K.Kubus[]; alat: Alat }; set: (p: { ks: K.Kubus[]; bentuk: null }) => void }, ke: K.P3, id: number | null, warna: K.WarnaId) {
  const { ks, alat } = st.get();
  if (alat === 'hapus') {
    if (id === null) return;
    sfx.balik();
    return st.set({ ks: K.hapus(ks, id), bentuk: null });
  }
  const baru = K.tambah(ks, ke, warna);
  if (!baru) { sfx.boing(); return notify('Papan hanya muat 6 kubus ke setiap arah.'); }
  sfx.tuk();
  st.set({ ks: baru, bentuk: null });
}
export function ketukSusun(ke: K.P3, id: number | null) {
  // put it together again before building on
  if (susunStore.get().urai > 0) { sfx.klik(); return susunStore.set({ urai: 0 }); }
  sentuh(susunStore, ke, id, susunStore.get().warna);
}
export function kalimatSusun(s: SusunState): string {
  if (!s.ks.length) return 'Ketuk papan untuk menaruh kubus pertama';
  const c = caraKini(s).kini;
  if (s.urai > 0.05 && c) return `${c.bagian.length > 6 ? `${c.bagian.length} bagian` : c.bagian.map(K.volume).join(' + ')} ${c.bagian.length > 1 ? '= ' : ''}${s.ks.length} kubus satuan`;
  return `${K.sebutBangun(titik(s.ks))}: ${s.ks.length} kubus satuan`;
}

/* ------------------------------------------------- 2. three views */
export interface Sorotan { t: K.TampakId; k: number; b: number }
export interface TampakState { ks: K.Kubus[]; alat: Alat; bentuk: K.BentukId | null; sisi: 'kanan' | 'kiri'; sorot: Sorotan | null }
export const tampakStore = createStore<TampakState>({ ks: K.buat('podium'), alat: 'pasang', bentuk: 'podium', sisi: 'kanan', sorot: null });
export function pilihBentukTampak(bentuk: K.BentukId | 'kreasi') {
  sfx.jatuh(6);
  const ks = bentuk === 'kreasi' ? susunStore.get().ks.map((k) => ({ ...k, id: K.idBaru() })) : K.buat(bentuk);
  tampakStore.set({ ks, bentuk: bentuk === 'kreasi' ? null : bentuk, sorot: null, alat: 'pasang' });
}
export const setAlatTampak = (alat: Alat) => { sfx.tap(); tampakStore.set({ alat }); };
export function ketukTampak(ke: K.P3, id: number | null) { tampakStore.set({ sorot: null }); sentuh(tampakStore, ke, id, 'biru'); }
const KE: Record<K.TampakId, Pandang> = { depan: 'depan', atas: 'atas', kanan: 'samping', kiri: 'kiri' };
/** The view that belongs to the camera, if it looks straight. */
export const tampakDari = (p: Pandang): K.TampakId | null => (p === 'samping' ? 'kanan' : p === 'depan' || p === 'atas' || p === 'kiri' ? p : null);
export function setSisi(sisi: 'kanan' | 'kiri') {
  tampakStore.set({ sisi, sorot: null });
  pilihKamera(KE[sisi]);
}
export const lihatTampak = (t: K.TampakId) => pilihKamera(KE[t]);
/** One square of a drawing: which cubes stand behind it? */
export function sorotPetak(t: K.TampakId, k: number, b: number) {
  const s = tampakStore.get();
  const sama = s.sorot && s.sorot.t === t && s.sorot.k === k && s.sorot.b === b;
  sfx.pop();
  tampakStore.set({ sorot: sama ? null : { t, k, b } });
  if (!sama) ucap(kalimatTampak(tampakStore.get(), getUi().pandang), 100);
}
export const dalamBaris = (s: TampakState) => { if (!s.sorot) return []; const m = K.isi(s.ks); return K.garisPandang(s.sorot.t, s.sorot.k, s.sorot.b).flatMap((p) => m.get(K.kunci(...p)) ?? []); };
export function kalimatTampak(s: TampakState, pandang: Pandang): string {
  if (!s.ks.length) return 'Ketuk papan untuk menaruh kubus';
  if (s.sorot) {
    const n = dalamBaris(s).length;
    return n === 0 ? 'Petak ini kosong: tidak ada kubus di baris ini' : n === 1 ? 'Di balik petak ini ada 1 kubus' : `Di balik petak ini berbaris ${n} kubus, yang terlihat 1`;
  }
  const t = tampakDari(pandang);
  return t ? `${K.TAMPAK[t].nama}: ${K.luasTampak(K.tampak(s.ks, t))} persegi terlihat` : 'Warna muka kubus sama dengan warna gambarnya';
}

/* ------------------------------------------------- 3. map */
export interface PetaState { tata: P.Tata; mode: 'baca' | 'rute'; petak: P.Petak | null; lokasi: P.LokasiId | null; pindah: boolean; dari: P.LokasiId | null; ke: P.LokasiId | null; urutan: P.Urutan; /** starts the walk */ no: number; /** squares walked so far; −1 = not walking */ langkah: number }
const PETA0: PetaState = { tata: P.TATA_AWAL, mode: 'baca', petak: P.TATA_AWAL.sekolah, lokasi: 'sekolah', pindah: false, dari: 'rumah', ke: 'sekolah', urutan: 'datar', no: 0, langkah: -1 };
export const petaStore = createStore<PetaState>(PETA0, 'kubuslab_peta_v1', (s) => ({ tata: s.tata }));
export const ruteKini = (s: PetaState) => (s.dari && s.ke ? P.rute(s.tata[s.dari], s.tata[s.ke], s.urutan) : null);
export function setModePeta(mode: PetaState['mode']) { sfx.tap(); petaStore.set({ mode, pindah: false, langkah: -1 }); if (mode === 'rute') ucap('Ketuk dua lokasi untuk melihat jalurnya.'); }
const sebutLokasi = (l: P.LokasiId | null, p: P.Petak) => (l ? `${P.LOKASI[l].nama} berada di petak ${P.notasi(p)}` : `Petak ${P.notasi(p)}`);
export function pindahLokasi(l: P.LokasiId, p: P.Petak) {
  const s = petaStore.get();
  const ada = P.diPetak(s.tata, p);
  if (ada && ada !== l) { sfx.boing(); notify(`Petak ${P.notasi(p)} sudah ditempati ${P.LOKASI[ada].nama}.`); return; }
  sfx.tuk();
  petaStore.set({ tata: { ...s.tata, [l]: p }, petak: p, lokasi: l, pindah: false, langkah: -1 });
  ucap(`${P.LOKASI[l].nama} berada di petak ${P.ucapPetak(p)}.`);
}
export function ketukPetak(p: P.Petak) {
  const s = petaStore.get();
  const ada = P.diPetak(s.tata, p);
  if (s.mode === 'rute') {
    if (!ada) return notify('Ketuk sebuah lokasi, ya.');
    sfx.pop();
    // third tap starts a new route
    if (!s.dari || s.ke) return petaStore.set({ dari: ada, ke: null, langkah: -1 });
    if (ada === s.dari) return petaStore.set({ dari: null });
    petaStore.set({ ke: ada, langkah: -1 });
    return bacaRute();
  }
  if (s.pindah && s.lokasi) return pindahLokasi(s.lokasi, p);
  sfx.pop();
  petaStore.set({ petak: p, lokasi: ada });
  ucap(ada ? `${P.LOKASI[ada].nama} berada di petak ${P.ucapPetak(p)}.` : `Petak ${P.ucapPetak(p)}. Huruf dulu, lalu angka.`);
}
export const cariLokasi = (l: P.LokasiId) => { petaStore.set({ mode: 'baca', pindah: false }); ketukPetak(petaStore.get().tata[l]); };
export const mulaiPindah = () => { sfx.angkat(); petaStore.set((s) => ({ pindah: !s.pindah })); };
export function bacaRute() { const s = petaStore.get(); const r = ruteKini(s); if (r) ucap(`Dari ${P.LOKASI[s.dari!].nama} ke ${P.LOKASI[s.ke!].nama}: ${r.kalimat}.`); }
export function setUrutan(urutan: P.Urutan) { sfx.balik(); petaStore.set({ urutan, langkah: -1 }); bacaRute(); }
export function jalankan() { if (!ruteKini(petaStore.get())) return; sfx.lonceng(); stopSpeech(); petaStore.set((s) => ({ no: s.no + 1, langkah: 0 })); }
export function setLangkah(langkah: number) { sfx.lompat(langkah, true); petaStore.set({ langkah }); }
/** At the end of the walk. */
export function sampai() { sfx.lonceng(); bacaRute(); }
export function kalimatPeta(s: PetaState): string {
  if (s.mode === 'rute') {
    if (!s.dari) return 'Ketuk lokasi awal';
    if (!s.ke) return `Dari ${P.LOKASI[s.dari].nama} ${P.notasi(s.tata[s.dari])} ke mana? Ketuk lokasi tujuan`;
    return ruteKini(s)!.kalimat;
  }
  if (s.pindah && s.lokasi) return `Ketuk petak baru untuk ${P.LOKASI[s.lokasi].nama}`;
  return s.petak ? sebutLokasi(s.lokasi, s.petak) : 'Ketuk sebuah petak';
}

/* ------------------------------------------------- 4. little town */
export interface Gedung { bentuk: K.BentukId | 'kreasi'; warna: K.WarnaId; petak: P.Petak }
export interface KotaState { gedung: Gedung[]; pilih: number; /** cubes of the child's own shape */ kreasi: K.P3[]; no: number }
const KOTA0: KotaState = { gedung: [{ bentuk: 'kubus2', warna: 'biru', petak: [1, 2] }, { bentuk: 'hurufL', warna: 'kuning', petak: [3, 3] }, { bentuk: 'menara', warna: 'coral', petak: [5, 4] }], pilih: 0, kreasi: [], no: 0 };
export const kotaStore = createStore<KotaState>(KOTA0, 'kubuslab_kota_v1', (s) => ({ gedung: s.gedung, kreasi: s.kreasi }));
export const titikGedung = (g: Gedung, kreasi: K.P3[]): K.P3[] => (g.bentuk === 'kreasi' ? kreasi : K.titikBentuk(g.bentuk));
export const namaGedung = (g: Gedung) => (g.bentuk === 'kreasi' ? 'Kreasiku' : K.BENTUK[g.bentuk].nama);
const ubah = (s: KotaState, d: Partial<Gedung>) => ({ gedung: s.gedung.map((g, i) => (i === s.pilih ? { ...g, ...d } : g)) });
export const pilihGedung = (pilih: number) => { sfx.pop(); kotaStore.set({ pilih }); const g = kotaStore.get().gedung[pilih]; ucap(`Bangunan ${pilih + 1} berada di petak ${P.ucapPetak(g.petak)}.`); };
export function bentukGedung(bentuk: K.BentukId | 'kreasi') {
  const kreasi = titik(susunStore.get().ks);
  if (bentuk === 'kreasi' && !kreasi.length) return notify('Susun dulu bangunmu di Konstruksi & Urai.');
  sfx.jatuh(5);
  kotaStore.set((s) => ({ ...ubah(s, { bentuk }), ...(bentuk === 'kreasi' ? { kreasi } : {}) }));
}
export const warnaGedung = (warna: K.WarnaId) => { sfx.pop(); kotaStore.set((s) => ubah(s, { warna })); };
export function ketukKota(p: P.Petak) {
  const s = kotaStore.get();
  const ada = s.gedung.findIndex((g) => P.sama(g.petak, p));
  if (ada >= 0) return ada === s.pilih ? undefined : pilihGedung(ada);
  sfx.tuk();
  kotaStore.set({ ...ubah(s, { petak: p }), no: s.no + 1 });
  ucap(`Bangunan ${s.pilih + 1} pindah ke petak ${P.ucapPetak(p)}.`);
}
export const pindahGedung = (i: number, p: P.Petak) => { kotaStore.set({ pilih: i }); ketukKota(p); };
export function kalimatKota(s: KotaState): string {
  const g = s.gedung[s.pilih];
  return `Bangunan ${s.pilih + 1} di petak ${P.notasi(g.petak)}: ${titikGedung(g, s.kreasi).length} kubus satuan`;
}

/* ------------------------------------------------- everything */
/** Cubes that nobody can see from here (X-ray). */
export const tembusStore = createStore<{ n: number }>({ n: 0 });
export function pilihKamera(p: Pandang) {
  sfx.balik();
  if (getUi().activeModule === 'tampak') {
    if (p === 'samping' || p === 'kiri') tampakStore.set({ sisi: p === 'kiri' ? 'kiri' : 'kanan' });
    const t = tampakDari(p);
    tampakStore.set({ sorot: null });
    if (t) ucap(kalimatTampak(tampakStore.get(), p).replace(':', '. '), 700);
  }
  setPandang(p);
}
export const gantiXray = () => { sfx.kilau(); setUi((s) => ({ xray: !s.xray })); };
export function useKalimat(): string {
  const m = uiStore.use((s) => s.activeModule);
  const pandang = uiStore.use((s) => s.pandang);
  const [a, b, c, d] = [susunStore.use((s) => s), tampakStore.use((s) => s), petaStore.use((s) => s), kotaStore.use((s) => s)];
  return m === 'susun' ? kalimatSusun(a) : m === 'tampak' ? kalimatTampak(b, pandang) : m === 'peta' ? kalimatPeta(c) : kalimatKota(d);
}
export function resetMeja() {
  sfx.balik();
  stopSpeech();
  const m: ModuleId = getUi().activeModule;
  if (m === 'susun') susunStore.set({ ks: K.buat('hurufL'), alat: 'pasang', warna: 'biru', bentuk: 'hurufL', urai: 0, cara: 0 });
  else if (m === 'tampak') tampakStore.set({ ks: K.buat('podium'), alat: 'pasang', bentuk: 'podium', sisi: 'kanan', sorot: null });
  else if (m === 'peta') petaStore.set({ ...PETA0, no: petaStore.get().no });
  else kotaStore.set({ ...KOTA0, no: kotaStore.get().no });
  setUi({ xray: false });
  setPandang('iso');
}
export function tinggalkan() {
  clearTimeout(nanti);
  stopSpeech();
  if (petaStore.get().langkah >= 0) petaStore.set({ langkah: -1 });
}
