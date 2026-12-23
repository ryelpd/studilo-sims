import { createStore } from './createStore';
import { getUi, notify, setUi } from './uiStore';
import * as S from '../math/sehat';
import { sayText, stopSpeech } from '../math/speech';
import * as sfx from '../math/sfx';

/* What lies on the table, per activity: state, what the child can do, and the sentence of the moment. */

export interface Kalimat { judul: string; baris?: string[] }

/* ------------------------------------------------- 1A · washing hands */
export const cuciStore = createStore({ selesai: [] as S.LangkahId[], kini: null as S.LangkahId | null, ajak: false, balik: false, no: 0 });
let tCuci = 0;
function rampung() {
  clearTimeout(tCuci);
  const { kini, selesai } = cuciStore.get();
  if (!kini) return;
  const baru = [...selesai, kini];
  cuciStore.set((s) => ({ selesai: baru, kini: null, no: s.no + 1 }));
  if (!S.langkahBerikut(baru)) {
    sfx.lonceng();
    sayText('Hore, tanganmu bersih, wangi, dan bebas kuman!');
  }
}
export function langkah(id: S.LangkahId) {
  const s = cuciStore.get();
  if (s.kini === id) return;
  // the next tool ends the step that is still running
  if (s.kini) rampung();
  let { selesai } = cuciStore.get();
  if (!S.langkahBerikut(selesai)) selesai = [];
  const mau = S.langkahBerikut(selesai)!;
  if (id !== mau) {
    sfx.balik();
    cuciStore.set({ selesai, ajak: true });
    return sayText(S.LANGKAH[mau].ajak);
  }
  cuciStore.set((x) => ({ selesai, kini: id, ajak: false, balik: false, no: x.no + 1 }));
  sfx.pop();
  if (id === 'air' || id === 'bilas') sfx.air(S.LANGKAH[id].lama - 0.4);
  else if (id !== 'handuk') sfx.busa(id === 'sabun' ? 8 : 24);
  sayText(S.LANGKAH[id].kalimat);
  tCuci = window.setTimeout(rampung, S.LANGKAH[id].lama * 1000);
}
/** A tap on the hands: rub when it is time to rub, otherwise turn them over. */
export function ketukTangan() {
  const { selesai, kini, balik } = cuciStore.get();
  if (kini) return;
  const mau = S.langkahBerikut(selesai);
  if (mau === 'telapak' || mau === 'punggung' || mau === 'sela') return langkah(mau);
  sfx.pop();
  cuciStore.set({ balik: !balik });
}
export function gantiLensa() {
  const lensa = !getUi().lensa;
  sfx.tap();
  setUi({ lensa });
  sayText(lensa ? 'Lensa kuman menyala. Sekarang kuman kecil terlihat.' : 'Lensa kuman mati. Kuman terlalu kecil untuk mata kita.');
}
export function kalimatCuci(s = cuciStore.get()): Kalimat {
  if (s.kini) return { judul: S.LANGKAH[s.kini].kalimat };
  const mau = S.langkahBerikut(s.selesai);
  if (!mau) return { judul: 'Hore, tanganmu bersih, wangi, dan bebas kuman!' };
  return { judul: S.LANGKAH[mau].ajak };
}

