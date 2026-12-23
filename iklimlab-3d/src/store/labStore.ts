import { createStore } from './createStore';
import { getUi, notify, type ModuleId } from './uiStore';
import * as I from '../math/iklim';
import { klik, lonceng, pop, tap } from '../math/sfx';
import { sayText } from '../math/speech';

/* State and actions of the four modules. Nothing is scored: a wrong try only gives a hint. */

/* ------------------------------------------------- Modul 1 */
export const zona = createStore<{ id: I.ZonaId; musim: Record<I.ZonaId, number>; /** grows with every choice, so the globe turns again */ no: number }>({ id: 'tropis', musim: { tropis: 0, subtropis: 0, sedang: 0, kutub: 0 }, no: 0 });
export function pilihZona(id: I.ZonaId) {
  tap();
  const { musim } = zona.get();
  zona.set((s) => ({ id, no: s.no + 1 }));
  sayText(`${I.ZONA[id].nama}. Suhu rata-rata ${I.ZONA[id].suhu}. ${I.ZONA[id].musim[musim[id]].kata}`);
}
export function pilihMusim(i: number) {
  tap();
  const { id } = zona.get();
  zona.set((s) => ({ musim: { ...s.musim, [id]: i } }));
  sayText(`${I.ZONA[id].musim[i].nama}. ${I.ZONA[id].musim[i].kata}`);
}

export const dampak = createStore<{ t: number; cuaca: I.Cuaca }>({ t: 0, cuaca: 'kemarau' });

/* ------------------------------------------------- Modul 2 */
export const toples = createStore<{ mode: I.ModeB; menit: number; jalan: boolean }>({ mode: 'gas', menit: 0, jalan: false });
export const suhuB = (s: { mode: I.ModeB; menit: number }) => I.suhuPada(s.menit, I.suhuAkhir(I.MODE_B[s.mode].t));
export const suhuA = (menit: number) => I.suhuPada(menit, I.suhuAkhir(I.TOPLES_A));
export function setMode(mode: I.ModeB) {
  tap();
  toples.set({ mode, menit: 0, jalan: false });
}
export function jalankanToples() {
  const { jalan, menit } = toples.get();
  klik();
  toples.set(jalan ? { jalan: false } : { jalan: true, menit: menit >= I.LAMA ? 0 : menit });
}
export function toplesSelesai() {
  toples.set({ jalan: false, menit: I.LAMA });
  const s = toples.get();
  lonceng();
  const [a, b] = [suhuA(I.LAMA), suhuB(s)];
  sayText(b - a < 0.5 ? 'Kedua toples sama-sama terbuka, jadi suhunya sama.' : `Setelah ${I.LAMA} menit, toples A ${I.angka(a)} derajat dan toples B ${I.angka(b)} derajat. Panas terperangkap di toples B.`);
}

export const faktor = createStore<{ kini: I.UjiId | null; /** test under way */ jalan: boolean; teruji: I.UjiId[]; letak: Partial<Record<I.UjiId, I.Laci>>; kata: string }>(
  { kini: null, jalan: false, teruji: [], letak: {}, kata: '' }, 'iklimlab3d_faktor_v1', (s) => ({ teruji: s.teruji, letak: s.letak }),
);
export function pilihUji(id: I.UjiId) {
  if (faktor.get().jalan) return;
  tap();
  faktor.set({ kini: id, jalan: true, kata: '' });
  sayText(I.UJI[id].nama);
}
export function ujiSelesai() {
  const { kini, teruji } = faktor.get();
  if (!kini) return;
  pop();
  const kata = I.kalimatUji(kini);
  faktor.set({ jalan: false, kata, teruji: teruji.includes(kini) ? teruji : [...teruji, kini] });
  sayText(kata);
}
export function taruhUji(id: I.UjiId, laci: I.Laci) {
  const { letak, teruji, jalan } = faktor.get();
  if (letak[id] || jalan) return;
  if (!teruji.includes(id)) {
    notify('Lihat dulu hasil percobaannya, ya.');
    return pilihUji(id);
  }
  if (I.UJI[id].laci !== laci) {
    tap();
    const kata = 'Coba lihat termometernya lagi. Suhunya naik atau turun?';
    faktor.set({ kini: id, jalan: true, kata });
    notify(kata);
    return sayText(kata);
  }
  pop();
  const baru = { ...letak, [id]: laci };
  faktor.set({ letak: baru, kini: id, kata: I.UJI[id].kata });
  if (Object.keys(baru).length === I.UJI_ID.length) {
    lonceng();
    notify('Semua percobaan sudah dikelompokkan. Hebat!');
  }
  sayText(`${I.LACI[laci].nama}. ${I.UJI[id].kata}`);
}