/* ------------------------------------------------- 1B · brushing teeth */
const BELUM: S.Gosok = { depan: 0, atas: 0, bawah: 0, belakang: 0 };
export const gigiStore = createStore({ pasta: false, gosok: BELUM, sisi: null as S.SisiId | null, /** the brush moves by itself */ sendiri: false, kumur: false, akhir: '', no: 0 });
export function ambilPasta() {
  const g = gigiStore.get();
  if (g.kumur || S.gigiBersih(g.gosok)) gigiStore.reset();
  sfx.pop();
  const akhir = 'Pakai pasta gigi sebesar biji jagung saja.';
  gigiStore.set((s) => ({ pasta: true, akhir, no: s.no + 1 }));
  sayText(akhir);
}
/** Is there paste on the brush? Otherwise a friendly word. */
function siapGosok() {
  const g = gigiStore.get();
  if (g.kumur) {
    gigiStore.reset();
    gigiStore.set({ pasta: true });
  }
  if (gigiStore.get().pasta) return true;
  const akhir = 'Beri pasta gigi dulu pada sikatnya, ya!';
  if (g.akhir !== akhir) {
    sfx.balik();
    gigiStore.set({ akhir });
    sayText(akhir);
  }
  return false;
}
/** While a finger wanders over the teeth, each side is explained only once. */
const sudahDijelaskan = new Set<S.SisiId>();
export function mulaiSisi(sisi: S.SisiId, sendiri: boolean) {
  if (!siapGosok()) return false;
  const g = gigiStore.get();
  if (g.sisi === sisi && g.sendiri === sendiri) return true;
  const ulang = sendiri && g.gosok[sisi] >= 1;
  gigiStore.set({ sisi, sendiri, akhir: S.SISI[sisi].kalimat, ...(ulang ? { gosok: { ...g.gosok, [sisi]: 0 } } : {}) });
  if (sendiri || !sudahDijelaskan.has(sisi)) sayText(S.SISI[sisi].kalimat);
  sudahDijelaskan.add(sisi);
  return true;
}
/** The scene tells how much has been brushed. */
export function tambahGosok(sisi: S.SisiId, n: number) {
  const { gosok } = gigiStore.get();
  if (gosok[sisi] >= 1) return;
  const v = Math.min(1, gosok[sisi] + n);
  if (v < 1) return gigiStore.set({ gosok: { ...gosok, [sisi]: v } });
  const baru = { ...gosok, [sisi]: 1 };
  sfx.lonceng();
  const sisa = S.SEMUA_SISI.find((x) => baru[x] < 1);
  const akhir = sisa ? `Gigi ${S.SISI[sisi].nama.toLowerCase()} sudah bersih!` : 'Semua gigi sudah digosok. Ayo kumur!';
  gigiStore.set((s) => ({ gosok: baru, sendiri: false, sisi: s.sendiri ? null : s.sisi, akhir, no: s.no + 1 }));
  sayText(akhir);
}
export const berhentiGosok = () => gigiStore.set({ sisi: null, sendiri: false });
export function kumur() {
  const g = gigiStore.get();
  const sisa = S.SEMUA_SISI.find((x) => g.gosok[x] < 1);
  if (sisa) {
    const akhir = g.pasta ? `Gosok gigi ${S.SISI[sisa].nama.toLowerCase()} dulu, ya!` : 'Beri pasta gigi dulu pada sikatnya, ya!';
    sfx.balik();
    gigiStore.set({ akhir });
    return sayText(akhir);
  }
  sfx.air(1.4);
  const akhir = 'Gigimu bersih berkilau. Senyummu cerah!';
  gigiStore.set((s) => ({ kumur: true, pasta: false, sisi: null, sendiri: false, akhir, no: s.no + 1 }));
  window.setTimeout(sfx.lonceng, 900);
  sayText(akhir);
}
export const kalimatGigi = (s = gigiStore.get()): Kalimat => ({ judul: s.akhir || 'Beri pasta gigi, lalu gosok semua giginya!' });

/* ------------------------------------------------- 2 · my plate */
export const piringStore = createStore({ di: [] as S.MakananId[], air: 0, akhir: null as S.MakananId | 'air' | null, pesan: '', no: 0, /** counts happy moments of the child */ senang: 0 });
function kabarPiring(di: S.MakananId[], air: number, akhir: S.MakananId | 'air', kalimat: string) {
  const lama = piringStore.get();
  const jadi = S.seimbang(di, air) && !S.seimbang(lama.di, lama.air);
  sfx[jadi ? 'lonceng' : 'tuk']();
  const pesan = jadi ? 'Piringmu lengkap dan seimbang. Tubuhmu senang!' : kalimat;
  piringStore.set((s) => ({ di, air, akhir, pesan, no: s.no + 1, senang: s.senang + (akhir === 'air' || S.MAKANAN[akhir].gol !== 'jajan' ? 1 : 0) }));
  sayText(jadi ? `${kalimat} ${pesan}` : kalimat);
}
/** `ke` is the part of the plate the finger chose; food always ends up with its own group. */
export function taruhMakanan(m: S.MakananId, ke?: string | null) {
  const { di, air } = piringStore.get();
  const { gol, nama, kalimat } = S.MAKANAN[m];
  if (di.includes(m) || ke === null) {
    sfx.balik();
    return piringStore.set({ di: di.filter((x) => x !== m), akhir: null, pesan: di.includes(m) ? `${nama} kembali ke meja.` : '' });
  }
  if (gol === 'jajan') return kabarPiring([...di, m], air, m, `${kalimat} ${S.PESAN_JAJAN}`);
  // a third thing takes the place of the first one
  const penuh = S.isiZona(di, gol);
  const lain = penuh.length >= S.MUAT_ZONA ? di.filter((x) => x !== penuh[0]) : di;
  kabarPiring([...lain, m], air, m, ke && ke !== gol && ke in S.GOLONGAN ? `${nama} termasuk ${S.GOLONGAN[gol].nama.toLowerCase()}. ${kalimat}` : kalimat);
}
export function tuangAir() {
  const { di, air } = piringStore.get();
  if (air >= S.GELAS) {
    sfx.pop();
    const pesan = 'Sudah dua gelas. Minum lagi saat haus, ya!';
    piringStore.set({ akhir: 'air', pesan });
    return sayText(pesan);
  }
  sfx.air(1);
  kabarPiring(di, air + 1, 'air', air ? 'Minum air putih yang cukup setiap hari.' : 'Air putih membuat tubuh segar.');
}
export function ketukZona(g: S.GolonganId) {
  sfx.pop();
  const pesan = `Bagian ini untuk ${S.GOLONGAN[g].nama.toLowerCase()}. ${S.GOLONGAN[g].manfaat}`;
  piringStore.set({ akhir: null, pesan });
  sayText(pesan);
}
export function bantuPiring() {
  const { di, air } = piringStore.get();
  const g = S.SEMUA_GOLONGAN.find((x) => !S.isiZona(di, x).length);
  if (g) return taruhMakanan(S.isiZona(S.SEMUA_MAKANAN, g)[di.length % 3]);
  if (!air) tuangAir();
}
export const kalimatPiring = (s = piringStore.get()): Kalimat => ({ judul: s.akhir && s.akhir !== 'air' && S.MAKANAN[s.akhir].gol === 'jajan' ? S.PESAN_JAJAN : s.pesan || 'Isi piringmu dengan makanan sehat, yuk!' });

/* ------------------------------------------------- 3A · moving */
export const gerakStore = createStore({ kini: null as S.GerakId | null, isi: { senam: 0, sepeda: 0, tali: 0 } as S.Gerakan, no: 0 });
export function pilihGerak(id: S.GerakId) {
  sfx.pop();
  if (gerakStore.get().kini === id) {
    stopSpeech();
    return gerakStore.set({ kini: null });
  }
  gerakStore.set({ kini: id });
  sayText(S.GERAK[id].kalimat);
}
export function tambahGerak(id: S.GerakId, dt: number) {
  const { isi } = gerakStore.get();
  if (isi[id] >= 1) return;
  const baru = { ...isi, [id]: Math.min(1, isi[id] + dt / S.LAMA_GERAK) };
  if (baru[id] < 1) return gerakStore.set({ isi: baru });
  sfx.lonceng();
  gerakStore.set((s) => ({ isi: baru, no: s.no + 1 }));
  sayText(S.bugar(baru) >= 1 ? 'Badanku bugar! Jangan lupa minum air putih.' : 'Badanmu makin bugar. Coba gerakan yang lain, yuk!');
}
export function kalimatGerak(s = gerakStore.get()): Kalimat {
  if (S.bugar(s.isi) >= 1) return { judul: 'Badanku bugar! Jangan lupa minum air putih.' };
  return { judul: s.kini ? S.GERAK[s.kini].kalimat : 'Pilih gerakan, lalu ayo ikut bergerak!' };
}