/* ------------------------------------------------- Modul 3 */
export const taman = createStore<{ malam: boolean; fokus: I.ObjekId | null; temu: I.ObjekId[]; semua: boolean; /** the lens flies to `fokus` again */ no: number }>({ malam: false, fokus: null, temu: [], semua: false, no: 0 });
export const kataObjek = (id: I.ObjekId, malam: boolean) => I.OBJEK[id][malam ? 'malam' : 'siang'];
/** The lens is above something. */
export function temukan(id: I.ObjekId | null) {
  const s = taman.get();
  if (s.fokus === id) return;
  taman.set({ fokus: id });
  if (!id) return;
  pop();
  sayText(kataObjek(id, s.malam));
  if (s.temu.includes(id)) return;
  const temu = [...s.temu, id];
  taman.set({ temu });
  if (temu.length === I.OBJEK_ID.length) {
    lonceng();
    notify('Semua sumber CO₂ di taman sudah kamu temukan!');
  }
}
export const bidik = (id: I.ObjekId) => {
  tap();
  tujuanLensa.id = id;
  taman.set((s) => ({ no: s.no + 1, fokus: null, semua: false }));
};
export const tujuanLensa: { id: I.ObjekId | null } = { id: null };
export function gantiMalam() {
  klik();
  const malam = !taman.get().malam;
  taman.set({ malam });
  const { fokus } = taman.get();
  sayText(malam ? `Malam hari. ${fokus ? kataObjek(fokus, true) : 'Tanpa cahaya, tumbuhan berhenti berfotosintesis.'}` : 'Siang hari. Daun menyerap CO₂ lagi.');
}

export const udara = createStore<I.Udara>({ pohon: 2, mobil: 0, api: false });
let jedaBicara = 0;
export function setUdara(p: Partial<I.Udara>) {
  const lama = I.keadaan(udara.get());
  tap();
  udara.set(p);
  const u = udara.get();
  const baru = I.keadaan(u);
  clearTimeout(jedaBicara);
  if (baru !== lama) jedaBicara = window.setTimeout(() => sayText(baru === 'Seimbang' ? 'Udara seimbang. Pohon menyerap semua CO₂ yang dilepaskan.' : 'CO₂ berlebih. Tambah pohon atau kurangi pembakaran.'), 500);
}

/* ------------------------------------------------- Modul 4 */
const KOTA_AWAL: I.Kota = { kendaraan: 'cemar', pabrik: 'cemar', pltu: 'kosong', sampah: 'cemar', hutan: 'kosong', listrik: 'kosong' };
export const kota = createStore<{ pilih: I.SumberId; isi: I.Kota }>({ pilih: 'kendaraan', isi: KOTA_AWAL }, 'iklimlab3d_kota_v1');
export function setSumber(id: I.SumberId, p: I.Pilih) {
  tap();
  kota.set((s) => ({ pilih: id, isi: { ...s.isi, [id]: p } }));
  const s = I.SUMBER[id];
  if (p === 'bersih') pop();
  sayText(p === 'cemar' ? `${s.cemar}. ${s.kataCemar}` : p === 'bersih' ? `${s.bersih}. ${s.kataBersih}` : `${s.nama} diambil dari peta.`);
}
/** A tap on a place in the town: first the source, then its clean version, and back. */
export const gantiSumber = (id: I.SumberId) => setSumber(id, kota.get().isi[id] === 'cemar' ? 'bersih' : 'cemar');
export function semuaBersih(p: I.Pilih) {
  pop();
  kota.set({ isi: Object.fromEntries(I.SUMBER_ID.map((i) => [i, p])) as I.Kota });
  sayText(p === 'bersih' ? 'Semua sumber karbon diganti pilihan yang ramah lingkungan. Asapnya berkurang jauh.' : 'Semua sumber karbon menyala bersama-sama. Lihat asapnya.');
}