/* ------------------------------------------------- 3B · sleeping */
export const tidurStore = createStore({ jam: 20, no: 0 });
let tTidur = 0;
export function pilihJam(jam: number) {
  if (tidurStore.get().jam === jam) return;
  sfx.tap();
  tidurStore.set((s) => ({ jam, no: S.keadaan(jam) === 'segar' ? s.no + 1 : s.no }));
  clearTimeout(tTidur);
  // while the finger still slides, wait with the sentence
  tTidur = window.setTimeout(ucapTidur, 450);
}
export const ucapTidur = () => {
  const { jam } = tidurStore.get();
  sayText(`Tidur ${S.jamDua(jam)}, bangun ${S.jamDua(S.JAM_BANGUN)}. Lama tidurnya ${S.lamaTidur(jam)} jam. ${S.KEADAAN[S.keadaan(jam)].kalimat}`);
};
export const kalimatTidur = (s = tidurStore.get()): Kalimat => ({ judul: S.KEADAAN[S.keadaan(s.jam)].kalimat });

/* ------------------------------------------------- 3C · a clean yard */
export const sampahStore = createStore({ di: [] as S.SampahId[], pilih: null as S.SampahId | null, akhir: null as S.TongId | null, pesan: '', no: 0 });
export function buangSampah(s: S.SampahId, t: string | null) {
  const { di } = sampahStore.get();
  const { nama, tong } = S.SAMPAH[s];
  if (!t) return sampahStore.set({ pilih: null });
  if (t !== tong) {
    sfx.balik();
    const pesan = `${nama} masuk tong ${S.TONG[tong].nama.toLowerCase()}, ya!`;
    sampahStore.set({ pilih: null, akhir: null, pesan });
    return sayText(pesan);
  }
  const baru = [...di, s];
  const habis = baru.length === S.SEMUA_SAMPAH.length;
  sfx[habis ? 'lonceng' : 'tuk']();
  const pesan = habis ? 'Halaman bersih, lalat pun pergi! Ayo cuci tangan.' : S.TONG[tong].kalimat;
  sampahStore.set((x) => ({ di: baru, pilih: null, akhir: tong, pesan, no: x.no + 1 }));
  sayText(habis ? pesan : `${nama}. ${pesan}`);
}
export function ketukSampah(s: S.SampahId) {
  const { pilih } = sampahStore.get();
  if (pilih === s) return sampahStore.set({ pilih: null, pesan: '' });
  sfx.angkat();
  const pesan = `${S.SAMPAH[s].nama}. Masuk tong yang mana?`;
  sampahStore.set({ pilih: s, pesan });
  sayText(pesan);
}
export function ketukTong(t: S.TongId) {
  const { pilih } = sampahStore.get();
  if (pilih) return buangSampah(pilih, t);
  sfx.pop();
  sayText(`Tong ${S.TONG[t].nama.toLowerCase()}. ${S.TONG[t].kalimat}`);
}
export function bantuSampah() {
  const { di, pilih } = sampahStore.get();
  const s = pilih ?? S.SEMUA_SAMPAH.find((x) => !di.includes(x));
  if (s) buangSampah(s, S.SAMPAH[s].tong);
}
export const kalimatSampah = (s = sampahStore.get()): Kalimat => ({ judul: s.pesan || 'Wah, banyak sampah dan lalat. Ayo bersihkan!' });

/* ------------------------------------------------- 4 · my habits */
export const MUAT = 6;
export const janjiStore = createStore({ di: {} as S.Jadwal, akhir: null as S.KebiasaanId | null, saran: null as { k: S.KebiasaanId; w: S.Waktu } | null, pilih: null as S.KebiasaanId | null, /** place in the day that is read aloud, −1 = quiet */ main: -1, no: 0 });
export function taruhJanji(k: S.KebiasaanId, w: S.Waktu | null) {
  hentikanJanji();
  const { di } = janjiStore.get();
  const lain = { ...di };
  delete lain[k];
  if (!w) {
    sfx.balik();
    return janjiStore.set({ di: lain, akhir: null, saran: null, pilih: null });
  }
  if (!S.cocok(k, w)) {
    sfx.balik();
    janjiStore.set({ di: lain, akhir: null, saran: { k, w }, pilih: null });
    return sayText(S.saran(k));
  }
  if (S.isiWaktu(lain, w).length >= MUAT) {
    janjiStore.set({ di: lain, akhir: null, saran: null, pilih: null });
    return notify(`Jendela ${S.WAKTU[w].nama.toLowerCase()} sudah penuh.`);
  }
  sfx.lonceng();
  janjiStore.set((s) => ({ di: { ...lain, [k]: w }, akhir: k, saran: null, pilih: null, no: s.no + 1 }));
  sayText(S.janji(k, w));
}
export function ketukJanji(k: S.KebiasaanId) {
  hentikanJanji();
  const { pilih, di } = janjiStore.get();
  if (pilih === k) return janjiStore.set({ pilih: null });
  sfx.angkat();
  janjiStore.set({ pilih: k, saran: null, akhir: null });
  sayText(di[k] ? S.janji(k, di[k]!) : `${S.KEBIASAAN[k].nama}. Kapan kamu melakukannya?`);
}
export function ketukJendela(w: S.Waktu) {
  const { pilih, di } = janjiStore.get();
  if (pilih) return taruhJanji(pilih, w);
  sfx.pop();
  const n = S.isiWaktu(di, w);
  sayText(n.length ? `${S.WAKTU[w].nama} hari: ${n.map((k) => S.KEBIASAAN[k].nama).join(', ')}.` : `${S.WAKTU[w].nama} hari masih kosong.`);
}
export function bantuJanji() {
  const { di, pilih } = janjiStore.get();
  const k = pilih && !di[pilih] ? pilih : S.SEMUA_KEBIASAAN.find((x) => !di[x]);
  if (k) taruhJanji(k, S.KEBIASAAN[k].waktu[0]);
}
let jadwal = 0;
export function hentikanJanji() {
  clearTimeout(jadwal);
  if (janjiStore.get().main < 0) return;
  stopSpeech();
  janjiStore.set({ main: -1 });
}
export function bacakanJadwal() {
  const { di, main } = janjiStore.get();
  if (main >= 0) return hentikanJanji();
  const hari = S.urutan(di);
  if (!hari.length) {
    const t = 'Pilih dulu kebiasaan sehatmu, ya!';
    notify(t);
    return sayText(t);
  }
  const maju = (i: number) => {
    if (i >= hari.length) {
      janjiStore.set({ main: -1 });
      sfx.lonceng();
      return sayText('Itulah janji sehatku. Aku lakukan setiap hari!');
    }
    janjiStore.set((s) => ({ main: i, akhir: hari[i].k, pilih: null, saran: null, no: s.no + 1 }));
    sfx.pop();
    sayText(S.janji(hari[i].k, hari[i].w));
    jadwal = window.setTimeout(() => maju(i + 1), 4300);
  };
  maju(0);
}
export function kalimatJanji(s = janjiStore.get()): Kalimat {
  if (s.saran) return { judul: S.saran(s.saran.k) };
  if (s.pilih) return { judul: `${S.KEBIASAAN[s.pilih].nama}. Kapan kamu melakukannya?` };
  if (s.akhir && s.di[s.akhir]) return { judul: S.janji(s.akhir, s.di[s.akhir]!) };
  return { judul: Object.keys(s.di).length ? 'Mau menambah kebiasaan sehat yang lain?' : 'Pilih kebiasaan sehat, lalu taruh di jendela waktunya.' };
}

/* ------------------------------------------------- all of them */
export function resetMeja() {
  tinggalkan();
  sfx.balik();
  const { activeModule, sub } = getUi();
  ({ cuci: cuciStore, gigi: gigiStore, piring: piringStore, gerak: gerakStore, tidur: tidurStore, sampah: sampahStore, disiplin: janjiStore } as Record<string, { reset: () => void }>)[sub[activeModule]]?.reset();
}
/** The child goes to another activity: nothing keeps talking or running. */
export function tinggalkan() {
  clearTimeout(tTidur);
  stopSpeech();
  if (cuciStore.get().kini) {
    clearTimeout(tCuci);
    cuciStore.set({ kini: null });
  }
  if (gigiStore.get().sisi) berhentiGosok();
  if (gerakStore.get().kini) gerakStore.set({ kini: null });
  hentikanJanji();
}