export interface Catatan { foto: string; judul: string; teks: string }
export const laporan = createStore<{ penulis: string; simpul: string; isi: Partial<Record<ModuleId, Catatan>> }>({ penulis: '', simpul: '', isi: {} }, 'iklimlab3d_laporan_v1');
/** What the page about the open activity says. */
export function isiCatatan(): Omit<Catatan, 'foto'> {
  const { activeModule: m, sub } = getUi();
  if (sub[m] === 'zona') {
    const { id, musim } = zona.get();
    const z = I.ZONA[id];
    return { judul: z.nama, teks: `Suhu rata-rata ${z.suhu}, curah hujan ${z.hujan}. Contoh: ${z.contoh}. ${z.musim[musim[id]].nama}: ${z.musim[musim[id]].kata}` };
  }
  if (sub[m] === 'dampak') {
    const { t, cuaca } = dampak.get();
    const k = I.kataDampak(t, cuaca);
    return { judul: `Bumi +${derajatPendek(t)}`, teks: `${k.kutub} ${k.desa} ${k.laut}` };
  }
  if (sub[m] === 'toples') {
    const s = toples.get();
    return { judul: 'Dua toples di bawah lampu', teks: `Setelah ${Math.round(s.menit)} menit, toples A (terbuka) ${I.derajat(suhuA(s.menit))} dan toples B (${I.MODE_B[s.mode].nama.replace(/^./, (c) => c.toLowerCase())}) ${I.derajat(suhuB(s))}.` };
  }
  if (sub[m] === 'faktor') {
    const { letak } = faktor.get();
    const l = (x: I.Laci) => I.UJI_ID.filter((i) => letak[i] === x).map((i) => I.UJI[i].nama.replace(/^./, (c) => c.toLowerCase())).join(', ') || 'belum ada';
    return { judul: 'Faktor efek rumah kaca', teks: `Suhu naik: ${l('naik')}. Suhu turun: ${l('tahan')}.` };
  }
  if (sub[m] === 'lensa') {
    const { fokus, malam, temu } = taman.get();
    return fokus ? { judul: `${I.OBJEK[fokus].nama}, ${malam ? 'malam' : 'siang'} hari`, teks: kataObjek(fokus, malam) } : { judul: 'CO₂ di taman', teks: `Lensa menemukan ${temu.length} dari ${I.OBJEK_ID.length} hal yang melepaskan atau menyerap CO₂.` };
  }
  if (sub[m] === 'imbang') {
    const u = udara.get();
    return { judul: `Udara: ${I.keadaan(u)}`, teks: `Ada ${u.pohon} pohon, ${u.mobil} mobil${u.api ? ', dan pembakaran sampah' : ''}. CO₂ dilepas ${I.lepas(u)}, daya serap pohon ${I.serap(u)}.` };
  }
  const { isi } = kota.get();
  const n = (p: I.Pilih) => I.SUMBER_ID.filter((i) => isi[i] === p).map((i) => (p === 'cemar' ? I.SUMBER[i].cemar : I.SUMBER[i].bersih).replace(/^./, (c) => c.toLowerCase())).join(', ') || 'tidak ada';
  return { judul: `Indeks CO₂ kota: ${I.indeks(isi)}`, teks: `Sumber karbon: ${n('cemar')}. Upaya ramah lingkungan: ${n('bersih')}.` };
}
export const derajatPendek = (t: number) => `${I.angka(t)} °C`;
export function simpanCatatan(foto: string) {
  const m = getUi().activeModule;
  const ada = !!laporan.get().isi[m];
  laporan.set((s) => ({ isi: { ...s.isi, [m]: { ...isiCatatan(), foto } } }));
  lonceng();
  notify(ada ? 'Catatan di laporanmu sudah diganti.' : 'Sudah dicatat ke Laporanku.');
}

/** "Reset Lab": only the activity that is open. */
export function resetMeja() {
  const { activeModule: m, sub } = getUi();
  const s = sub[m];
  if (s === 'laporan') return notify('Laporanmu tetap aman. Ganti isinya dengan tombol Catat.');
  ({ zona: () => zona.set((q) => ({ id: 'tropis' as const, musim: { tropis: 0, subtropis: 0, sedang: 0, kutub: 0 }, no: q.no + 1 })), dampak: dampak.reset, toples: toples.reset, faktor: faktor.reset, lensa: () => { tujuanLensa.id = null; taman.set((q) => ({ malam: false, fokus: null, temu: [], semua: false, no: q.no + 1 })); }, imbang: udara.reset, diorama: kota.reset } as Record<string, () => void>)[s]?.();
  notify('Lab sudah rapi lagi.');
}
/** Leaving an activity stops what is under way. */
export function tinggalkan() {
  toples.set({ jalan: false });
  faktor.set({ jalan: false, kini: null, kata: '' });
  taman.set({ fokus: null });
  tujuanLensa.id = null;
}
